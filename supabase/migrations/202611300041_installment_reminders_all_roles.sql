-- Pengingat jatuh tempo cicilan untuk semua role yang perlu memantau (UAT: Owner, Kepala Marketing, Admin).
--
-- Sebelumnya _generate_installment_reminders hanya memberi tahu:
--   * Client: H-7..H-2, H-1, hari-H, terlambat
--   * Marketing pemilik transaksi: H-1 dan terlambat
--   * Admin: hanya terlambat (+ tahap surat peringatan)
-- Kepala Marketing dan Owner tidak menerima apa pun, dan Admin tidak diberi tahu saat H-1 / hari-H.
--
-- Perubahan: tambahkan penerima di mode global (p_client is null, dipanggil run_notification_jobs):
--   * H-1      : + Admin, + Kepala Marketing
--   * hari-H   : + Marketing pemilik, + Admin, + Kepala Marketing
--   * terlambat: + Kepala Marketing, + Owner
-- Logika untuk Client, jadwal surat peringatan, dan dedupe tidak berubah.

create or replace function public._generate_installment_reminders(p_client uuid default null::uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_today date := (now() at time zone 'Asia/Makassar')::date;
  s record;
  a record;
  v_days integer;
  v_body text;
  v_data jsonb;
  v_owner uuid;
  v_who text;
begin
  for s in
    select sc.id, sc.installment_number, sc.due_date, sc.amount, l.lot_number,
           t.id as transaction_id, c.id as customer_id, c.user_id as client_uid, c.full_name
    from public.installment_schedules sc
    join public.lot_transactions t on t.id = sc.transaction_id
    join public.customers c on c.id = t.customer_id
    left join public.lots l on l.id = t.lot_id
    where t.status <> 'Cancelled'
      and not exists (select 1 from public.purchase_cancellation_requests pc
                       where pc.transaction_id = t.id and pc.status = 'Pending')
      and sc.status in ('Pending', 'Overdue')
      and sc.due_date_official
      and sc.due_date <= v_today + 7
      and (p_client is null or c.user_id = p_client)
  loop
    v_days := s.due_date - v_today;
    v_data := jsonb_build_object('schedule_id', s.id, 'transaction_id', s.transaction_id, 'customer_id', s.customer_id);
    v_body := 'Cicilan ke-' || s.installment_number || ' · Kavling ' || coalesce(s.lot_number, '-') || ' · ' || public._rupiah(s.amount);
    v_who := coalesce(s.full_name, 'Client');

    if v_days < 0 then
      -- Client: ulangi tiap 3 hari selama belum dibayar.
      perform public._notify(s.client_uid, 'reminder', 'installment_overdue', 'high', 'Cicilan terlambat',
        v_body || ' · terlambat ' || (-v_days) || ' hari', v_data,
        'installment-overdue:' || s.id || case when -v_days >= 3 then ':w' || ((-v_days) / 3) else '' end, null);
      if p_client is null then
        v_owner := public.marketing_owner_of_transaction(s.transaction_id);
        perform public._notify(v_owner, 'reminder', 'installment_overdue_client', 'normal', 'Cicilan client terlambat',
          v_who || ' · ' || v_body || ' · terlambat ' || (-v_days) || ' hari', v_data,
          'installment-overdue:' || s.id, null);
        for a in select id from public.profiles where role in ('admin', 'marketing_head', 'owner') loop
          perform public._notify(a.id, 'reminder', 'installment_overdue_client', 'normal', 'Cicilan client terlambat',
            v_who || ' · ' || v_body || ' · terlambat ' || (-v_days) || ' hari', v_data,
            'installment-overdue:' || s.id, null);
        end loop;
        -- Jadwal surat peringatan: Admin diingatkan sekali per tahap.
        if -v_days in (30, 60, 75, 90) then
          perform public._notify_role('admin', 'reminder', 'default_stage', 'high',
            case when -v_days = 90 then 'Tunggakan 90 hari' else 'Waktunya surat peringatan' end,
            v_who || ' · ' || v_body || ' · hari ke-' || (-v_days), v_data,
            'default-stage:' || s.id || ':' || (-v_days), null);
        end if;
      end if;
    elsif v_days = 0 then
      perform public._notify(s.client_uid, 'reminder', 'installment_due_today', 'high', 'Cicilan jatuh tempo hari ini',
        v_body, v_data, 'installment-today:' || s.id, null);
      if p_client is null then
        perform public._notify(public.marketing_owner_of_transaction(s.transaction_id), 'reminder',
          'installment_due_today_client', 'normal', 'Cicilan client jatuh tempo hari ini',
          v_who || ' · ' || v_body, v_data, 'installment-today:' || s.id, null);
        for a in select id from public.profiles where role in ('admin', 'marketing_head') loop
          perform public._notify(a.id, 'reminder', 'installment_due_today_client', 'normal', 'Cicilan client jatuh tempo hari ini',
            v_who || ' · ' || v_body, v_data, 'installment-today:' || s.id, null);
        end loop;
      end if;
    elsif v_days = 1 then
      perform public._notify(s.client_uid, 'reminder', 'installment_due_tomorrow', 'high', 'Cicilan jatuh tempo besok',
        v_body, v_data, 'installment-h1:' || s.id, null);
      if p_client is null then
        perform public._notify(public.marketing_owner_of_transaction(s.transaction_id), 'reminder',
          'installment_due_tomorrow_client', 'normal', 'Cicilan client jatuh tempo besok',
          v_who || ' · ' || v_body, v_data, 'installment-h1:' || s.id, null);
        for a in select id from public.profiles where role in ('admin', 'marketing_head') loop
          perform public._notify(a.id, 'reminder', 'installment_due_tomorrow_client', 'normal', 'Cicilan client jatuh tempo besok',
            v_who || ' · ' || v_body, v_data, 'installment-h1:' || s.id, null);
        end loop;
      end if;
    else
      perform public._notify(s.client_uid, 'reminder', 'installment_due_soon', 'high', 'Cicilan segera jatuh tempo',
        v_body || ' · jatuh tempo ' || to_char(s.due_date, 'DD-MM-YYYY'), v_data, 'installment-due:' || s.id, null);
    end if;
  end loop;
end;
$function$;
