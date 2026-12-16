-- Komisi penjualan dihitung dari harga pokok kavling (final_price), bukan total
-- tagihan yang sudah memuat margin cicilan. Komisi yang sudah terbentuk tidak diubah.
begin;

create or replace function public._create_spk_commission(p_spk_id bigint)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_spk public.spk_requests%rowtype;
  v_percent numeric;
  v_booking bigint;
  v_base bigint;
begin
  select * into v_spk from public.spk_requests where id = p_spk_id;
  if v_spk.status is distinct from 'Approved'
     or v_spk.transaction_id is null or v_spk.marketing_id is null then
    return;
  end if;

  select round(t.final_price) into v_base
    from public.lot_transactions t
   where t.id = v_spk.transaction_id and t.status <> 'Cancelled';
  if v_base is null then return; end if;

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

  -- 2. Komisi penjualan: persen dari harga pokok kavling, bila persennya sudah diisi.
  select percent into v_percent from public.spk_commission_drafts where spk_request_id = p_spk_id;
  if v_percent is not null then
    insert into public.marketing_commissions (
      transaction_id, marketing_id, commission_type, base_amount,
      commission_rate, commission_amount, release_threshold_percent, status, notes
    ) values (
      v_spk.transaction_id, v_spk.marketing_id, 'Sales', v_base,
      v_percent, round(v_base * v_percent / 100.0), 50, 'Pending',
      'Komisi penjualan SPK ' || v_spk.spk_number
    )
    on conflict (transaction_id, commission_type) do nothing;
  end if;

  perform public.refresh_marketing_commission_eligibility(v_spk.transaction_id);
end;
$$;
revoke all on function public._create_spk_commission(bigint) from public, anon, authenticated;

commit;
