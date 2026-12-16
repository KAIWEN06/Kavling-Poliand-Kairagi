-- =====================================================================
-- KOSONGKAN SEMUA DATA KLIEN POLILAND (bukan migrasi, jalankan manual)
-- =====================================================================
-- PERINGATAN: menghapus data secara permanen. Buat backup database dulu.
-- Dipakai sebelum rilis: semua kavling kembali tersedia, lalu Admin memasukkan
-- data pembelian lama lewat fitur Data Lama.
--
-- Beda dengan reset_riwayat.sql: skrip ini juga menghapus baris klien
-- (customers), identitas (NIK), dan draf komisi, dan sudah memuat tabel data
-- lama (legacy_sales, legacy_commissions).
--
-- Dihapus : SEMUA klien dan identitasnya, SPK, transaksi, pembayaran, cicilan
--           berjalan, denda, refund, pembatalan, komisi, buku kas dan jurnal,
--           survei, notifikasi, log aktivitas, riwayat CRM, catatan,
--           follow-up, minat, favorit, kavling dilihat, ulasan, statistik.
-- Direset : status kavling (jadi Available). Nomor ID klien dan nomor SPK
--           mulai dari 1 lagi.
-- Tetap   : akun login dan profil (termasuk akun klien dan marketing),
--           nomor/blok/ukuran/luas/harga kavling, panorama, skema cicilan,
--           konten web, rekening bank, instruksi pembayaran, data wilayah,
--           token perangkat, preferensi notifikasi, nomor terverifikasi.
--
-- File di Storage TIDAK ikut terhapus. Kosongkan lewat Dashboard > Storage:
-- payment-proofs, spk-client-private-documents, spk-process-proofs,
-- review-photos (dan folder klien di client-avatars bila perlu).
--
-- CARA PAKAI
--   1. Backup database.
--   2. dry_run = true (bawaan): semua dijalankan lalu dibatalkan, hasilnya
--      tampil sebagai pesan error "DRY RUN" berisi jumlah baris.
--   3. Ubah dry_run ke false, jalankan sekali.
--
-- PENGAMAN
--   Data yang dipertahankan (kavling, skema cicilan, profil, rekening,
--   instruksi pembayaran) diberi sidik jari sebelum dan sesudah. Kalau
--   berbeda, semuanya dibatalkan. TRUNCATE tanpa CASCADE: kalau ada tabel
--   lain yang masih merujuk, perintah gagal dan tidak ada yang berubah.
-- =====================================================================

do $kosongkan$
declare
  dry_run constant boolean := true;   -- true = simulasi saja, false = menghapus sungguhan

  q_jaga constant text := $q$
    select jsonb_build_object(
      'kavling', (select md5(coalesce(string_agg(
         row(id, polygon_id, lot_number, block_id, dimension, area, cash_price,
             promo_price, description, panorama_url, panorama_boundary)::text,
         '|' order by id), '')) from public.lots),
      'cicilan_kavling', (select md5(coalesce(string_agg(t::text, '|' order by t.id), ''))
         from public.lot_installments t),
      'skema_cicilan', (select md5(coalesce(string_agg(t::text, '|' order by t.id), ''))
         from public.payment_plans t),
      'profil', (select md5(coalesce(string_agg(t::text, '|' order by t.id), ''))
         from public.profiles t),
      'rekening', (select md5(coalesce(string_agg(t::text, '|' order by t.id), ''))
         from public.bank_accounts t),
      'instruksi_bayar', (select md5(coalesce(string_agg(t::text, '|' order by t.id), ''))
         from public.payment_instructions t))
  $q$;
  sebelum jsonb;
  sesudah jsonb;
  n_klien bigint;
  n_kavling bigint;
begin
  execute q_jaga into sebelum;
  select count(*) into n_klien from public.customers;
  select count(*) into n_kavling from public.lots where status <> 'Available';

  -- 1. Kembalikan kavling ke keadaan belum terjual (tanpa memicu log atau push).
  alter table public.lots disable trigger user;
  update public.lots
     set status = 'Available', payment_type = 'Cash', customer_id = null,
         booking_date = null, sold_date = null, color = '#22c55e';
  alter table public.lots enable trigger user;

  -- 2. Hapus riwayat. Tanpa CASCADE, ID dimulai dari 1 lagi.
  truncate table
    public.spk_requests, public.spk_request_documents, public.spk_request_status_history,
    public.spk_review_activity, public.spk_process_steps, public.spk_corrections,
    public.spk_order_revisions, public.spk_booking_fee_reuse,
    public.spk_booking_fee_reuse_history, public.spk_commission_drafts,
    public.lot_transactions, public.installment_schedules, public.installment_penalties,
    public.payments, public.payment_allocations, public.payment_status_history,
    public.payment_proof_history, public.payment_correction_audits,
    public.purchase_cancellation_requests, public.purchase_refunds,
    public.booking_fee_refunds, public.default_reviews, public.default_notices,
    public.default_extensions, public.marketing_commissions,
    public.legacy_sales, public.legacy_commissions,
    public.financial_transactions, public.financial_journals,
    public.financial_journal_lines, public.bank_reconciliations,
    public.customer_crm_status_history, public.customer_ownership_history,
    public.customer_merge_log, public.customer_followups, public.customer_notes,
    public.customer_note_histories, public.customer_interests, public.customer_identities,
    public.survey_requests, public.client_favorite_lots, public.client_lot_views,
    public.lot_news, public.funnel_events, public.notifications, public.activity_logs,
    public.lot_activity_logs, public.phone_otp_challenges,
    public.customer_reviews, public.review_helpful_votes, public.review_reports,
    public.review_moderation_logs, public.review_prompt_states
  restart identity;

  -- 3. Hapus semua klien. Trigger pelindung dimatikan sementara.
  alter table public.customers disable trigger user;
  delete from public.customers;
  set constraints all immediate;   -- selesaikan pengecekan tertunda sebelum ALTER TABLE
  alter table public.customers enable trigger user;

  -- 4. Pastikan data yang dipertahankan tidak berubah.
  execute q_jaga into sesudah;
  if sebelum is distinct from sesudah then
    raise exception 'Data yang dipertahankan berubah (%). Dibatalkan.',
      (select string_agg(a.key, ', ') from jsonb_each(sebelum) a
        where a.value is distinct from (sesudah -> a.key));
  end if;

  if (select count(*) from public.customers) <> 0
     or (select count(*) from public.lots where status <> 'Available') <> 0 then
    raise exception 'Masih ada klien atau kavling terpakai. Dibatalkan.';
  end if;

  if dry_run then
    raise exception 'DRY RUN selesai, semua dibatalkan. Klien yang akan dihapus: %, kavling yang dikembalikan: %. Ubah dry_run ke false untuk menghapus.',
      n_klien, n_kavling;
  end if;

  -- 5. Nomor urut mulai dari awal. Sequence tidak ikut rollback, jadi hanya
  --    dijalankan pada penghapusan sungguhan.
  perform setval(pg_get_serial_sequence('public.customers', 'id'), 1, false);
  alter sequence public.spk_request_number_seq restart;
end
$kosongkan$;

-- Ringkasan hasil.
select
  (select count(*) from public.lots)                              as kavling,
  (select count(*) from public.lots where status = 'Available')   as kavling_tersedia,
  (select count(*) from public.customers)                         as klien,
  (select count(*) from public.spk_requests)                      as spk,
  (select count(*) from public.lot_transactions)                  as transaksi,
  (select count(*) from public.payments)                          as pembayaran,
  (select count(*) from public.profiles)                          as profil,
  (select count(*) from public.payment_plans)                     as skema_cicilan;
