-- =====================================================================
-- Notifikasi ke pemasar saat jadwal cicilan ditetapkan atau diubah
--
-- Penerima: pemasar penanggung jawab transaksi (marketing_owner_of_transaction).
--   * Jadwal dibuat (SPK disetujui / revisi pesanan)  -> "Jadwal cicilan dibuat"
--   * Tanggal menjadi resmi (PPJB selesai)            -> "Tanggal cicilan sudah resmi"
--   * Tanggal atau nominal cicilan diubah             -> "Jadwal cicilan diubah"
-- Perubahan status (lunas/terlambat) tidak memicu notifikasi.
--
-- Trigger per statement: satu notifikasi per transaksi, bukan per cicilan.
-- Admin menyimpan tanggal satu per satu, jadi perubahan dalam menit yang sama
-- digabung lewat dedupe_key.
--
-- Jalankan setelah 202612040045. Aman dijalankan ulang.
-- =====================================================================

create or replace function public._notify_marketing_schedule(p_transaction_id bigint, p_event text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  t record;
  v_title text;
  v_body text;
begin
  select c.id as customer_id, c.full_name, l.lot_number into t
    from public.lot_transactions tx
    join public.customers c on c.id = tx.customer_id
    left join public.lots l on l.id = tx.lot_id
   where tx.id = p_transaction_id and tx.status <> 'Cancelled';
  if not found then return; end if;

  v_title := case p_event
    when 'created' then 'Jadwal cicilan dibuat'
    when 'official' then 'Tanggal cicilan sudah resmi'
    else 'Jadwal cicilan diubah'
  end;
  v_body := coalesce(t.full_name, 'Klien') || ' · Kavling ' || coalesce(t.lot_number, '-')
    || case when public._installment_dates_official(p_transaction_id) then ''
            else ' · tanggal mengikuti PPJB' end;

  perform public._notify(
    public.marketing_owner_of_transaction(p_transaction_id),
    'client', 'installment_schedule_' || p_event, 'normal', v_title, v_body,
    jsonb_build_object('transaction_id', p_transaction_id, 'customer_id', t.customer_id),
    'installment-schedule:' || p_event || ':' || p_transaction_id || ':'
      || to_char(now(), 'YYYYMMDDHH24MI'),
    auth.uid());
end;
$$;
revoke all on function public._notify_marketing_schedule(bigint, text) from public, anon, authenticated;

create or replace function public.trg_notify_schedule_created()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_tx bigint;
begin
  for v_tx in select distinct transaction_id from new_rows loop
    perform public._notify_marketing_schedule(v_tx, 'created');
  end loop;
  return null;
end;
$$;
revoke all on function public.trg_notify_schedule_created() from public, anon, authenticated;

create or replace function public.trg_notify_schedule_updated()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in
    select n.transaction_id,
           bool_or(n.due_date_official and not o.due_date_official) as became_official
      from new_rows n
      join old_rows o on o.id = n.id
     where (n.due_date, n.amount, n.due_date_official)
           is distinct from (o.due_date, o.amount, o.due_date_official)
       -- Saat PPJB selesai, tanggal digeser dulu baru ditandai resmi. Langkah
       -- pertama dilewati supaya pemasar hanya menerima satu notifikasi.
       and not (not n.due_date_official and public._installment_dates_official(n.transaction_id))
     group by n.transaction_id
  loop
    perform public._notify_marketing_schedule(
      r.transaction_id, case when r.became_official then 'official' else 'changed' end);
  end loop;
  return null;
end;
$$;
revoke all on function public.trg_notify_schedule_updated() from public, anon, authenticated;

drop trigger if exists trg_notify_schedule_created on public.installment_schedules;
create trigger trg_notify_schedule_created
  after insert on public.installment_schedules
  referencing new table as new_rows
  for each statement execute function public.trg_notify_schedule_created();

drop trigger if exists trg_notify_schedule_updated on public.installment_schedules;
create trigger trg_notify_schedule_updated
  after update on public.installment_schedules
  referencing old table as old_rows new table as new_rows
  for each statement execute function public.trg_notify_schedule_updated();
