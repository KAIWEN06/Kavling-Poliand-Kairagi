-- Data demo memakai satu gambar contoh untuk semua bukti pembayaran, di folder
-- 1/. Kebijakan "Client read proof of own payment" hanya membuka folder yang
-- sesuai nomor transaksi, jadi klien demo selain transaksi 1 ditolak.
--
-- Klien boleh membaca gambar contoh itu HANYA bila salah satu pembayarannya
-- sendiri menunjuk ke sana. Tidak ada data pembayaran yang diubah.
-- Hapus kebijakan ini saat data demo dibersihkan.

drop policy if exists "Client read demo payment proof" on storage.objects;

create policy "Client read demo payment proof"
on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and name = '1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg'
  and exists (
    select 1
    from public.payments p
    join public.customers c on c.id = p.customer_id
    where c.user_id = (select auth.uid())
      and p.proof_path = objects.name
  )
);
