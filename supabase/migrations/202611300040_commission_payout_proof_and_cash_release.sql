-- Aturan:
--   1. Pencairan komisi Marketing wajib disertai bukti transfer (file di
--      bucket payment-proofs, folder commission/<id>/). Marketing, Kepala
--      Bagian, Admin, dan Owner dapat melihat bukti itu.
--   2. Klien Cash: komisi langsung Eligible setelah ada pembayaran Cash
--      Purchase yang terkonfirmasi, tanpa menunggu 50% total tagihan.
--      Klien Installment tetap menunggu ambang 50%.
-- Besaran komisi tidak berubah. Aman diulang.

begin;

-- ---------------------------------------------------------------------------
-- 1. Kolom bukti transfer.
-- ---------------------------------------------------------------------------
alter table public.marketing_commissions
  add column if not exists proof_path text,
  add column if not exists bank_reference text;

-- ---------------------------------------------------------------------------
-- 2. Eligibility: Cash langsung, Installment mengikuti ambang.
-- ---------------------------------------------------------------------------
create or replace function public.refresh_marketing_commission_eligibility(p_transaction_id bigint)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_status text;
  v_percent numeric;
  v_paid numeric;
  v_type text;
  v_ready boolean;
begin
  if p_transaction_id is null then return; end if;

  select v.transaction_status, v.total_paid,
         case when v.total_due > 0 then v.total_paid * 100.0 / v.total_due else 0 end,
         t.payment_type
    into v_status, v_paid, v_percent, v_type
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

  -- total_paid sudah mengecualikan Booking Fee. Untuk Cash, satu pembayaran
  -- terkonfirmasi cukup.
  update public.marketing_commissions
     set status = 'Eligible', updated_at = now()
   where transaction_id = p_transaction_id
     and status = 'Pending'
     and (
       (v_type = 'Cash' and v_paid > 0)
       or v_percent >= coalesce(release_threshold_percent, 50)
     );

  update public.marketing_commissions
     set status = 'Pending', updated_at = now()
   where transaction_id = p_transaction_id
     and status = 'Eligible'
     and not (
       (v_type = 'Cash' and v_paid > 0)
       or v_percent >= coalesce(release_threshold_percent, 50)
     );
end;
$function$;

select public.refresh_marketing_commission_eligibility(transaction_id)
  from public.marketing_commissions
 where status in ('Pending', 'Eligible');

-- ---------------------------------------------------------------------------
-- 3. Pencairan wajib bukti transfer.
-- ---------------------------------------------------------------------------
drop function if exists public.admin_pay_marketing_commission(bigint, text, timestamptz);

create or replace function public.admin_pay_marketing_commission(
  p_commission_id bigint,
  p_proof_path text,
  p_bank_reference text default null,
  p_paid_at timestamptz default now()
)
returns public.marketing_commissions
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_actor uuid := auth.uid();
  v_commission public.marketing_commissions%rowtype;
  v_financial_id bigint;
  v_journal_id bigint;
  v_date date;
  v_reference text := nullif(btrim(coalesce(p_bank_reference, '')), '');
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

  select * into v_commission
  from public.marketing_commissions where id = p_commission_id for update;
  if not found then raise exception 'Komisi tidak ditemukan.'; end if;
  if v_commission.status not in ('Eligible', 'Processing') then
    raise exception 'Komisi belum dapat dicairkan. Klien cash perlu membayar lebih dulu, klien cicilan perlu mencapai % persen.',
      coalesce(v_commission.release_threshold_percent, 50);
  end if;
  if v_commission.commission_amount <= 0 then
    raise exception 'Nominal komisi tidak valid.';
  end if;

  if v_proof is null then
    raise exception 'Unggah bukti transfer komisi terlebih dahulu.';
  end if;
  if v_proof not like ('commission/' || v_commission.id::text || '/%') then
    raise exception 'Bukti transfer tidak sesuai dengan komisi ini.';
  end if;
  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'payment-proofs' and o.name = v_proof
  ) then
    raise exception 'File bukti transfer tidak ditemukan. Unggah ulang.';
  end if;

  v_date := (p_paid_at at time zone 'Asia/Makassar')::date;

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
      proof_path = v_proof, bank_reference = v_reference, updated_at = now()
  where id = v_commission.id
  returning * into v_commission;

  return v_commission;
end;
$function$;

revoke execute on function public.admin_pay_marketing_commission(bigint, text, text, timestamptz)
  from public, anon;
grant execute on function public.admin_pay_marketing_commission(bigint, text, text, timestamptz)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Pemilik komisi dan atasannya boleh melihat bukti. RLS tabel komisi
--    sudah membatasi baris yang terlihat (milik sendiri, tim Kepala
--    Bagian, atau admin); Owner ditambahkan langsung lewat role.
--    Unggah memakai kebijakan "Admin upload payment proofs".
-- ---------------------------------------------------------------------------
drop policy if exists "Read commission payout proof" on storage.objects;
create policy "Read commission payout proof" on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'commission'
    and (
      exists (select 1 from public.marketing_commissions c where c.proof_path = objects.name)
      or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'owner')
    )
  );

commit;
