-- Dokumen "bukti-tanda-jadi.jpeg" pada SPK demo menunjuk ke demo/<spk>/...,
-- padahal filenya tidak pernah diunggah ("Object not found").
-- Path baru <id marketing>/<id spk>/... mengikuti kebijakan storage, sehingga
-- Admin dan Marketing pemilik SPK sama-sama bisa membukanya.
--
-- Unggah dulu gambar contoh ke bucket spk-client-private-documents pada tiap
-- path tersebut. Baris yang filenya belum ada tidak diubah.

update public.spk_request_documents d
set file_path = r.marketing_id::text || '/' || r.id || '/bukti-tanda-jadi.jpeg'
from public.spk_requests r
where r.id = d.spk_request_id
  and d.file_path = 'demo/' || r.id || '/bukti-tanda-jadi.jpeg'
  and exists (
    select 1 from storage.objects o
    where o.bucket_id = 'spk-client-private-documents'
      and o.name = r.marketing_id::text || '/' || r.id || '/bukti-tanda-jadi.jpeg'
  )
returning d.spk_request_id, d.file_path;
