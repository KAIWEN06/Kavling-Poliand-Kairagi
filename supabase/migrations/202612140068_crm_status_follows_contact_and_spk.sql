-- =====================================================================
-- Status CRM klien mengikuti kejadian nyata:
--   dicatat tindak lanjut      -> 'Sudah Dihubungi' (dari Baru / Belum Dihubungi)
--   SPK diajukan / ditinjau    -> 'Pengajuan'
--   SPK ditolak / dibatalkan   -> 'Follow-up' (bila tidak ada SPK lain yang berjalan)
-- SPK disetujui -> 'Berhasil' sudah diatur migrasi 066.
-- Data lama ikut dirapikan. Aman dijalankan ulang.
-- =====================================================================
begin;

create or replace function public.trg_followup_marks_crm_contacted()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform set_config('poliland.crm_note', 'Otomatis: tindak lanjut dicatat', true);
  update public.customers
     set crm_status = 'Sudah Dihubungi'
   where id = new.customer_id and crm_status in ('Baru', 'Belum Dihubungi');
  perform set_config('poliland.crm_note', '', true);
  return new;
end;
$$;

create or replace function public.trg_spk_pending_marks_crm_submission()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.customer_id is null then
    return new;
  end if;
  if new.status in ('Submitted', 'Under Review') then
    perform set_config('poliland.crm_note', 'Otomatis: SPK diajukan', true);
    update public.customers
       set crm_status = 'Pengajuan'
     where id = new.customer_id and crm_status not in ('Pengajuan', 'Berhasil');
  elsif new.status in ('Rejected', 'Cancelled') then
    perform set_config('poliland.crm_note', 'Otomatis: SPK tidak dilanjutkan', true);
    update public.customers
       set crm_status = 'Follow-up'
     where id = new.customer_id and crm_status = 'Pengajuan'
       and not exists (
         select 1 from public.spk_requests s
         where s.customer_id = new.customer_id and s.id <> new.id
           and s.status in ('Submitted', 'Under Review', 'Approved')
       );
  end if;
  perform set_config('poliland.crm_note', '', true);
  return new;
end;
$$;

revoke execute on function public.trg_followup_marks_crm_contacted() from public, anon, authenticated;
revoke execute on function public.trg_spk_pending_marks_crm_submission() from public, anon, authenticated;

drop trigger if exists trg_followup_marks_crm_contacted on public.customer_followups;
create trigger trg_followup_marks_crm_contacted
  after insert on public.customer_followups
  for each row execute function public.trg_followup_marks_crm_contacted();

drop trigger if exists trg_spk_pending_marks_crm_submission on public.spk_requests;
create trigger trg_spk_pending_marks_crm_submission
  after insert or update of status, customer_id on public.spk_requests
  for each row execute function public.trg_spk_pending_marks_crm_submission();

-- Data lama. Notifikasi dimatikan sementara agar tim tidak dibanjiri.
alter table public.customer_crm_status_history disable trigger trg_notify_crm_status;

select set_config('poliland.crm_note', 'Otomatis: penyesuaian data lama', true);

update public.customers c
   set crm_status = 'Pengajuan'
 where c.crm_status not in ('Pengajuan', 'Berhasil')
   and exists (select 1 from public.spk_requests s
               where s.customer_id = c.id and s.status in ('Submitted', 'Under Review'));

update public.customers c
   set crm_status = 'Sudah Dihubungi'
 where c.crm_status in ('Baru', 'Belum Dihubungi')
   and (c.last_contacted_at is not null
        or exists (select 1 from public.customer_followups f where f.customer_id = c.id));

select set_config('poliland.crm_note', '', true);

alter table public.customer_crm_status_history enable trigger trg_notify_crm_status;

commit;
