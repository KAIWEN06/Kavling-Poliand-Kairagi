-- Tanda jadi tidak dikembalikan.
--
-- Satu kaveling hanya bisa dipesan satu orang (guard_spk_lot_availability dan
-- idx_spk_active_lot_unique), jadi tidak ada dua pembeli yang membayar untuk
-- kaveling yang sama. Bila penolakan terjadi karena kesalahan pihak pengembang,
-- tanda jadi dipakai ulang pada SPK pengganti ("Administrative Error").
--
-- Catatan pengembalian yang sudah ditransfer (Refunded) tidak diubah.
-- Aman diulang.

begin;

-- 1. Penolakan SPK tidak lagi membuat antrean pengembalian.
drop trigger if exists trg_create_booking_fee_refund_on_spk_rejection on public.spk_requests;
drop function if exists public.create_booking_fee_refund_on_spk_rejection();

-- 2. Pencatatan pengembalian baru ditutup. Fungsi ini bisa membuat catatannya
--    sendiri, jadi mematikan trigger saja belum cukup.
revoke execute on function public.record_booking_fee_refund(bigint, text, text, text, text, timestamptz)
  from public, anon, authenticated;

-- 3. Bersihkan antrean yang belum ditransfer. Belum ada uang keluar.
delete from public.booking_fee_refunds where status = 'Pending Refund';
delete from public.notifications where type = 'booking_fee_refund_pending';

-- 4. Kesalahan administratif hanya boleh dipilih setelah bukti diperiksa. Bila
--    tidak, tanda jadi yang diverifikasi belakangan tidak bisa dipakai ulang.
create or replace function public.admin_reject_spk_request_with_category(
  p_request_id bigint,
  p_rejection_reason text,
  p_rejection_category text default 'Other'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment record;
  v_actor uuid := auth.uid();
  v_required bigint;
begin
  if p_rejection_category not in ('Administrative Error', 'Buyer Cancellation', 'Other') then
    raise exception 'Kategori penolakan tidak valid.';
  end if;
  if nullif(btrim(p_rejection_reason), '') is null then
    raise exception 'Alasan penolakan wajib diisi.';
  end if;
  if p_rejection_category = 'Administrative Error' and exists (
    select 1 from public.payments
    where spk_request_id = p_request_id
      and payment_category = 'Booking'
      and status in ('Pending', 'Needs Reupload')
  ) then
    raise exception 'Verifikasi tanda jadi di Keuangan dulu agar bisa dipakai pada SPK pengganti.';
  end if;

  -- Gunakan validasi role/status dari RPC existing.
  perform public.admin_reject_spk_request(p_request_id, p_rejection_reason);

  update public.spk_requests
  set rejection_category = p_rejection_category
  where id = p_request_id and status = 'Rejected';

  if p_rejection_category <> 'Administrative Error' then
    return;
  end if;

  select booking_fee_snapshot into v_required
  from public.spk_requests where id = p_request_id;

  for v_payment in
    select id, amount
    from public.payments
    where spk_request_id = p_request_id
      and payment_category = 'Booking'
      and status = 'Confirmed'
      and proof_path is not null
      and amount >= coalesce(v_required, 1000000)
    order by verified_at desc nulls last, created_at desc
  loop
    insert into public.spk_booking_fee_reuse (
      payment_id, source_spk_request_id, current_spk_request_id,
      reuse_status, available_reason
    ) values (
      v_payment.id, p_request_id, null, 'Available', btrim(p_rejection_reason)
    )
    on conflict (payment_id) do update set
      source_spk_request_id = excluded.source_spk_request_id,
      current_spk_request_id = null,
      reuse_status = 'Available',
      available_reason = excluded.available_reason,
      updated_at = now();

    insert into public.spk_booking_fee_reuse_history (
      payment_id, from_spk_request_id, to_spk_request_id,
      action, reason, actor_id
    ) values (
      v_payment.id, p_request_id, null,
      'Made Available', btrim(p_rejection_reason), v_actor
    );
  end loop;
end;
$$;

-- 5. SPK yang sudah ditolak karena kesalahan administratif tetapi belum punya
--    jatah pakai ulang (misalnya dari data demo) diberi jatahnya.
insert into public.spk_booking_fee_reuse (
  payment_id, source_spk_request_id, current_spk_request_id, reuse_status, available_reason
)
select p.id, s.id, null, 'Available', coalesce(s.rejection_reason, 'Kesalahan administratif')
from public.spk_requests s
join public.payments p on p.spk_request_id = s.id
where s.status = 'Rejected'
  and s.rejection_category = 'Administrative Error'
  and p.payment_category = 'Booking'
  and p.status = 'Confirmed'
  and p.proof_path is not null
  and p.amount >= coalesce(s.booking_fee_snapshot, 1000000)
on conflict (payment_id) do nothing;

commit;
