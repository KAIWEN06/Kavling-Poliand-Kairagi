-- Audit RLS tabel konten website (CMS). HANYA MEMBACA: tidak mengubah skema, kebijakan, atau data.
-- Jalankan di SQL Editor lalu baca pesan di tab "Messages"/"Notices".
-- Tujuan: memastikan hanya admin/superadmin yang bisa menulis konten, apa pun yang tampil di UI.

do $$
declare
  cms_tables text[] := array[
    'home_hero','home_features','home_highlights','home_about','home_cta','home_faq','home_faqs',
    'gallery','videos','contacts','site_settings','location_settings','progress','progress_updates',
    'about_content','about_points'
  ];
  t text;
  p record;
  g record;
  problems int := 0;
  checked int := 0;
begin
  foreach t in array cms_tables loop
    if to_regclass('public.' || t) is null then
      continue;
    end if;
    checked := checked + 1;

    -- 1) RLS harus aktif.
    if not (select relrowsecurity from pg_class where oid = to_regclass('public.' || t)) then
      raise warning '[BAHAYA] public.% : RLS MATI, siapa pun dengan anon key bisa menulis.', t;
      problems := problems + 1;
    end if;

    -- 2) Kebijakan tulis harus dibatasi ke admin.
    for p in
      select policyname, cmd, roles, coalesce(qual,'') as qual, coalesce(with_check,'') as wc
      from pg_policies
      where schemaname = 'public' and tablename = t and cmd in ('INSERT','UPDATE','DELETE','ALL')
    loop
      if p.qual in ('', 'true') and p.wc in ('', 'true')
         or not ((p.qual || ' ' || p.wc) ~* '(_is_admin_user|is_admin|admin|superadmin)') then
        raise warning '[BAHAYA] public.% : kebijakan "%" (%) tidak membatasi ke admin. qual=[%] check=[%]',
          t, p.policyname, p.cmd, p.qual, p.wc;
        problems := problems + 1;
      end if;
    end loop;

    -- 3) Role anon tidak boleh punya hak tulis (RLS tetap jadi lapisan utama, ini lapisan cadangan).
    for g in
      select privilege_type from information_schema.role_table_grants
      where table_schema = 'public' and table_name = t and grantee = 'anon'
        and privilege_type in ('INSERT','UPDATE','DELETE')
    loop
      raise warning '[PERIKSA] public.% : role anon punya hak % (aman hanya bila RLS aktif dan tak ada kebijakan tulis untuk anon).', t, g.privilege_type;
    end loop;
  end loop;

  -- 4) Bucket storage konten: tulis hanya admin.
  for p in
    select policyname, cmd, coalesce(qual,'') as qual, coalesce(with_check,'') as wc
    from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and cmd in ('INSERT','UPDATE','DELETE','ALL')
      and ((coalesce(qual,'') || coalesce(with_check,'')) ~* '(gallery|videos|cms|home)')
  loop
    if not ((p.qual || ' ' || p.wc) ~* '(_is_admin_user|is_admin|admin)') then
      raise warning '[BAHAYA] storage.objects : kebijakan "%" (%) menyentuh bucket konten tanpa pembatasan admin.', p.policyname, p.cmd;
      problems := problems + 1;
    end if;
  end loop;

  raise notice 'Audit RLS CMS selesai: % tabel diperiksa, % masalah ditemukan.', checked, problems;
  if checked = 0 then
    raise notice 'Tidak ada tabel dari daftar yang ditemukan. Sesuaikan array cms_tables dengan nama tabel CMS yang sebenarnya.';
  end if;
end $$;

-- Daftar lengkap kebijakan tulis untuk ditinjau manual.
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename in ('home_hero','home_features','gallery','videos','contacts'))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, cmd, policyname;
