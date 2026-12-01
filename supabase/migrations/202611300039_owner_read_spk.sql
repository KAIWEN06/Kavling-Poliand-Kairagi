-- =====================================================================
-- Owner boleh membaca SPK yang diajukan, agar tahu cara bayar dan
-- rencana pembelian setiap pembeli.
--
-- is_spk_admin() hanya mengenali Admin, sehingga selama ini Owner tidak
-- mendapat satu baris SPK pun. Fungsi itu sengaja tidak diubah karena
-- juga dipakai kebijakan lain.
--
-- Hanya SELECT. Tulis tetap ditolak trigger aaa_block_owner_writes.
-- Berkas KTP, KK, dan NPWP (spk_request_documents dan storage) tidak dibuka.
--
-- Aman dijalankan ulang.
-- =====================================================================
begin;

drop policy if exists "Owner read spk requests" on public.spk_requests;
create policy "Owner read spk requests" on public.spk_requests
  for select to authenticated
  using ((select public.is_owner()));

drop policy if exists "Owner read spk history" on public.spk_request_status_history;
create policy "Owner read spk history" on public.spk_request_status_history
  for select to authenticated
  using ((select public.is_owner()));

commit;
