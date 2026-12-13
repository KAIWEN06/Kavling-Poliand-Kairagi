-- Pengaman pengajuan SPK: kaveling terjual atau berharga tidak wajar ditolak.
-- Batas harga sama dengan src/utils/spkLot.ts. Impor data lama dikecualikan.

create or replace function public.guard_spk_lot_sellable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  l public.lots%rowtype;
  v_price numeric;
begin
  if coalesce(current_setting('app.legacy_import', true), '') = 'on' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.lot_id is not distinct from old.lot_id then
    return new;
  end if;

  select * into l from public.lots where id = new.lot_id;
  if not found then
    raise exception 'Kaveling tidak ditemukan.';
  end if;
  if lower(coalesce(l.status::text, '')) in ('sold', 'terjual') then
    raise exception 'Kaveling ini sudah terjual.';
  end if;

  v_price := case when coalesce(l.promo_price, 0) > 0
                   and (coalesce(l.cash_price, 0) <= 0 or l.promo_price < l.cash_price)
                  then l.promo_price else coalesce(l.cash_price, 0) end;
  if v_price < 10000000 or v_price > 10000000000 then
    raise exception 'Harga kaveling belum benar. Perbaiki harga kaveling sebelum mengajukan SPK.';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_spk_lot_sellable() from public, anon, authenticated;

drop trigger if exists trg_guard_spk_lot_sellable on public.spk_requests;
create trigger trg_guard_spk_lot_sellable
  before insert or update of lot_id on public.spk_requests
  for each row execute function public.guard_spk_lot_sellable();
