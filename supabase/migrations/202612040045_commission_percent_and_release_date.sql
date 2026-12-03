-- Aturan komisi baru:
--   1. Admin mengisi persen komisi pada SPK sebelum disetujui. Saat disetujui,
--      nilai = persen x total tagihan (cicilan termasuk margin) dan dikunci.
--   2. Cicilan: cair 7 hari setelah pembayaran terkonfirmasi (di luar tanda
--      jadi) mencapai 50% total tagihan. Cash: 7 hari setelah tanggal TTD AJB.
--   3. Pencairan wajib bukti, tanggal, dan boleh disertai referensi dan catatan.
-- Komisi lama (50% tanda jadi) tetap nilainya, tetapi mengikuti jadwal cair baru.
-- Bergantung pada 033, 040, 043, 044. Aman dijalankan ulang.

begin;

-- ---------------------------------------------------------------------------
-- 1. Kolom baru. Persen disimpan di tabel terpisah karena baris spk_requests
--    juga bisa dibaca klien.
-- ---------------------------------------------------------------------------
create table if not exists public.spk_commission_drafts (
  spk_request_id bigint primary key references public.spk_requests(id) on delete cascade,
  percent numeric(6,3) not null check (percent > 0 and percent <= 100),
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);
alter table public.spk_commission_drafts enable row level security;
revoke all on public.spk_commission_drafts from anon, authenticated;
grant select on public.spk_commission_drafts to authenticated;
drop policy if exists "Admin read commission drafts" on public.spk_commission_drafts;
create policy "Admin read commission drafts" on public.spk_commission_drafts for select to authenticated
  using (exists (select 1 from public.profiles p
                  where p.id = (select auth.uid()) and p.role in ('admin', 'owner')));

alter table public.marketing_commissions
  add column if not exists release_date date,
  add column if not exists payout_note text;

alter table public.spk_process_steps
  add column if not exists signed_date date;

-- ---------------------------------------------------------------------------
-- 2. Nilai komisi terkunci setelah dibuat.
-- ---------------------------------------------------------------------------
create or replace function public.guard_marketing_commission_amount()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.base_amount is distinct from old.base_amount
     or new.commission_rate is distinct from old.commission_rate
     or new.commission_amount is distinct from old.commission_amount then
    raise exception 'Nilai komisi sudah dikunci sejak SPK disetujui.';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_marketing_commission_amount on public.marketing_commissions;
create trigger trg_guard_marketing_commission_amount
  before update on public.marketing_commissions
  for each row execute function public.guard_marketing_commission_amount();

-- ---------------------------------------------------------------------------
-- 3. Jadwal cair: release_date = tanggal syarat terpenuhi + 7 hari.
--    Dihitung ulang dari data, jadi pembayaran yang dibatalkan ikut mundur.
-- ---------------------------------------------------------------------------
create or replace function public.refresh_marketing_commission_eligibility(p_transaction_id bigint)
returns void
language plpgsql security definer set search_path to ''
as $function$
declare
  v_status text;
  v_due numeric;
  v_type text;
  v_threshold numeric;
  v_start date;
  v_release date;
  v_today date := (now() at time zone 'Asia/Makassar')::date;
begin
  if p_transaction_id is null then return; end if;

  select v.transaction_status, v.total_due, t.payment_type
    into v_status, v_due, v_type
    from public.v_transaction_payment_summary v
    join public.lot_transactions t on t.id = v.transaction_id
   where v.transaction_id = p_transaction_id;
  if not found then return; end if;

  if v_status = 'Cancelled' then
    update public.marketing_commissions
       set status = 'Cancelled', updated_at = now()
     where transaction_id = p_transaction_id
       and status in ('Pending', 'Eligible', 'Processing');
    return;
  end if;

  if v_type = 'Cash' then
    select coalesce(s.signed_date, (s.completed_at at time zone 'Asia/Makassar')::date)
      into v_start
      from public.spk_process_steps s
      join public.spk_requests r on r.id = s.spk_request_id
     where r.transaction_id = p_transaction_id
       and s.step_key = 'ajb' and s.status = 'done'
     limit 1;
  elsif v_due > 0 then
    select coalesce(max(release_threshold_percent), 50) into v_threshold
      from public.marketing_commissions where transaction_id = p_transaction_id;

    select (x.reached_at at time zone 'Asia/Makassar')::date into v_start
      from (
        select coalesce(p.verified_at, p.submitted_at) as reached_at,
               sum(p.amount) over (order by coalesce(p.verified_at, p.submitted_at), p.id) as running
          from public.payments p
         where p.transaction_id = p_transaction_id
           and p.status = 'Confirmed'
           and p.payment_category in ('Down Payment', 'Installment')
      ) x
     where x.running * 100 >= v_due * v_threshold
     order by x.running
     limit 1;
  end if;

  v_release := v_start + 7;

  update public.marketing_commissions
     set release_date = v_release,
         status = case when v_release <= v_today then 'Eligible' else 'Pending' end,
         updated_at = now()
   where transaction_id = p_transaction_id
     and status in ('Pending', 'Eligible')
     and (release_date is distinct from v_release
          or status is distinct from case when v_release <= v_today then 'Eligible' else 'Pending' end);
end;
$function$;

-- Masa tunggu 7 hari berakhir tanpa ada perubahan data, jadi dicek harian.
create or replace function public.refresh_due_marketing_commissions()
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_row record;
begin
  for v_row in
    select transaction_id from public.marketing_commissions
     where status = 'Pending' and release_date <= (now() at time zone 'Asia/Makassar')::date
  loop
    perform public.refresh_marketing_commission_eligibility(v_row.transaction_id);
  end loop;
end;
$$;
revoke all on function public.refresh_due_marketing_commissions() from public, anon, authenticated;

create or replace function public.trg_refresh_commission_after_step()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.step_key = 'ajb' then
    perform public.refresh_marketing_commission_eligibility(r.transaction_id)
      from public.spk_requests r where r.id = new.spk_request_id;
  end if;
  return new;
end;
$$;
revoke all on function public.trg_refresh_commission_after_step() from public, anon, authenticated;
drop trigger if exists trg_refresh_commission_after_step on public.spk_process_steps;
create trigger trg_refresh_commission_after_step
  after update of status, signed_date on public.spk_process_steps
  for each row execute function public.trg_refresh_commission_after_step();

-- ---------------------------------------------------------------------------
-- 4. Satu tempat pembuatan komisi.
-- ---------------------------------------------------------------------------
create or replace function public._create_spk_commission(p_spk_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_spk public.spk_requests%rowtype;
  v_percent numeric;
  v_due bigint;
begin
  select * into v_spk from public.spk_requests where id = p_spk_id;
  if v_spk.status is distinct from 'Approved'
     or v_spk.transaction_id is null or v_spk.marketing_id is null then
    return;
  end if;

  select percent into v_percent from public.spk_commission_drafts where spk_request_id = p_spk_id;
  if v_percent is null then return; end if;

  -- Komisi yang sudah ada (termasuk skema lama) tidak digandakan.
  if exists (select 1 from public.marketing_commissions where transaction_id = v_spk.transaction_id) then
    return;
  end if;

  select round(total_due) into v_due
    from public.v_transaction_payment_summary
   where transaction_id = v_spk.transaction_id and transaction_status <> 'Cancelled';
  if v_due is null then return; end if;

  insert into public.marketing_commissions (
    transaction_id, marketing_id, commission_type, base_amount,
    commission_rate, commission_amount, release_threshold_percent, status, notes
  ) values (
    v_spk.transaction_id, v_spk.marketing_id, 'Sales', v_due,
    v_percent, round(v_due * v_percent / 100.0), 50, 'Pending',
    'Komisi SPK ' || v_spk.spk_number
  )
  on conflict (transaction_id, commission_type) do nothing;

  perform public.refresh_marketing_commission_eligibility(v_spk.transaction_id);
end;
$$;
revoke all on function public._create_spk_commission(bigint) from public, anon, authenticated;

create or replace function public.trg_create_marketing_commission()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'Approved' or new.transaction_id is null or new.marketing_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'Approved' and old.transaction_id is not distinct from new.transaction_id then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status <> 'Approved'
     and not exists (select 1 from public.spk_commission_drafts d where d.spk_request_id = new.id) then
    raise exception 'Isi persentase komisi pemasar sebelum menyetujui SPK.';
  end if;

  perform public._create_spk_commission(new.id);
  return new;
end;
$$;

create or replace function public.admin_set_spk_commission(p_spk_id bigint, p_percent numeric)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_spk public.spk_requests%rowtype;
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat mengisi komisi.' using errcode = '42501';
  end if;
  if p_percent is null or p_percent <= 0 or p_percent > 100 then
    raise exception 'Persentase komisi harus lebih dari 0 dan paling banyak 100.';
  end if;

  select * into v_spk from public.spk_requests where id = p_spk_id for update;
  if not found then raise exception 'SPK tidak ditemukan.'; end if;
  if v_spk.status not in ('Submitted', 'Under Review', 'Approved') then
    raise exception 'SPK ini tidak lagi aktif.';
  end if;
  if v_spk.transaction_id is not null and exists (
    select 1 from public.marketing_commissions where transaction_id = v_spk.transaction_id
  ) then
    raise exception 'Nilai komisi sudah dikunci sejak SPK disetujui.';
  end if;

  insert into public.spk_commission_drafts (spk_request_id, percent, updated_by)
  values (p_spk_id, p_percent, auth.uid())
  on conflict (spk_request_id) do update
    set percent = excluded.percent, updated_by = excluded.updated_by, updated_at = now();

  perform public._create_spk_commission(p_spk_id);
end;
$$;
revoke all on function public.admin_set_spk_commission(bigint, numeric) from public, anon;
grant execute on function public.admin_set_spk_commission(bigint, numeric) to authenticated;

-- Hubungkan klien ke pemasar (043) memakai pembuatan komisi yang sama.
create or replace function public.admin_link_customer_marketing(p_customer_id bigint, p_marketing_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat menghubungkan klien ke pemasar.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_marketing_id and role = 'marketing') then
    raise exception 'Pilih akun pemasar.';
  end if;

  select * into v_customer from public.customers where id = p_customer_id for update;
  if not found then raise exception 'Klien tidak ditemukan.'; end if;
  if v_customer.registration_source <> 'Client' then
    raise exception 'Hanya klien yang daftar sendiri yang dapat dihubungkan di sini.';
  end if;
  if v_customer.marketing_id is not null then
    raise exception 'Klien ini sudah terhubung dengan pemasar.';
  end if;

  perform set_config('app.ownership_change_reason', 'Dihubungkan Admin', true);
  update public.customers set marketing_id = p_marketing_id, updated_at = now() where id = p_customer_id;

  update public.spk_requests set marketing_id = p_marketing_id
   where customer_id = p_customer_id and marketing_id is null;

  perform public._create_spk_commission(s.id)
     from public.spk_requests s
    where s.customer_id = p_customer_id and s.marketing_id = p_marketing_id and s.status = 'Approved';
end;
$$;

-- Penggabungan data klien (044).
create or replace function public._attach_customer_spk_marketing(p_customer_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_marketing uuid;
  v_spk record;
begin
  select c.marketing_id into v_marketing
    from public.customers c
    join public.profiles p on p.id = c.marketing_id and p.role in ('marketing', 'marketing_head')
   where c.id = p_customer_id;
  if v_marketing is null then return; end if;

  for v_spk in
    update public.spk_requests set marketing_id = v_marketing
     where customer_id = p_customer_id and marketing_id is null
    returning id
  loop
    perform public._create_spk_commission(v_spk.id);
  end loop;
end;
$$;
revoke all on function public._attach_customer_spk_marketing(bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. AJB diselesaikan bersama tanggal tanda tangan.
-- ---------------------------------------------------------------------------
create or replace function public.admin_complete_spk_ajb(p_step_id bigint, p_signed_date date, p_note text default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat menyelesaikan langkah proses' using errcode = '42501';
  end if;
  if p_signed_date is null or p_signed_date > (now() at time zone 'Asia/Makassar')::date then
    raise exception 'Tanggal tanda tangan AJB tidak boleh kosong atau di masa depan.';
  end if;

  update public.spk_process_steps set signed_date = p_signed_date
   where id = p_step_id and step_key = 'ajb' and status <> 'done';
  if not found then raise exception 'Langkah AJB tidak ditemukan atau sudah selesai.'; end if;

  -- Syarat urutan dan pelunasan tetap diperiksa di sini; gagal berarti semua batal.
  perform public.admin_complete_spk_step(p_step_id, p_note);
end;
$$;
revoke all on function public.admin_complete_spk_ajb(bigint, date, text) from public, anon;
grant execute on function public.admin_complete_spk_ajb(bigint, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Pencairan: tambah catatan dan periksa jadwal cair saat itu juga.
-- ---------------------------------------------------------------------------
drop function if exists public.admin_pay_marketing_commission(bigint, text, text, timestamptz);

create or replace function public.admin_pay_marketing_commission(
  p_commission_id bigint,
  p_proof_path text,
  p_bank_reference text default null,
  p_paid_at timestamptz default now(),
  p_note text default null
)
returns public.marketing_commissions
language plpgsql security definer set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_commission public.marketing_commissions%rowtype;
  v_financial_id bigint;
  v_journal_id bigint;
  v_date date;
  v_reference text := nullif(btrim(coalesce(p_bank_reference, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_proof text := nullif(btrim(coalesce(p_proof_path, '')), '');
begin
  if v_actor is null or not exists (
    select 1 from public.profiles p where p.id = v_actor and p.role in ('admin', 'owner')
  ) then
    raise exception 'Hanya Admin atau Owner yang dapat mencatat pencairan komisi.';
  end if;

  if p_paid_at is null or p_paid_at > now() then
    raise exception 'Tanggal pencairan tidak valid.';
  end if;

  perform public.refresh_marketing_commission_eligibility(transaction_id)
     from public.marketing_commissions where id = p_commission_id;

  select * into v_commission
  from public.marketing_commissions where id = p_commission_id for update;
  if not found then raise exception 'Komisi tidak ditemukan.'; end if;
  if v_commission.status not in ('Eligible', 'Processing') then
    raise exception 'Komisi belum masuk jadwal cair.';
  end if;
  if v_commission.commission_amount <= 0 then
    raise exception 'Nominal komisi tidak valid.';
  end if;

  v_date := (p_paid_at at time zone 'Asia/Makassar')::date;
  if v_date < v_commission.release_date then
    raise exception 'Tanggal bayar tidak boleh sebelum jadwal cair %.', to_char(v_commission.release_date, 'DD-MM-YYYY');
  end if;

  if v_proof is null then
    raise exception 'Unggah bukti pembayaran komisi terlebih dahulu.';
  end if;
  if v_proof not like ('commission/' || v_commission.id::text || '/%') then
    raise exception 'Bukti pembayaran tidak sesuai dengan komisi ini.';
  end if;
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'payment-proofs' and o.name = v_proof
  ) then
    raise exception 'File bukti pembayaran tidak ditemukan. Unggah ulang.';
  end if;

  insert into public.financial_transactions (
    flow_direction, category, amount, source_table, source_id,
    idempotency_key, bank_reference, occurred_on, posted_at
  ) values (
    'outflow', 'Komisi Marketing', v_commission.commission_amount, 'marketing_commissions', v_commission.id,
    'marketing-commission:' || v_commission.id::text, v_reference, v_date, p_paid_at
  ) returning id into v_financial_id;

  insert into public.financial_journals (financial_transaction_id, journal_date, description, created_by)
  values (v_financial_id, v_date, 'Pencairan komisi Marketing #' || v_commission.id::text, v_actor)
  returning id into v_journal_id;

  insert into public.financial_journal_lines (journal_id, account_code, debit, credit)
  values
    (v_journal_id, '5110', v_commission.commission_amount, 0),
    (v_journal_id, '1010', 0, v_commission.commission_amount);

  perform set_config('app.commission_payout', 'on', true);
  update public.marketing_commissions
  set status = 'Paid', paid_at = p_paid_at, paid_by = v_actor,
      proof_path = v_proof, bank_reference = v_reference, payout_note = v_note, updated_at = now()
  where id = v_commission.id
  returning * into v_commission;

  return v_commission;
end;
$function$;

revoke execute on function public.admin_pay_marketing_commission(bigint, text, text, timestamptz, text)
  from public, anon;
grant execute on function public.admin_pay_marketing_commission(bigint, text, text, timestamptz, text)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 7. Terapkan jadwal baru ke komisi yang belum dibayar, lalu jadwalkan cek harian
--    (16.05 UTC = 00.05 WITA).
-- ---------------------------------------------------------------------------
select public.refresh_marketing_commission_eligibility(transaction_id)
  from public.marketing_commissions
 where status in ('Pending', 'Eligible');

select cron.schedule('poliland-commission-release', '5 16 * * *',
  'select public.refresh_due_marketing_commissions()');

commit;
