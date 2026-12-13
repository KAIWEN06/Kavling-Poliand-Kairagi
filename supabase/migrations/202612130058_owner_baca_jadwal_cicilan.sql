-- Owner sudah boleh membaca payment_allocations, tetapi belum installment_schedules,
-- sehingga keterangan "Cicilan ke-N" kosong di halaman Penjualan Owner.
drop policy if exists "Owner read installment schedules" on public.installment_schedules;

create policy "Owner read installment schedules"
on public.installment_schedules
for select
to authenticated
using (
  exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'owner'
  )
);
