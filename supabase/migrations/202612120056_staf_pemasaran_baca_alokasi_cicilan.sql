-- Kepala Bagian Marketing dan Marketing sudah boleh membaca pembayaran dan
-- jadwal cicilan, tetapi tidak alokasinya. Tanpa alokasi, halaman mereka hanya
-- menampilkan "Cicilan" tanpa "ke-berapa dari berapa".
-- Hanya menambah izin baca, dengan cakupan yang sama seperti policy payments.

drop policy if exists "Marketing head read all" on public.payment_allocations;
create policy "Marketing head read all"
  on public.payment_allocations for select to authenticated
  using (public.is_marketing_head());

drop policy if exists "Marketing scope read payment allocations" on public.payment_allocations;
create policy "Marketing scope read payment allocations"
  on public.payment_allocations for select to authenticated
  using (public.marketing_scope_allows(public.marketing_owner_of_payment(payment_id)));
