-- Denda keterlambatan dibayar sekaligus dengan cicilan yang terlambat.
-- payments.amount tetap nominal pokok cicilan (sisa tagihan, komisi, dan pengembalian
-- dana tidak berubah). Denda disimpan terpisah di payments.penalty_amount; yang
-- ditransfer klien = amount + penalty_amount.

begin;

alter table public.payments
  add column if not exists penalty_amount bigint not null default 0 check (penalty_amount >= 0);

-- Denda satu cicilan bila ditransfer pada p_date. Aturannya sama dengan
-- calculate_installment_penalty: Rp20.000 per hari, maksimal Rp1.800.000.
create or replace function public.installment_penalty_due(p_schedule_id bigint, p_date date)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select case
    when exists (select 1 from installment_penalties x
                  where x.installment_schedule_id = s.id and x.status <> 'Pending') then 0
    when s.due_date_official then least(greatest(p_date - s.due_date, 0)::bigint * 20000, 1800000)
    else 0
  end
  from installment_schedules s
  where s.id = p_schedule_id;
$$;
revoke all on function public.installment_penalty_due(bigint, date) from public, anon, authenticated;

-- Pengiriman cicilan oleh klien. Semua pemeriksaan lama tetap dijalankan
-- submit_client_payment; fungsi ini hanya menambah tanggal transfer dan denda.
create or replace function public.submit_client_installment(
  p_transaction_id bigint,
  p_amount numeric,
  p_payment_method text,
  p_proof_path text,
  p_note text,
  p_installment_schedule_ids bigint[],
  p_transfer_date date,
  p_penalty_amount bigint
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment_id bigint;
  v_penalty bigint;
begin
  if p_transfer_date is null or p_transfer_date > (now() at time zone 'Asia/Makassar')::date then
    raise exception 'Tanggal transfer wajib diisi dan tidak boleh di masa depan.';
  end if;

  v_payment_id := public.submit_client_payment(
    p_transaction_id, 'Installment', p_amount, p_payment_method,
    p_proof_path, p_note, p_installment_schedule_ids);

  select coalesce(sum(public.installment_penalty_due(a.installment_schedule_id, p_transfer_date)), 0)
    into v_penalty
    from payment_allocations a
   where a.payment_id = v_payment_id;

  if v_penalty <> coalesce(p_penalty_amount, 0) then
    raise exception 'Denda untuk tanggal transfer ini Rp%. Muat ulang halaman, lalu periksa total yang ditransfer.', v_penalty;
  end if;

  update payments
     set penalty_amount = v_penalty, transfer_date = p_transfer_date
   where id = v_payment_id;

  return v_payment_id;
end;
$$;
revoke all on function public.submit_client_installment(bigint, numeric, text, text, text, bigint[], date, bigint) from public, anon;
grant execute on function public.submit_client_installment(bigint, numeric, text, text, text, bigint[], date, bigint) to authenticated;

create or replace function public.review_payment_with_transfer_date(
  p_payment_id bigint,
  p_status text,
  p_review_note text,
  p_transfer_date date
) returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before public.payments%rowtype;
  v_payment public.payments%rowtype;
  v_schedule_id bigint;
  v_penalty bigint;
  v_financial_id bigint;
  v_journal_id bigint;
begin
  if not public.is_finance_admin() then
    raise exception 'Hanya Admin atau Owner yang dapat memverifikasi pembayaran.';
  end if;
  if p_status = 'Confirmed' and (p_transfer_date is null or p_transfer_date > (now() at time zone 'Asia/Makassar')::date) then
    raise exception 'Tanggal transfer tervalidasi wajib diisi dan tidak boleh di masa depan.';
  end if;

  select * into v_before from payments where id = p_payment_id for update;

  perform set_config('poliland.penalty_review', '1', true);
  v_payment := public.review_payment_atomically(p_payment_id, p_status, p_review_note, auth.uid());
  perform set_config('poliland.penalty_review', '', true);

  if p_status <> 'Confirmed' then
    return v_payment;
  end if;

  update payments set transfer_date = p_transfer_date where id = p_payment_id returning * into v_payment;

  for v_schedule_id in select installment_schedule_id from payment_allocations where payment_id = p_payment_id loop
    perform public.calculate_installment_penalty(v_schedule_id, p_transfer_date);
  end loop;

  select coalesce(sum(x.amount), 0) into v_penalty
    from installment_penalties x
    join payment_allocations a on a.installment_schedule_id = x.installment_schedule_id
   where a.payment_id = p_payment_id and x.status = 'Pending';

  -- Kiriman klien (sudah mencantumkan tanggal transfer): denda yang dibayar harus pas.
  if v_payment.payment_category = 'Installment' and v_before.transfer_date is not null
     and v_penalty <> v_before.penalty_amount then
    raise exception 'Denda pada tanggal ini Rp%, sedangkan yang dibayar Rp%. Periksa tanggal di bukti, atau tolak agar klien mengirim ulang.',
      v_penalty, v_before.penalty_amount;
  end if;

  if v_payment.penalty_amount > 0 then
    update installment_penalties x set status = 'Paid'
      from payment_allocations a
     where a.payment_id = p_payment_id
       and x.installment_schedule_id = a.installment_schedule_id
       and x.status = 'Pending';

    insert into financial_transactions (
      flow_direction, category, amount, source_table, source_id,
      idempotency_key, occurred_on, posted_at
    ) values (
      'inflow', 'Penalty', v_payment.penalty_amount, 'payment_penalties', p_payment_id,
      'penalty:' || p_payment_id::text, p_transfer_date, now()
    ) returning id into v_financial_id;

    insert into financial_journals (financial_transaction_id, journal_date, description, created_by)
    values (v_financial_id, p_transfer_date, 'Denda keterlambatan pembayaran #' || p_payment_id::text, auth.uid())
    returning id into v_journal_id;

    insert into financial_journal_lines (journal_id, account_code, debit, credit)
    values (v_journal_id, '1010', v_payment.penalty_amount, 0),
           (v_journal_id, '2190', 0, v_payment.penalty_amount);
  end if;

  return v_payment;
end;
$$;

-- Aplikasi lama memanggil review_payment_atomically langsung; denda tidak akan
-- tercatat lunas, jadi verifikasi seperti itu ditolak.
create or replace function public.guard_penalty_review()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if old.status = 'Pending' and new.status = 'Confirmed' and new.penalty_amount > 0
     and coalesce(current_setting('poliland.penalty_review', true), '') <> '1' then
    raise exception 'Pembayaran ini memuat denda. Perbarui aplikasi, lalu verifikasi lagi.';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_penalty_review on public.payments;
create trigger guard_penalty_review
  before update of status on public.payments
  for each row execute function public.guard_penalty_review();

-- Pembayaran dibatalkan lewat buku kas: denda kembali terutang dan barisnya dibalik.
create or replace function public.reverse_payment_penalty()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_original public.financial_transactions%rowtype;
  v_reversal_id bigint;
  v_journal_id bigint;
begin
  update installment_penalties x set status = 'Pending'
    from payment_allocations a
   where a.payment_id = new.id
     and x.installment_schedule_id = a.installment_schedule_id
     and x.status = 'Paid';

  select * into v_original from financial_transactions
   where source_table = 'payment_penalties' and source_id = new.id;
  if not found then return new; end if;

  insert into financial_transactions (
    flow_direction, category, amount, source_table, source_id,
    idempotency_key, occurred_on, reversal_of
  ) values (
    'outflow', v_original.category, v_original.amount, 'financial_reversal', v_original.id,
    'reversal:' || v_original.id::text, current_date, v_original.id
  ) returning id into v_reversal_id;

  insert into financial_journals (financial_transaction_id, journal_date, description, created_by)
  values (v_reversal_id, current_date, 'Pembatalan denda pembayaran #' || new.id::text, auth.uid())
  returning id into v_journal_id;

  insert into financial_journal_lines (journal_id, account_code, debit, credit)
  values (v_journal_id, '2190', v_original.amount, 0),
         (v_journal_id, '1010', 0, v_original.amount);
  return new;
end;
$$;
drop trigger if exists reverse_payment_penalty on public.payments;
create trigger reverse_payment_penalty
  after update of status on public.payments
  for each row
  when (old.status = 'Confirmed' and new.status = 'Reversed' and old.penalty_amount > 0)
  execute function public.reverse_payment_penalty();

notify pgrst, 'reload schema';

commit;
