-- Surat peringatan terbit otomatis dari aplikasi dan bisa dibaca klien.
-- SP1/2/3 paling cepat H+30/60/75. Jeda minimal dari surat sebelumnya: 30 hari, lalu 15 hari,
-- supaya tunggakan lama tidak menerima ketiganya sekaligus.
-- "Diterima" = saat klien pertama kali membuka surat.
begin;

alter table public.default_notices add column if not exists body text;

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

    v_body := format(
      E'Kepada %s,\n\nCicilan kaveling %s menunggak %s angsuran sebesar Rp %s. Angsuran tertua jatuh tempo %s.\n\n%s',
      t.full_name, coalesce(t.lot_number::text, '-'), v_state ->> 'overdue_count',
      replace(to_char((v_state ->> 'overdue_amount')::bigint, 'FM999,999,999,999'), ',', '.'),
      to_char((v_state ->> 'oldest_due_date')::date, 'DD-MM-YYYY'),
      case when v_level < 3
        then 'Mohon segera melunasi tunggakan atau menghubungi Admin.'
        else 'Lunasi tunggakan dalam 14 hari sejak surat ini Anda buka. Bila tidak, pembelian dapat dibatalkan karena wanprestasi dan pengembalian dana mengikuti ketentuan SPK.'
      end);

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
revoke all on function public.issue_due_default_notices() from public, anon, authenticated;

create or replace function public.client_open_default_notice(p_notice_id bigint)
returns date language plpgsql security definer set search_path = '' as $$
declare v_date date;
begin
  update public.default_notices n
     set received_date = coalesce(n.received_date,
           greatest(n.sent_date, (now() at time zone 'Asia/Makassar')::date))
    from public.lot_transactions t join public.customers c on c.id = t.customer_id
   where n.id = p_notice_id and t.id = n.transaction_id and c.user_id = auth.uid()
  returning n.received_date into v_date;
  return v_date;
end;
$$;
revoke all on function public.client_open_default_notice(bigint) from public, anon;
grant execute on function public.client_open_default_notice(bigint) to authenticated;

-- 00.15 WITA setiap hari.
select cron.schedule('poliland-default-notices', '15 16 * * *',
  'select public.issue_due_default_notices()');

commit;
