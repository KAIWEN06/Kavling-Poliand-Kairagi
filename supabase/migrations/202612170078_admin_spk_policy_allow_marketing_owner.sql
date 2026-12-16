-- Admin gagal membuat SPK untuk klien yang punya penanggung jawab pemasar:
-- "new row violates row-level security policy for table spk_requests".
--
-- Penyebab: aplikasi mengirim marketing_id = null, lalu trigger
-- trg_normalize_spk_marketing (migrasi 043) mengisinya dengan pemasar klien agar
-- komisi terbentuk. Policy INSERT admin masih mewajibkan marketing_id IS NULL,
-- jadi baris hasil trigger ditolak. Syarat itu dilepas; sisanya tetap ketat.

drop policy if exists "Admin can create SPK requests" on public.spk_requests;
create policy "Admin can create SPK requests"
  on public.spk_requests for insert to authenticated
  with check (
    exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
    and submission_source = 'Admin'
    and submitted_by = auth.uid()
    and status = 'Submitted'
  );

-- Admin juga harus bisa menarik SPK buatannya sendiri yang masih diajukan,
-- termasuk untuk klien berpemasar.
drop policy if exists "Admin can delete own submitted SPK requests" on public.spk_requests;
create policy "Admin can delete own submitted SPK requests"
  on public.spk_requests for delete to authenticated
  using (
    submitted_by = auth.uid()
    and submission_source = 'Admin'
    and status = 'Submitted'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );
