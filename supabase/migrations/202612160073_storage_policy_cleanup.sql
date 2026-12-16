-- Rapikan kebijakan storage sebelum rilis Play Store.
--
-- 1. Hapus kebijakan yang menunjuk satu file data demo. Setelah data demo
--    dihapus, kebijakan ini tidak berguna dan hanya menyisakan nama file
--    contoh di kebijakan produksi.
-- 2. Kebijakan tulis bucket progress memakai role public. Isinya sudah
--    mengecek admin lewat auth.uid(), jadi anon tetap tidak bisa menulis,
--    tetapi role-nya dipersempit ke authenticated agar sama dengan bucket lain.

drop policy if exists "Client read demo payment proof" on storage.objects;

alter policy "Admin Upload Progress Storage" on storage.objects to authenticated;
alter policy "Admin Update Progress Storage" on storage.objects to authenticated;
alter policy "Admin Delete Progress Storage" on storage.objects to authenticated;
