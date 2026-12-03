-- Alamat Client terkunci hanya selama ia punya SPK berjalan, karena alamat itu
-- tersalin ke SPK. SPK ditolak atau dibatalkan membukanya lagi.
-- Admin, marketing, dan finance tetap bisa memperbaikinya.
create or replace function public.client_address_locked()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.customers c
    join public.spk_requests s on s.customer_id = c.id
    where c.user_id = auth.uid()
      and s.status in ('Submitted', 'Under Review', 'Approved')
  );
$$;

revoke all on function public.client_address_locked() from public, anon;
grant execute on function public.client_address_locked() to authenticated;

create or replace function public.lock_client_address()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_complete boolean;
begin
  if auth.uid() is null or old.user_id is distinct from auth.uid() or public.current_app_role() <> 'client' then
    return new;
  end if;

  -- Alamat lama yang belum lengkap masih boleh dilengkapi.
  v_complete := coalesce(btrim(old.street_address), '') <> ''
    and case
      when coalesce(old.country_code, 'ID') = 'ID' then
        coalesce(old.province_code, '') <> '' and coalesce(old.city_code, '') <> ''
        and coalesce(old.district_code, '') <> '' and coalesce(old.village_code, '') <> ''
      else
        coalesce(btrim(old.province_name), '') <> '' and coalesce(btrim(old.city_name), '') <> ''
    end;

  if v_complete
    and row(new.country_code, new.country_name, new.province_code, new.province_name, new.city_code, new.city_name,
            new.district_code, new.district_name, new.village_code, new.village_name, new.street_address, new.address)
        is distinct from
        row(old.country_code, old.country_name, old.province_code, old.province_name, old.city_code, old.city_name,
            old.district_code, old.district_name, old.village_code, old.village_name, old.street_address, old.address)
    and public.client_address_locked()
  then
    raise exception 'Alamat terkunci selama SPK Anda berjalan.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_lock_client_address on public.customers;
create trigger trg_lock_client_address
  before update on public.customers
  for each row execute function public.lock_client_address();
