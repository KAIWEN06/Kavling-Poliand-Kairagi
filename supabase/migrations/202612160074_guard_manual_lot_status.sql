-- Pengaman: status kaveling yang punya transaksi aktif (Booking/Sold) tidak boleh
-- diubah langsung oleh klien (admin/manager lewat API). Status itu harus mengikuti
-- alur transaksi dan pembayaran.
--
-- Yang tetap diizinkan:
--   * Kaveling tanpa transaksi aktif (milik owner/investor): admin boleh ubah manual.
--   * Perubahan dari fungsi security definer (approve SPK, koreksi, impor, dst.):
--     di sana current_user adalah pemilik fungsi, bukan authenticated.
--   * Perubahan dari trigger lain (mis. sync_lot_status_from_transaction):
--     pg_trigger_depth() > 1.
--
-- Trigger memakai nama 'aab_' agar jalan setelah aaa_block_owner_writes.

-- Pembaca RLS-bebas, hanya untuk dipanggil trigger di bawah.
create or replace function public._lot_has_active_transaction(p_lot_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.lot_transactions
     where lot_id = p_lot_id
       and status in ('Booking', 'Sold')
  );
$$;

revoke execute on function public._lot_has_active_transaction(bigint)
  from public, anon, authenticated;

-- Sengaja SECURITY INVOKER agar current_user tetap peran pemanggil.
create or replace function public.guard_manual_lot_status()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.status is not distinct from old.status then
    return new;
  end if;

  -- Hanya tulisan langsung dari klien (satu tingkat trigger, peran API).
  if pg_trigger_depth() > 1 or current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if public._lot_has_active_transaction(new.id) then
    raise exception
      'Kaveling ini punya transaksi aktif. Status mengikuti pembayaran dan tidak bisa diubah manual.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_manual_lot_status()
  from public, anon, authenticated;

drop trigger if exists aab_guard_manual_lot_status on public.lots;
create trigger aab_guard_manual_lot_status
  before update of status on public.lots
  for each row execute function public.guard_manual_lot_status();
