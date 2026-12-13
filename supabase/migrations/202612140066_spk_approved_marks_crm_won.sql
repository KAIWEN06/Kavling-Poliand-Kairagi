-- =====================================================================
-- Status CRM klien otomatis menjadi 'Berhasil' saat SPK-nya disetujui.
-- Berlaku untuk persetujuan baru dan pembeli lama yang transaksinya masih
-- aktif. Pembatalan sesudahnya tidak mengembalikan status; pemasar atau
-- Admin mengubahnya sendiri.
-- Aman dijalankan ulang.
-- =====================================================================
begin;

-- security definer: guard_customer_ownership melewatkan penulisan sistem.
create or replace function public.trg_spk_approved_marks_crm_won()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'Approved' and new.customer_id is not null then
    perform set_config('poliland.crm_note', 'Otomatis: SPK disetujui', true);
    update public.customers
       set crm_status = 'Berhasil'
     where id = new.customer_id and crm_status is distinct from 'Berhasil';
    -- Jangan sampai catatan ini menempel ke perubahan status lain.
    perform set_config('poliland.crm_note', '', true);
  end if;
  return new;
end;
$$;

revoke execute on function public.trg_spk_approved_marks_crm_won() from public, anon, authenticated;

drop trigger if exists trg_spk_approved_marks_crm_won on public.spk_requests;
create trigger trg_spk_approved_marks_crm_won
  after insert or update of status, customer_id on public.spk_requests
  for each row execute function public.trg_spk_approved_marks_crm_won();

-- Pembeli lama. Notifikasi dimatikan sementara supaya tim tidak menerima
-- satu pemberitahuan untuk setiap pembeli.
alter table public.customer_crm_status_history disable trigger trg_notify_crm_status;

select set_config('poliland.crm_note', 'Otomatis: SPK sudah disetujui', true);

update public.customers c
   set crm_status = 'Berhasil'
 where c.crm_status is distinct from 'Berhasil'
   and exists (
     select 1
     from public.spk_requests s
     join public.lot_transactions t on t.id = s.transaction_id
     where s.customer_id = c.id and s.status = 'Approved' and t.status <> 'Cancelled'
   );

select set_config('poliland.crm_note', '', true);

alter table public.customer_crm_status_history enable trigger trg_notify_crm_status;

commit;
