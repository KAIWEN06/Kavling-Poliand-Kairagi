-- Mengosongkan riwayat pembelian SATU klien (24013023@unikadelasalle.ac.id)
-- supaya bisa memesan lagi dari awal. PERMANEN. Bukan migrasi.
-- Akun, profil, dan data diri tetap. Klien lain tidak disentuh.
-- Satu blok DO: kalau ada yang gagal, tidak ada data yang berubah.

do $kosongkan$
declare
  v_cust bigint;
  v_user uuid;
  v_tx bigint[];
  v_spk bigint[];
  v_pay bigint[];
  v_fin bigint[];
  t text;
  v_tabel constant text[] := array[
    'lots','customers','lot_transactions','spk_requests','payments','installment_schedules',
    'installment_penalties','payment_allocations','payment_status_history','payment_proof_history',
    'payment_correction_audits','spk_request_documents','spk_request_status_history',
    'spk_review_activity','spk_process_steps','spk_corrections','spk_order_revisions',
    'spk_booking_fee_reuse','spk_booking_fee_reuse_history','spk_commission_drafts',
    'marketing_commissions','booking_fee_refunds','purchase_refunds',
    'purchase_cancellation_requests','default_reviews','default_notices','default_extensions',
    'legacy_sales','legacy_commissions','financial_transactions','financial_journals',
    'financial_journal_lines','bank_reconciliations'];
begin
  select id, user_id into strict v_cust, v_user
  from public.customers where lower(email) = '24013023@unikadelasalle.ac.id';

  v_tx := array(select id from public.lot_transactions where customer_id = v_cust);
  v_spk := array(select id from public.spk_requests where customer_id = v_cust);
  v_pay := array(select id from public.payments where customer_id = v_cust);
  v_fin := array(
    select id from public.financial_transactions
    where (source_table = 'payments' and source_id::text = any(v_pay::text[]))
       or (source_table = 'marketing_commissions' and source_id::text in
            (select id::text from public.marketing_commissions where transaction_id = any(v_tx))));
  v_fin := v_fin || array(
    select id from public.financial_transactions where reversal_of = any(v_fin));

  -- Pengunci buku kas dan notifikasi dimatikan sementara. Foreign key tetap aktif.
  foreach t in array v_tabel loop
    execute format('alter table public.%I disable trigger user', t);
  end loop;

  delete from public.bank_reconciliations where financial_transaction_id = any(v_fin);
  delete from public.financial_journal_lines where journal_id in
    (select id from public.financial_journals where financial_transaction_id = any(v_fin));
  delete from public.financial_journals where financial_transaction_id = any(v_fin);
  delete from public.financial_transactions where id = any(v_fin) and reversal_of is not null;
  delete from public.financial_transactions where id = any(v_fin);

  delete from public.marketing_commissions where transaction_id = any(v_tx);
  delete from public.default_reviews where transaction_id = any(v_tx);
  delete from public.default_notices where transaction_id = any(v_tx);
  delete from public.default_extensions where transaction_id = any(v_tx);
  delete from public.purchase_refunds where customer_id = v_cust;
  delete from public.purchase_cancellation_requests where customer_id = v_cust;
  delete from public.booking_fee_refunds where customer_id = v_cust;
  delete from public.spk_corrections
    where original_spk_request_id = any(v_spk) or revised_spk_request_id = any(v_spk);
  delete from public.spk_order_revisions where transaction_id = any(v_tx);
  delete from public.spk_booking_fee_reuse_history where payment_id = any(v_pay);
  delete from public.spk_booking_fee_reuse where payment_id = any(v_pay);
  delete from public.spk_review_activity where spk_request_id = any(v_spk);
  delete from public.payment_correction_audits where payment_id = any(v_pay);
  delete from public.payment_allocations where payment_id = any(v_pay);
  delete from public.installment_penalties where installment_schedule_id in
    (select id from public.installment_schedules where transaction_id = any(v_tx));
  delete from public.payments where id = any(v_pay);
  delete from public.spk_requests where id = any(v_spk);
  delete from public.installment_schedules where transaction_id = any(v_tx);
  delete from public.legacy_sales where transaction_id = any(v_tx);
  delete from public.legacy_commissions where transaction_id = any(v_tx);
  delete from public.lot_transactions where id = any(v_tx);

  update public.lots
  set status = 'Available', payment_type = 'Cash', customer_id = null,
      booking_date = null, sold_date = null, color = '#22c55e'
  where customer_id = v_cust;

  update public.customers
  set crm_status = 'Baru', crm_status_updated_at = null,
      crm_status_updated_by = null, last_contacted_at = null
  where id = v_cust;

  delete from public.notifications where recipient_id = v_user;

  -- Jalankan pemeriksaan yang ditunda sekarang; ALTER TABLE menolak
  -- kalau masih ada yang menunggu.
  set constraints all immediate;

  foreach t in array v_tabel loop
    execute format('alter table public.%I enable trigger user', t);
  end loop;
end
$kosongkan$;

-- Harus 0 semua.
select
  (select count(*) from public.spk_requests s where s.customer_id = c.id) as spk,
  (select count(*) from public.lot_transactions x where x.customer_id = c.id) as transaksi,
  (select count(*) from public.payments p where p.customer_id = c.id) as pembayaran,
  (select count(*) from public.lots l where l.customer_id = c.id) as kavling
from public.customers c
where lower(c.email) = '24013023@unikadelasalle.ac.id';
