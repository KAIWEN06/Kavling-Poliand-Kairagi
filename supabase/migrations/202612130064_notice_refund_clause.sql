-- Isi surat peringatan menyebut penarikan kaveling setelah 90 hari dan pengembalian dana.
-- {persen} diisi dari cancellation_refund_percent transaksi saat surat disimpan.
begin;

create or replace function public._default_notice_body(
  p_level integer, p_name text, p_lot text, p_count integer, p_amount bigint, p_oldest date
) returns text language sql immutable set search_path = '' as $$
  select format(
    E'Kepada Yth.\nBapak/Ibu %s\nPembeli Kaveling %s, PoliLand Kairagi\n\nDengan hormat,\n\nMenurut catatan kami, %s angsuran kaveling Anda belum dibayar dengan jumlah Rp %s. Angsuran yang paling lama jatuh tempo pada %s.\n\n%s\n\nSesuai kesepakatan awal, bila tunggakan mencapai 90 hari, kaveling akan ditarik kembali dan dana yang dikembalikan hanya {persen}%% dari uang muka dan cicilan yang sudah dibayar. Tanda jadi tidak ikut dihitung. Penarikan dilakukan setelah surat peringatan ketiga dan masa tenggang 14 harinya berakhir.\n\nJika Anda sudah membayar, unggah bukti transfer di aplikasi PoliLand Kairagi, menu Pembayaran. Jika ada kendala, silakan hubungi kami agar bisa dibicarakan.\n\nHormat kami,\nBagian Keuangan PoliLand Kairagi',
    p_name, coalesce(p_lot, '-'), p_count,
    replace(to_char(p_amount, 'FM999,999,999,999'), ',', '.'),
    extract(day from p_oldest) || ' ' || (array['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'])[extract(month from p_oldest)::integer] || ' ' || extract(year from p_oldest),
    case p_level
      when 1 then 'Kami mohon tunggakan tersebut segera dilunasi.'
      when 2 then 'Ini pemberitahuan kedua. Kami mohon tunggakan tersebut dilunasi secepatnya.'
      else 'Ini peringatan terakhir. Mohon lunasi tunggakan dalam 14 hari sejak surat ini diterima. Surat dianggap diterima saat Anda membukanya di aplikasi, atau 7 hari setelah dikirim.'
    end)
$$;

create or replace function public._fill_default_notice_percent()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.body := replace(new.body, '{persen}',
    (select cancellation_refund_percent::text from public.lot_transactions where id = new.transaction_id));
  return new;
end;
$$;
revoke all on function public._fill_default_notice_percent() from public, anon, authenticated;
drop trigger if exists default_notices_fill_percent on public.default_notices;
create trigger default_notices_fill_percent before insert or update of body on public.default_notices
  for each row when (new.body is not null) execute function public._fill_default_notice_percent();

-- Surat aplikasi yang belum dibuka memakai isi baru.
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
