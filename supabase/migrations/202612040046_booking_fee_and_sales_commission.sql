-- Setiap SPK berpemasar mendapat dua komisi:
--   'Booking Fee' : 50% tanda jadi, bisa cair begitu SPK disetujui (tanda jadi
--                   sudah terkonfirmasi Admin).
--   'Sales'       : persen dari total tagihan, aturan cair tetap seperti 045.
-- Bergantung pada 045. Aman dijalankan ulang.

begin;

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
  v_booking date;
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

  -- Komisi tanda jadi: bisa cair sejak tanda jadi terkonfirmasi penuh.
  -- Dicari lewat SPK karena payments.transaction_id baru terisi setelah SPK disetujui.
  select (max(coalesce(p.verified_at, p.submitted_at)) at time zone 'Asia/Makassar')::date
    into v_booking
    from public.spk_requests r
    join public.payments p on p.spk_request_id = r.id
   where r.transaction_id = p_transaction_id
     and p.payment_category = 'Booking' and p.status = 'Confirmed'
   group by r.id
  having sum(p.amount) >= coalesce(max(r.booking_fee_snapshot), 1000000)
   limit 1;

  update public.marketing_commissions
     set release_date = v_booking,
         status = case when v_booking is not null then 'Eligible' else 'Pending' end,
         updated_at = now()
   where transaction_id = p_transaction_id
     and commission_type = 'Booking Fee'
     and status in ('Pending', 'Eligible')
     and (release_date is distinct from v_booking
          or status is distinct from case when v_booking is not null then 'Eligible' else 'Pending' end);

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
      from public.marketing_commissions
     where transaction_id = p_transaction_id and commission_type = 'Sales';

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
     and commission_type = 'Sales'
     and status in ('Pending', 'Eligible')
     and (release_date is distinct from v_release
          or status is distinct from case when v_release <= v_today then 'Eligible' else 'Pending' end);
end;
$function$;

create or replace function public._create_spk_commission(p_spk_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_spk public.spk_requests%rowtype;
  v_percent numeric;
  v_booking bigint;
  v_due bigint;
begin
  select * into v_spk from public.spk_requests where id = p_spk_id;
  if v_spk.status is distinct from 'Approved'
     or v_spk.transaction_id is null or v_spk.marketing_id is null then
    return;
  end if;

  select round(total_due) into v_due
    from public.v_transaction_payment_summary
   where transaction_id = v_spk.transaction_id and transaction_status <> 'Cancelled';
  if v_due is null then return; end if;

  -- 1. Komisi tanda jadi: 50% dari tanda jadi.
  v_booking := coalesce(v_spk.booking_fee_snapshot, 1000000);
  insert into public.marketing_commissions (
    transaction_id, marketing_id, commission_type, base_amount,
    commission_rate, commission_amount, release_threshold_percent, status, notes
  ) values (
    v_spk.transaction_id, v_spk.marketing_id, 'Booking Fee', v_booking,
    50, round(v_booking * 50 / 100.0), null, 'Pending',
    'Komisi tanda jadi SPK ' || v_spk.spk_number
  )
  on conflict (transaction_id, commission_type) do nothing;

  -- 2. Komisi penjualan: persen dari total tagihan, bila persennya sudah diisi.
  select percent into v_percent from public.spk_commission_drafts where spk_request_id = p_spk_id;
  if v_percent is not null then
    insert into public.marketing_commissions (
      transaction_id, marketing_id, commission_type, base_amount,
      commission_rate, commission_amount, release_threshold_percent, status, notes
    ) values (
      v_spk.transaction_id, v_spk.marketing_id, 'Sales', v_due,
      v_percent, round(v_due * v_percent / 100.0), 50, 'Pending',
      'Komisi penjualan SPK ' || v_spk.spk_number
    )
    on conflict (transaction_id, commission_type) do nothing;
  end if;

  perform public.refresh_marketing_commission_eligibility(v_spk.transaction_id);
end;
$$;
revoke all on function public._create_spk_commission(bigint) from public, anon, authenticated;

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
    select 1 from public.marketing_commissions
     where transaction_id = v_spk.transaction_id and commission_type = 'Sales'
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

-- SPK disetujui yang belum punya komisi tanda jadi, lalu hitung ulang status.
select public._create_spk_commission(id) from public.spk_requests where status = 'Approved';

select public.refresh_marketing_commission_eligibility(transaction_id)
  from public.marketing_commissions
 where status in ('Pending', 'Eligible');

commit;
