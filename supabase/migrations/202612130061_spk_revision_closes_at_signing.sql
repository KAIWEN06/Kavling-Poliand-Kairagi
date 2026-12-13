-- Revisi Pesanan ditutup begitu tahap "Tanda tangan SPK dan tanda jadi" selesai
-- (sebelumnya baru ditutup setelah PPJB). Hanya penghalang itu yang berubah;
-- admin_revise_spk_order memakai hitungan ini, jadi penyimpanan ikut ditolak.

create or replace function public._spk_revision_quote(
  p_spk_request_id bigint,
  p_lot_id bigint,
  p_payment_method text,
  p_plan_id bigint,
  p_down_payment bigint
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  s public.spk_requests%rowtype;
  t public.lot_transactions%rowtype;
  l public.lots%rowtype;
  v_blockers text[] := '{}';
  v_price numeric;
  v_dp numeric := 0;
  v_months integer;
  v_margin numeric := 0;
  v_monthly numeric;
  v_custom numeric;
  v_principal numeric;
  v_installments numeric := 0;
  v_total numeric;
  v_carried numeric;
  v_booking numeric;
begin
  select * into s from public.spk_requests where id = p_spk_request_id;
  if not found or s.status <> 'Approved' or s.transaction_id is null then
    raise exception 'Hanya SPK yang sudah disetujui yang dapat direvisi.';
  end if;
  select * into t from public.lot_transactions where id = s.transaction_id;
  if t.status <> 'Booking' then
    v_blockers := v_blockers || 'Hanya pembelian berstatus Dipesan yang dapat direvisi.'::text;
  end if;

  if exists (select 1 from public.spk_process_steps x
              where x.spk_request_id = s.id and x.status = 'done'
                and x.step_key in ('ttd_spk', 'ppjb', 'cicilan', 'ajb', 'shm', 'serah_terima')) then
    v_blockers := v_blockers || 'SPK sudah ditandatangani, jadi pesanan tidak dapat direvisi.'::text;
  end if;
  if exists (select 1 from public.payments p
              where p.transaction_id = t.id and p.status in ('Pending', 'Needs Reupload')) then
    v_blockers := v_blockers || 'Masih ada pembayaran yang belum selesai diverifikasi.'::text;
  end if;
  if exists (select 1 from public.purchase_cancellation_requests q
              where q.transaction_id = t.id and q.status = 'Pending') then
    v_blockers := v_blockers || 'Ada pengajuan pembatalan yang belum diputuskan.'::text;
  end if;
  if exists (select 1 from public.default_notices d where d.transaction_id = t.id)
     or exists (select 1 from public.default_reviews d where d.transaction_id = t.id)
     or exists (select 1 from public.installment_penalties ip
                  join public.installment_schedules i on i.id = ip.installment_schedule_id
                 where i.transaction_id = t.id) then
    v_blockers := v_blockers || 'Pembelian ini punya catatan tunggakan atau denda.'::text;
  end if;

  select * into l from public.lots where id = p_lot_id;
  if not found then
    raise exception 'Kavling tidak ditemukan.';
  end if;

  if p_lot_id = s.lot_id then
    v_price := s.lot_price_snapshot;
  else
    v_price := case when coalesce(l.promo_price, 0) > 0
                     and (coalesce(l.cash_price, 0) <= 0 or l.promo_price < l.cash_price)
                    then l.promo_price else l.cash_price end;
    if l.status <> 'Available' or exists (
         select 1 from public.spk_requests o
          where o.lot_id = p_lot_id and o.id <> s.id
            and o.status in ('Submitted', 'Under Review', 'Approved')) then
      v_blockers := v_blockers || 'Kavling pengganti tidak tersedia.'::text;
    end if;
  end if;
  if coalesce(v_price, 0) <= 0 then
    raise exception 'Harga kavling belum tersedia.';
  end if;

  if p_payment_method = 'Installment' then
    v_dp := coalesce(p_down_payment, 0);
    if v_dp < 0 or v_dp >= v_price then
      raise exception 'DP harus Rp0 atau lebih kecil dari harga kavling.';
    end if;
    select pp.months, coalesce(pp.margin_percent, 0),
           case when li.is_custom then li.monthly_payment end
      into v_months, v_margin, v_custom
      from public.lot_installments li
      join public.payment_plans pp on pp.id = li.plan_id
     where li.lot_id = p_lot_id and li.plan_id = p_plan_id and pp.months between 1 and 24
     limit 1;
    if v_months is null then
      raise exception 'Tenor cicilan tidak tersedia untuk kavling ini.';
    end if;
    v_principal := v_price - v_dp;
    v_monthly := coalesce(v_custom,
      floor((v_principal + round(v_principal * v_margin / 100)) / v_months));
    v_installments := public.spk_installment_total(v_principal, v_margin, v_months, v_monthly);
    v_total := v_dp + v_installments;
  elsif p_payment_method = 'Cash' then
    v_total := v_price;
  else
    raise exception 'Metode pembayaran tidak valid.';
  end if;

  select coalesce(sum(amount) filter (
           where payment_category in ('Down Payment', 'Installment', 'Cash Purchase')), 0),
         coalesce(sum(amount) filter (where payment_category = 'Booking'), 0)
    into v_carried, v_booking
    from public.payments
   where transaction_id = t.id and status = 'Confirmed';

  if v_carried > v_total then
    v_blockers := v_blockers || 'Uang yang sudah masuk melebihi total tagihan baru. Selisihnya belum bisa dikembalikan lewat aplikasi.'::text;
  elsif p_payment_method = 'Installment' and v_carried > 0 and v_carried < v_dp then
    v_blockers := v_blockers || 'DP baru lebih besar dari uang yang sudah masuk. Pilih DP paling besar sejumlah uang yang sudah masuk.'::text;
  end if;

  if p_lot_id = s.lot_id and p_payment_method = s.payment_method
     and (p_payment_method = 'Cash'
          or (p_plan_id = s.payment_plan_id and v_dp = s.down_payment_snapshot)) then
    v_blockers := v_blockers || 'Belum ada yang berubah.'::text;
  end if;

  return jsonb_build_object(
    'lot_id', p_lot_id,
    'lot_number', l.lot_number,
    'payment_method', p_payment_method,
    'plan_id', case when p_payment_method = 'Installment' then p_plan_id end,
    'price', v_price,
    'down_payment', v_dp,
    'months', v_months,
    'margin_percent', v_margin,
    'monthly_payment', v_monthly,
    'installment_total', v_installments,
    'total_due', v_total,
    'carried_amount', v_carried,
    'credit_to_installments',
      case when p_payment_method = 'Installment' then greatest(v_carried - v_dp, 0) else 0 end,
    'remaining', greatest(v_total - v_carried, 0),
    'booking_fee_paid', v_booking,
    'blockers', to_jsonb(v_blockers)
  );
end;
$$;
revoke all on function public._spk_revision_quote(bigint, bigint, text, bigint, bigint)
  from public, anon, authenticated;
