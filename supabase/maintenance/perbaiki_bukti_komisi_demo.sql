-- Bukti komisi data demo menunjuk ke folder 1/, padahal kebijakan
-- "Read commission payout proof" hanya membuka folder commission/.
-- Sebelum menjalankan ini, unggah satu gambar contoh ke bucket payment-proofs
-- lewat Dashboard Supabase dengan path: commission/bukti-komisi.jpg

update public.marketing_commissions
set proof_path = 'commission/bukti-komisi.jpg'
where proof_path = '1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg'
  and exists (
    select 1 from storage.objects
    where bucket_id = 'payment-proofs' and name = 'commission/bukti-komisi.jpg'
  )
returning id;
