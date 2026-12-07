-- Admin boleh menghapus data pembeli yang belum punya riwayat apa pun.
-- Sebelumnya tabel customers tidak punya policy DELETE, jadi penghapusan selalu gagal.
-- Jalankan setelah 202612040048. Aman diulang.

begin;

-- Setiap pembeli baru otomatis mendapat satu baris status awal (trg_log_customer_crm_status).
-- Baris itu ikut terhapus bersama pembelinya. Perubahan status sesudahnya tetap
-- dianggap riwayat dan menahan penghapusan (lihat fungsi di bawah).
alter table public.customer_crm_status_history
  drop constraint if exists customer_crm_status_history_customer_id_fkey;
alter table public.customer_crm_status_history
  add constraint customer_crm_status_history_customer_id_fkey
  foreign key (customer_id) references public.customers(id) on delete cascade;

-- Satu sumber aturan, dipakai policy dan aplikasi (untuk menampilkan tombol Hapus).
create or replace function public.can_delete_customer(p_customer_id bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.current_app_role() = 'admin', false)
    -- Data yang sudah tertaut ke akun klien tidak boleh dihapus.
    and exists (select 1 from customers c where c.id = p_customer_id and c.user_id is null)
    and not exists (select 1 from customer_crm_status_history h
                     where h.customer_id = p_customer_id and h.old_status is not null)
    and not exists (select 1 from customer_interests where customer_id = p_customer_id)
    and not exists (select 1 from customer_notes where customer_id = p_customer_id)
    and not exists (select 1 from customer_note_histories where customer_id = p_customer_id)
    and not exists (select 1 from customer_followups where customer_id = p_customer_id)
    and not exists (select 1 from customer_ownership_history where customer_id = p_customer_id)
    and not exists (select 1 from lots where customer_id = p_customer_id)
    and not exists (select 1 from spk_requests where customer_id = p_customer_id)
    and not exists (select 1 from lot_transactions where customer_id = p_customer_id)
    and not exists (select 1 from payments where customer_id = p_customer_id)
    and not exists (select 1 from booking_fee_refunds where customer_id = p_customer_id)
    and not exists (select 1 from purchase_cancellation_requests where customer_id = p_customer_id)
    and not exists (select 1 from purchase_refunds where customer_id = p_customer_id);
$$;

revoke all on function public.can_delete_customer(bigint) from public, anon;
grant execute on function public.can_delete_customer(bigint) to authenticated;

drop policy if exists "Admin delete customers without history" on public.customers;
create policy "Admin delete customers without history" on public.customers
  for delete to authenticated
  using (public.can_delete_customer(id));

commit;
