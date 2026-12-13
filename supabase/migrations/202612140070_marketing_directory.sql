-- Alamat terstruktur pemasar (kolom sama dengan customers) dan pembacaan
-- data diri + kontak untuk Kepala Pemasaran, Admin, dan Pemilik.

alter table public.marketing_profiles
  add column if not exists country_code text,
  add column if not exists country_name text,
  add column if not exists province_code text,
  add column if not exists province_name text,
  add column if not exists city_code text,
  add column if not exists city_name text,
  add column if not exists district_code text,
  add column if not exists district_name text,
  add column if not exists village_code text,
  add column if not exists village_name text,
  add column if not exists street_address text;

-- security definer: email hanya ada di auth.users.
create or replace function public.get_marketing_directory(p_id uuid default null)
returns table (
  id uuid, full_name text, email text, employee_code text, phone text, whatsapp_phone text,
  photo_url text, join_date date, is_active boolean, address text,
  country_code text, country_name text, province_code text, province_name text,
  city_code text, city_name text, district_code text, district_name text,
  village_code text, village_name text, street_address text
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.full_name::text, u.email::text, m.employee_code, m.phone, m.whatsapp_phone,
    m.photo_url, m.join_date,
    coalesce(m.is_active, true) and coalesce(u.banned_until <= now(), true),
    m.address,
    m.country_code, m.country_name, m.province_code, m.province_name,
    m.city_code, m.city_name, m.district_code, m.district_name,
    m.village_code, m.village_name, m.street_address
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.marketing_profiles m on m.user_id = p.id
  where p.role = 'marketing'
    and (p_id is null or p.id = p_id)
    and (public.is_marketing_head() or public.is_team_manager())
  order by p.full_name;
$$;

revoke all on function public.get_marketing_directory(uuid) from public, anon;
grant execute on function public.get_marketing_directory(uuid) to authenticated;
