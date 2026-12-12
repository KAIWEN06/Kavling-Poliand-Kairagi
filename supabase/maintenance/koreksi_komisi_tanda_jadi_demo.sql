-- =====================================================================
-- KOREKSI DATA DEMO (bukan migrasi, jalankan manual satu kali di SQL Editor)
-- =====================================================================
-- seed_demo.sql dulu menulis komisi tanda jadi Rp250.000. Yang benar
-- Rp500.000 (50% dari tanda jadi Rp1.000.000). Script ini membetulkan
-- 9 komisi demo beserta buku kas dan jurnalnya.
--
-- Buku kas normalnya tidak boleh diubah. Kuncinya dibuka hanya di dalam
-- transaksi ini lalu dipasang lagi. Kalau ada langkah yang gagal, semuanya
-- dibatalkan, termasuk pembukaan kunci.
--
-- Jangan dipakai untuk membetulkan transaksi asli; gunakan reversal.
-- =====================================================================
begin;

create temp table koreksi on commit drop as
select c.id as commission_id, f.id as ledger_id, j.id as journal_id
  from public.marketing_commissions c
  join public.financial_transactions f
    on f.source_table = 'marketing_commissions' and f.source_id = c.id
  join public.financial_journals j on j.financial_transaction_id = f.id
 where c.id in (80, 82, 84, 86, 88, 90, 92, 94, 96)
   and c.commission_type = 'Booking Fee'
   and c.base_amount = 1000000
   and c.commission_amount = 250000
   and c.notes like 'Data lama%'
   and f.amount = 250000;

do $$
declare
  v_count int;
begin
  select count(*) into v_count from koreksi;
  if v_count <> 9 then
    raise exception 'Diharapkan 9 komisi demo bernilai 250.000, ditemukan %. Tidak ada yang diubah.', v_count;
  end if;
end;
$$;

alter table public.marketing_commissions disable trigger trg_guard_marketing_commission_amount;
-- Supaya pemasar tidak menerima notifikasi dari koreksi data demo.
alter table public.marketing_commissions disable trigger trg_notify_commission;
alter table public.financial_transactions disable trigger financial_transactions_immutable;
alter table public.financial_journal_lines disable trigger financial_journal_lines_immutable;

update public.marketing_commissions
   set commission_amount = 500000
 where id in (select commission_id from koreksi);

update public.financial_transactions
   set amount = 500000
 where id in (select ledger_id from koreksi);

-- Debit dan kredit diubah dalam satu pernyataan agar jurnal tetap seimbang.
update public.financial_journal_lines
   set debit = case when debit > 0 then 500000 else 0 end,
       credit = case when credit > 0 then 500000 else 0 end
 where journal_id in (select journal_id from koreksi);

set constraints all immediate;

alter table public.marketing_commissions enable trigger trg_guard_marketing_commission_amount;
alter table public.marketing_commissions enable trigger trg_notify_commission;
alter table public.financial_transactions enable trigger financial_transactions_immutable;
alter table public.financial_journal_lines enable trigger financial_journal_lines_immutable;

commit;

-- Periksa hasilnya: harus 9 baris, semuanya 500000.
select c.id, c.commission_amount, f.amount as buku_kas
  from public.marketing_commissions c
  join public.financial_transactions f
    on f.source_table = 'marketing_commissions' and f.source_id = c.id
 where c.id in (80, 82, 84, 86, 88, 90, 92, 94, 96)
 order by c.id;
