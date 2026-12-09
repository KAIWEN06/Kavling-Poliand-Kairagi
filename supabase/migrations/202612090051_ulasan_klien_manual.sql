-- Tambah ulasan manual untuk satu klien (isi ulasan berasal dari klien tersebut).
--
-- SEBELUM DIJALANKAN:
--   1. Isi v_rating, v_title, v_content, v_recommend, dan v_photo_file di bawah.
--   2. Unggah fotonya ke bucket 'review-photos' dengan path
--        <client_id>/<v_photo_file>
--      (client_id dicetak lewat NOTICE saat migrasi ini jalan; atau ambil dari
--      auth.users untuk email di bawah). Bisa lewat dashboard Supabase > Storage.
--   3. Trigger customer_reviews_guard memaksa status awal 'pending'. Ulasan baru
--      tampil publik setelah Admin menyetujuinya di /admin/ulasan, atau setelah
--      blok "SETUJUI LANGSUNG" di bagian bawah file ini dijalankan.

do $$
declare
  v_email      constant text     := '24013023@unikadelasalle.ac.id';
  v_rating     constant smallint := null;   -- ISI: 1 sampai 5
  v_title      constant text     := null;   -- ISI: 3 sampai 100 karakter
  v_content    constant text     := null;   -- ISI: 10 sampai 2000 karakter
  v_recommend  constant boolean  := null;   -- ISI: true atau false
  v_photo_file constant text     := null;   -- ISI: mis. 'foto-1.jpg' (jpg/png/webp, maks 3 MB)

  v_client_id uuid;
  v_role      text;
  v_photos    text[] := '{}';
begin
  if v_rating is null or v_title is null or v_content is null
     or v_recommend is null then
    raise exception 'Isi dulu v_rating, v_title, v_content, dan v_recommend sebelum menjalankan migrasi ini.';
  end if;

  select id into v_client_id
  from auth.users
  where lower(email) = lower(v_email);

  if v_client_id is null then
    raise exception 'Akun dengan email % tidak ditemukan.', v_email;
  end if;

  -- Hanya akun ber-role client yang boleh punya ulasan.
  select role::text into v_role
  from public.profiles
  where id = v_client_id;

  if v_role is distinct from 'client' then
    raise exception 'Akun % bukan role client (role: %).', v_email, coalesce(v_role, 'tidak ada');
  end if;

  if v_photo_file is not null then
    v_photos := array[v_client_id::text || '/' || v_photo_file];
  end if;

  insert into public.customer_reviews (client_id, rating, title, content, photo_urls, recommend)
  values (v_client_id, v_rating, v_title, v_content, v_photos, v_recommend);

  raise notice 'Ulasan dibuat untuk client_id %. Path foto: %', v_client_id, v_photos;
end $$;

-- SETUJUI LANGSUNG (opsional): hapus tanda komentar bila ulasan harus langsung tampil.
-- Ganti <ADMIN_USER_ID> dengan id akun Admin yang menyetujui.
--
-- update public.customer_reviews
-- set status = 'approved',
--     approved_by = '<ADMIN_USER_ID>',
--     approved_at = now(),
--     moderated_by = '<ADMIN_USER_ID>',
--     moderated_at = now()
-- where client_id = (select id from auth.users where lower(email) = lower('24013023@unikadelasalle.ac.id'))
--   and status = 'pending'
--   and deleted_at is null;
