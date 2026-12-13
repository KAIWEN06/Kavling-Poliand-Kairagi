-- Admin memindahkan tanda jadi ke SPK pengganti.
--
-- client_reuse_spk_booking_fee hanya berlaku untuk SPK yang diajukan klien
-- sendiri. SPK buatan Admin atau pemasaran perlu jalur ini.
-- Aman diulang.

begin;

-- Tabel jatah pakai ulang tidak bisa dibaca langsung oleh aplikasi.
create or replace function public.admin_movable_booking_fees()
returns table (source_spk_request_id bigint, payment_id bigint, amount bigint)
language sql
stable
security definer
set search_path = public
as $$
  select u.source_spk_request_id::bigint, p.id::bigint, p.amount::bigint
  from public.spk_booking_fee_reuse u
  join public.spk_requests s on s.id = u.source_spk_request_id
  join public.payments p on p.id = u.payment_id
  where u.reuse_status = 'Available'
    and u.current_spk_request_id is null
    and s.status = 'Rejected'
    and s.rejection_category = 'Administrative Error'
    and p.status = 'Confirmed'
    and p.spk_request_id = s.id
    and exists (select 1 from public.profiles pr where pr.id = auth.uid() and pr.role = 'admin');
$$;

create or replace function public.admin_move_booking_fee(
  p_payment_id bigint,
  p_new_spk_request_id bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_new public.spk_requests%rowtype;
  v_source public.spk_requests%rowtype;
  v_source_id bigint;
  v_payment public.payments%rowtype;
begin
  if v_actor is null or not exists (
    select 1 from public.profiles where id = v_actor and role = 'admin'
  ) then
    raise exception 'Hanya Admin yang dapat memindahkan tanda jadi.';
  end if;

  select * into v_new from public.spk_requests where id = p_new_spk_request_id for update;
  if not found or v_new.status not in ('Submitted', 'Under Review') then
    raise exception 'SPK pengganti tidak dapat menerima tanda jadi.';
  end if;

  select u.source_spk_request_id into v_source_id
  from public.spk_booking_fee_reuse u
  where u.payment_id = p_payment_id
    and u.reuse_status = 'Available'
    and u.current_spk_request_id is null
  for update;
  if not found then
    raise exception 'Tanda jadi ini sudah dipakai atau tidak tersedia.';
  end if;

  select * into v_source from public.spk_requests where id = v_source_id;
  if v_source.status <> 'Rejected' or v_source.rejection_category <> 'Administrative Error' then
    raise exception 'Tanda jadi hanya dapat dipindahkan dari SPK yang ditolak karena kesalahan administratif.';
  end if;
  if v_source.customer_id is distinct from v_new.customer_id then
    raise exception 'SPK pengganti harus atas nama klien yang sama.';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if v_payment.status <> 'Confirmed'
     or v_payment.payment_category <> 'Booking'
     or v_payment.proof_path is null
     or v_payment.spk_request_id is distinct from v_source_id
     or v_payment.amount < coalesce(v_new.booking_fee_snapshot, 1000000) then
    raise exception 'Pembayaran tanda jadi tidak memenuhi syarat.';
  end if;

  if exists (
    select 1 from public.payments
    where spk_request_id = v_new.id and payment_category = 'Booking'
  ) then
    raise exception 'SPK pengganti sudah punya pembayaran tanda jadi.';
  end if;

  update public.payments
  set spk_request_id = v_new.id, lot_id = v_new.lot_id
  where id = p_payment_id;

  update public.spk_booking_fee_reuse
  set current_spk_request_id = v_new.id, reuse_status = 'Linked', updated_at = now()
  where payment_id = p_payment_id;

  insert into public.spk_booking_fee_reuse_history (
    payment_id, from_spk_request_id, to_spk_request_id, action, reason, actor_id
  ) values (
    p_payment_id, v_source_id, v_new.id,
    'Reused', 'Tanda jadi dipindahkan Admin ke SPK pengganti.', v_actor
  );

  -- Pemasar yang membawa klien tetap tercatat di SPK pengganti.
  update public.spk_requests
  set marketing_id = v_source.marketing_id
  where id = v_new.id and marketing_id is null and v_source.marketing_id is not null;
end;
$$;

revoke all on function public.admin_movable_booking_fees() from public, anon;
revoke all on function public.admin_move_booking_fee(bigint, bigint) from public, anon;
grant execute on function public.admin_movable_booking_fees() to authenticated;
grant execute on function public.admin_move_booking_fee(bigint, bigint) to authenticated;

commit;
