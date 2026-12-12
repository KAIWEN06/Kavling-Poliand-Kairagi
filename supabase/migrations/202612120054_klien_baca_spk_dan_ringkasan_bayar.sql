-- Dua akses baca yang belum diberikan.
begin;

-- 1. View ringkasan pembayaran tidak punya grant, sehingga daftar SPK Marketing
--    dan Kepala Bagian gagal dimuat ("permission denied"). View memakai
--    security_invoker, jadi RLS tabel asal tetap berlaku.
grant select on public.v_transaction_payment_summary to authenticated;

-- 2. Klien hanya bisa membaca SPK yang ia ajukan sendiri. Untuk SPK dari
--    Marketing atau Data Lama, halaman Pembayaran menganggap SPK belum ada dan
--    menutup tombol bayar, padahal submit_client_payment mengizinkannya.
create or replace function public.is_my_customer(p_customer_id bigint)
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1 from public.customers c
     where c.id = p_customer_id and c.user_id = auth.uid()
  );
$$;

revoke all on function public.is_my_customer(bigint) from public, anon;
grant execute on function public.is_my_customer(bigint) to authenticated;

drop policy if exists "clients read spk of their own customer record" on public.spk_requests;
create policy "clients read spk of their own customer record"
  on public.spk_requests for select to authenticated
  using (public.is_my_customer(customer_id));

commit;
