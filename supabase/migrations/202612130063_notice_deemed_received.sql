-- Surat peringatan: diterima otomatis 7 hari setelah dikirim bila tidak dibuka, dan isi surat resmi.
begin;

create or replace function public._default_notice_body(
  p_level integer, p_name text, p_lot text, p_count integer, p_amount bigint, p_oldest date
) returns text language sql immutable set search_path = '' as $$
  select format(
    E'Kepada Yth.\nBapak/Ibu %s\nPembeli Kaveling %s, PoliLand Kairagi\n\nDengan hormat,\n\nMenurut catatan kami, %s angsuran kaveling Anda belum dibayar dengan jumlah Rp %s. Angsuran yang paling lama jatuh tempo pada %s.\n\n%s\n\nJika Anda sudah membayar, unggah bukti transfer di aplikasi PoliLand Kairagi, menu Pembayaran. Jika ada kendala, silakan hubungi kami agar bisa dibicarakan.\n\nHormat kami,\nBagian Keuangan PoliLand Kairagi',
    p_name, coalesce(p_lot, '-'), p_count,
    replace(to_char(p_amount, 'FM999,999,999,999'), ',', '.'),
    extract(day from p_oldest) || ' ' || (array['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[extract(month from p_oldest)::integer] || ' ' || extract(year from p_oldest),
    case p_level
      when 1 then 'Kami mohon tunggakan tersebut segera dilunasi.'
      when 2 then 'Ini pemberitahuan kedua. Kami mohon tunggakan tersebut dilunasi secepatnya.'
      else 'Ini peringatan terakhir. Mohon lunasi tunggakan dalam 14 hari sejak surat ini diterima. Surat dianggap diterima saat Anda membukanya di aplikasi, atau 7 hari setelah dikirim. Bila sampai batas itu belum lunas, pembelian dapat dibatalkan karena wanprestasi dan pengembalian dana mengikuti ketentuan SPK.'
    end)
$$;
revoke all on function public._default_notice_body(integer, text, text, integer, bigint, date) from public, anon, authenticated;

create or replace function public._arrears_state(p_transaction_id bigint)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Makassar')::date;
  v_anchor record;
  v_count integer;
  v_amount bigint;
  v_pending_proof boolean;
  v_extension date;
  v_notices jsonb;
  v_sp3_received date;
  v_sp3_sent date;
  v_levels integer;
  v_earliest date;
  v_hold text;
begin
  select s.id, s.installment_number, s.due_date into v_anchor
    from public.installment_schedules s join public.lot_transactions t on t.id = s.transaction_id
   where s.transaction_id = p_transaction_id and t.status = 'Booking'
     and s.status <> 'Paid' and s.due_date_official and s.due_date < v_today
   order by s.due_date, s.installment_number limit 1;
  if not found then return null; end if;

  select count(*), coalesce(sum(amount), 0) into v_count, v_amount
    from public.installment_schedules
   where transaction_id = p_transaction_id and status <> 'Paid' and due_date_official and due_date < v_today;

  v_pending_proof := exists (
    select 1 from public.payment_allocations pa
    join public.payments p on p.id = pa.payment_id
    join public.installment_schedules s on s.id = pa.installment_schedule_id
    where s.transaction_id = p_transaction_id and s.status <> 'Paid' and s.due_date < v_today
      and p.status in ('Pending', 'Needs Reupload'));

  select max(until_date) into v_extension from public.default_extensions
   where transaction_id = p_transaction_id and until_date >= v_today;

  -- Surat hanya berlaku untuk tunggakan sekarang bila dikirim pada atau setelah H+30/60/75 jadwal tertua.
  with valid as (
    select distinct on (n.level) n.id, n.level, n.sent_date, n.delivery_method, n.body,
           n.received_date as read_date,
           -- Surat aplikasi yang tidak dibuka dianggap diterima pada hari ke-7.
           coalesce(n.received_date, case when n.delivery_method = 'Aplikasi' and n.sent_date + 7 <= v_today
             then n.sent_date + 7 end) as received_date
      from public.default_notices n
     where n.transaction_id = p_transaction_id
       and n.sent_date >= v_anchor.due_date + (case n.level when 1 then 30 when 2 then 60 else 75 end)
     order by n.level, n.sent_date desc
  )
  select coalesce(jsonb_agg(to_jsonb(valid) order by level), '[]'::jsonb),
         count(*), max(received_date) filter (where level = 3),
         max(sent_date) filter (where level = 3)
    into v_notices, v_levels, v_sp3_received, v_sp3_sent from valid;

  if v_levels = 3 and v_sp3_received is not null then
    v_earliest := greatest(v_anchor.due_date + 90, v_sp3_received + 14);
  end if;

  v_hold := case
    when v_pending_proof then 'Bukti bayar tunggakan menunggu verifikasi.'
    when v_extension is not null then 'Perpanjangan berlaku sampai ' || to_char(v_extension, 'DD-MM-YYYY') || '.'
    when v_today - v_anchor.due_date < 90 then 'Tunggakan belum 90 hari.'
    when v_levels < 3 then 'Surat peringatan belum lengkap.'
    when v_sp3_received is null then 'Surat peringatan 3 belum dibuka. Dianggap diterima ' || to_char(v_sp3_sent + 7, 'DD-MM-YYYY') || '.'
    when v_today < v_earliest then 'Tenggang surat peringatan 3 sampai ' || to_char(v_earliest, 'DD-MM-YYYY') || '.'
  end;

  return jsonb_build_object(
    'transaction_id', p_transaction_id,
    'schedule_id', v_anchor.id,
    'installment_number', v_anchor.installment_number,
    'oldest_due_date', v_anchor.due_date,
    'days_overdue', v_today - v_anchor.due_date,
    'overdue_count', v_count,
    'overdue_amount', v_amount,
    'notices', v_notices,
    'extension_until', v_extension,
    'hold_reason', v_hold,
    'eligible', v_hold is null
  );
end;
$$;
create or replace function public.issue_due_default_notices()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Makassar')::date;
  t record;
  v_state jsonb;
  v_level integer;
  v_prev date;
  v_body text;
  v_count integer := 0;
begin
  for t in
    select tx.id, c.user_id, c.full_name, l.lot_number
      from public.lot_transactions tx
      join public.customers c on c.id = tx.customer_id
      left join public.lots l on l.id = tx.lot_id
     where tx.status = 'Booking' and c.user_id is not null
  loop
    perform pg_advisory_xact_lock(t.id);
    v_state := public._arrears_state(t.id);
    continue when v_state is null
      or v_state ->> 'extension_until' is not null
      or coalesce(v_state ->> 'hold_reason', '') like 'Bukti bayar%';

    v_level := jsonb_array_length(v_state -> 'notices') + 1;
    continue when v_level > 3
      or (v_state ->> 'days_overdue')::integer < (case v_level when 1 then 30 when 2 then 60 else 75 end);

    select (n ->> 'sent_date')::date into v_prev
      from jsonb_array_elements(v_state -> 'notices') n where (n ->> 'level')::integer = v_level - 1;
    continue when v_level > 1
      and (v_prev is null or v_today < v_prev + (case v_level when 2 then 30 else 15 end));

    v_body := public._default_notice_body(v_level, t.full_name, t.lot_number::text,
      (v_state ->> 'overdue_count')::integer, (v_state ->> 'overdue_amount')::bigint,
      (v_state ->> 'oldest_due_date')::date);

    insert into public.default_notices (
      transaction_id, installment_schedule_id, level, sent_date, delivery_method, body
    ) values (
      t.id, (v_state ->> 'schedule_id')::bigint, v_level, v_today, 'Aplikasi', v_body
    ) on conflict (installment_schedule_id, level) do nothing;
    continue when not found;

    perform public._notify(t.user_id, 'reminder', 'default_notice', 'high', 'Surat peringatan ' || v_level,
      'Buka halaman Pembayaran untuk membaca suratnya.',
      jsonb_build_object('transaction_id', t.id),
      'default-notice:' || (v_state ->> 'schedule_id') || ':' || v_level, null);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
create or replace function public.client_open_default_notice(p_notice_id bigint)
returns date language plpgsql security definer set search_path = '' as $$
declare v_date date;
begin
  -- Dibuka setelah hari ke-7 tidak memundurkan tanggal terima.
  update public.default_notices n
     set received_date = coalesce(n.received_date,
           greatest(n.sent_date, least((now() at time zone 'Asia/Makassar')::date, n.sent_date + 7)))
    from public.lot_transactions t join public.customers c on c.id = t.customer_id
   where n.id = p_notice_id and t.id = n.transaction_id and c.user_id = auth.uid()
  returning n.received_date into v_date;
  return v_date;
end;
$$;

-- Surat aplikasi yang sudah terbit tetapi belum dibuka memakai isi baru.
update public.default_notices n
   set body = public._default_notice_body(n.level, c.full_name, l.lot_number::text,
         (a.s ->> 'overdue_count')::integer, (a.s ->> 'overdue_amount')::bigint, (a.s ->> 'oldest_due_date')::date)
  from public.lot_transactions t
  join public.customers c on c.id = t.customer_id
  left join public.lots l on l.id = t.lot_id
  cross join lateral (select public._arrears_state(t.id) as s) a
 where t.id = n.transaction_id and a.s is not null
   and n.delivery_method = 'Aplikasi' and n.received_date is null;

commit;
