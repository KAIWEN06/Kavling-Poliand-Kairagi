-- Penggabungan data klien: SPK tanpa pemasar mengikuti pemasar hasil gabungan,
-- dan SPK yang sudah disetujui dibuatkan komisinya. Berlaku untuk verifikasi
-- nomor oleh klien dan Gabung Data oleh Admin. Aman dijalankan ulang.
begin;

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

  -- Hanya SPK yang belum punya pemasar; komisi pemasar lain tidak tersentuh.
  for v_spk in
    update public.spk_requests set marketing_id = v_marketing
     where customer_id = p_customer_id and marketing_id is null
    returning spk_number, transaction_id, status, coalesce(booking_fee_snapshot, 1000000) as base
  loop
    -- SPK yang belum disetujui ditangani trg_create_marketing_commission saat disetujui.
    continue when v_spk.status <> 'Approved' or not exists (
      select 1 from public.lot_transactions t
       where t.id = v_spk.transaction_id and t.status <> 'Cancelled');

    insert into public.marketing_commissions (
      transaction_id, marketing_id, commission_type, base_amount,
      commission_rate, commission_amount, release_threshold_percent, status, notes
    ) values (
      v_spk.transaction_id, v_marketing, 'Booking Fee', v_spk.base,
      50, round(v_spk.base * 50 / 100.0), 50, 'Pending',
      'Komisi SPK ' || v_spk.spk_number || ': 50% dari Booking Fee, cair saat pembayaran kavling (di luar Booking Fee) mencapai 50%.'
    )
    on conflict (transaction_id, commission_type) do nothing;

    perform public.refresh_marketing_commission_eligibility(v_spk.transaction_id);
  end loop;
end;
$$;

-- Hanya dipanggil dari fungsi penggabungan.
revoke all on function public._attach_customer_spk_marketing(bigint) from public, anon, authenticated;

-- Disisipkan ke merge_customers_core yang sedang berjalan agar bagian lain tetap sama.
do $migration$
declare
  v_def text := pg_get_functiondef('public.merge_customers_core(bigint,bigint,text,uuid)'::regprocedure);
  v_anchor constant text := 'where id = p_keep;';
begin
  if position('_attach_customer_spk_marketing' in v_def) > 0 then
    raise notice 'merge_customers_core sudah diperbarui.';
    return;
  end if;
  if (length(v_def) - length(replace(v_def, v_anchor, ''))) / length(v_anchor) <> 1 then
    raise exception 'Isi merge_customers_core berbeda dari perkiraan. Migrasi dibatalkan.';
  end if;
  execute replace(v_def, v_anchor,
    v_anchor || E'\n\n  perform public._attach_customer_spk_marketing(p_keep);');
end
$migration$;

commit;
