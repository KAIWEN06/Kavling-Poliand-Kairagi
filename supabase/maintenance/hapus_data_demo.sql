-- =====================================================================
-- HAPUS DATA DEMO POLILAND (bukan migrasi, jalankan manual)
-- =====================================================================
-- Menghapus HANYA data buatan seed_demo.sql. Klien asli, SPK asli, dan
-- pembayaran asli tidak disentuh. Beda dengan reset_riwayat.sql yang
-- menghapus semua riwayat.
--
-- Yang dianggap data demo:
--   - klien ber-email @demo.example (id 135 sampai 155), beserta SPK,
--     transaksi, pembayaran, cicilan, denda, refund, komisi, catatan CRM,
--     minat, dan jurnal buku kas yang menempel padanya;
--   - notifikasi yang dibuat saat seed (created_at = 2026-12-12 06:11:54.910647)
--     atau yang datanya menunjuk klien, SPK, atau transaksi demo;
--   - ulasan, survei, favorit, dan kavling-dilihat yang dibuat saat seed,
--     termasuk milik akun login klien2 (0368f7d8-...);
--   - log aktivitas kavling yang dibuat saat seed.
-- Kavling yang dipakai demo dikembalikan ke Available.
--
-- CARA PAKAI
--   1. Backup database dulu.
--   2. Jalankan apa adanya. dry_run = true: semua dihapus lalu dibatalkan,
--      dan hasilnya tampil sebagai pesan error "DRY RUN" berisi jumlah baris.
--      Cek angkanya masuk akal (sekitar 21 klien, 17 SPK demo, 13 transaksi).
--   3. Ubah dry_run menjadi false, jalankan lagi.
--
-- PENGAMAN
--   Sidik jari data asli (klien, SPK, transaksi, pembayaran, cicilan, komisi,
--   buku kas, kavling) dihitung sebelum dan sesudah. Kalau berbeda, seluruh
--   penghapusan dibatalkan. Foreign key tetap aktif, jadi kalau ada tabel
--   yang terlewat, perintah gagal dan tidak ada yang berubah.
--
-- TIDAK TERMASUK
--   - File di Storage. Hapus lewat Dashboard > Storage (lihat catatan di
--     akhir file).
--   - Akun login klien2@demo.example (auth.users dan profiles). Hapus lewat
--     Dashboard > Authentication kalau tidak dipakai lagi.
-- =====================================================================

do $hapus$
declare
  dry_run constant boolean := false;  -- true = simulasi saja, false = menghapus sungguhan
  seed_ts constant timestamptz := '2026-12-12 06:11:54.910647+00';
  akun_demo constant uuid := '0368f7d8-e312-49b4-a00d-7a6dc06981c8';

  v_cust bigint[];
  v_spk  bigint[];
  v_tx   bigint[];
  v_pay  bigint[];
  v_sch  bigint[];
  v_comm bigint[];
  v_ft   bigint[];
  v_fj   bigint[];
  v_lots bigint[];

  -- Sidik jari data asli, yaitu semua baris di luar himpunan demo.
  q_jaga constant text := $q$
    select jsonb_build_object(
      'klien',  (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.customers t where t.id <> all ($1)),
      'spk',    (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.spk_requests t where t.id <> all ($2)),
      'transaksi', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.lot_transactions t where t.id <> all ($3)),
      'pembayaran', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.payments t where t.id <> all ($4)),
      'cicilan', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.installment_schedules t where t.id <> all ($5)),
      'komisi', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.marketing_commissions t where t.id <> all ($6)),
      'buku_kas', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.financial_transactions t where t.id <> all ($7)),
      'kavling', (select md5(coalesce(string_agg(t::text, '|' order by t.id), '')) from public.lots t where t.id <> all ($8)))
  $q$;
  sebelum jsonb;
  sesudah jsonb;

  n bigint;
  hasil jsonb := '{}'::jsonb;
  tabel text;
begin
  -- ---------- 1. Kumpulkan himpunan data demo ----------
  select coalesce(array_agg(id), '{}') into v_cust
    from public.customers where email like '%@demo.example';
  if cardinality(v_cust) = 0 then
    raise exception 'Tidak ada klien @demo.example. Tidak ada yang dihapus.';
  end if;

  select coalesce(array_agg(id), '{}') into v_spk
    from public.spk_requests where customer_id = any (v_cust);

  select coalesce(array_agg(distinct id), '{}') into v_tx from (
    select id from public.lot_transactions where customer_id = any (v_cust)
    union
    select transaction_id from public.spk_requests
     where id = any (v_spk) and transaction_id is not null
  ) q;

  select coalesce(array_agg(id), '{}') into v_pay
    from public.payments
   where customer_id = any (v_cust)
      or spk_request_id = any (v_spk)
      or transaction_id = any (v_tx);

  select coalesce(array_agg(id), '{}') into v_sch
    from public.installment_schedules where transaction_id = any (v_tx);

  select coalesce(array_agg(id), '{}') into v_comm
    from public.marketing_commissions where transaction_id = any (v_tx);

  -- Buku kas: transaksi dari pembayaran dan komisi demo, ditambah pembaliknya.
  select coalesce(array_agg(id), '{}') into v_ft
    from public.financial_transactions
   where (source_table = 'payments' and source_id::text in (select x::text from unnest(v_pay) x))
      or (source_table = 'marketing_commissions' and source_id::text in (select x::text from unnest(v_comm) x));
  select coalesce(array_agg(distinct id), '{}') into v_ft from (
    select unnest(v_ft) as id
    union
    select id from public.financial_transactions where reversal_of = any (v_ft)
  ) q;

  select coalesce(array_agg(id), '{}') into v_fj
    from public.financial_journals where financial_transaction_id = any (v_ft);

  -- Kavling yang dipakai demo dan tidak dipakai SPK atau transaksi asli.
  select coalesce(array_agg(distinct l.id), '{}') into v_lots
    from public.lots l
   where (l.customer_id = any (v_cust)
          or l.id in (select lot_id from public.spk_requests where id = any (v_spk))
          or l.id in (select lot_id from public.lot_transactions where id = any (v_tx)))
     and not exists (select 1 from public.spk_requests s
                      where s.lot_id = l.id and s.id <> all (v_spk))
     and not exists (select 1 from public.lot_transactions t
                      where t.lot_id = l.id and t.id <> all (v_tx));

  execute q_jaga into sebelum using v_cust, v_spk, v_tx, v_pay, v_sch, v_comm, v_ft, v_lots;

  -- ---------- 2. Matikan trigger pengunci pada tabel yang disentuh ----------
  -- Rollback otomatis mengembalikan trigger kalau ada yang gagal.
  foreach tabel in array array[
    'customers','customer_crm_status_history','customer_followups','customer_identities',
    'customer_interests','customer_notes','customer_note_histories','customer_ownership_history',
    'customer_merge_log','customer_reviews','review_helpful_votes','review_reports',
    'review_moderation_logs','survey_requests','lots','lot_transactions','installment_schedules',
    'installment_penalties','payments','payment_allocations','payment_status_history',
    'payment_proof_history','payment_correction_audits','booking_fee_refunds','purchase_refunds',
    'purchase_cancellation_requests','default_extensions','default_notices','default_reviews',
    'marketing_commissions','financial_transactions','financial_journals','financial_journal_lines',
    'bank_reconciliations','spk_requests','spk_request_documents','spk_request_status_history',
    'spk_review_activity','spk_process_steps','spk_corrections','spk_order_revisions',
    'spk_booking_fee_reuse','spk_booking_fee_reuse_history']
  loop
    execute format('alter table public.%I disable trigger user', tabel);
  end loop;

  -- ---------- 3. Buku kas ----------
  delete from public.bank_reconciliations where financial_transaction_id = any (v_ft);
  delete from public.financial_journal_lines where journal_id = any (v_fj);
  delete from public.financial_journals where id = any (v_fj);
  -- Pembalik dulu, baru aslinya (reversal_of bersifat RESTRICT).
  delete from public.financial_transactions where id = any (v_ft) and reversal_of is not null;
  delete from public.financial_transactions where id = any (v_ft);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('buku_kas', n);

  -- ---------- 4. Pembayaran dan turunannya ----------
  delete from public.booking_fee_refunds
   where customer_id = any (v_cust) or payment_id = any (v_pay) or spk_request_id = any (v_spk);
  delete from public.spk_booking_fee_reuse_history
   where payment_id = any (v_pay) or from_spk_request_id = any (v_spk) or to_spk_request_id = any (v_spk);
  delete from public.spk_booking_fee_reuse
   where payment_id = any (v_pay) or current_spk_request_id = any (v_spk) or source_spk_request_id = any (v_spk);
  delete from public.spk_corrections
   where original_spk_request_id = any (v_spk) or revised_spk_request_id = any (v_spk)
      or booking_payment_id = any (v_pay);
  delete from public.spk_order_revisions
   where transaction_id = any (v_tx) or original_spk_request_id = any (v_spk)
      or revised_spk_request_id = any (v_spk);

  delete from public.payment_allocations
   where payment_id = any (v_pay) or installment_schedule_id = any (v_sch);
  delete from public.payment_status_history where payment_id = any (v_pay);
  delete from public.payment_proof_history where payment_id = any (v_pay);
  delete from public.payment_correction_audits where payment_id = any (v_pay);

  -- ---------- 5. Wanprestasi, pembatalan, denda ----------
  delete from public.default_notices where transaction_id = any (v_tx) or installment_schedule_id = any (v_sch);
  delete from public.default_reviews where transaction_id = any (v_tx) or installment_schedule_id = any (v_sch);
  delete from public.default_extensions where transaction_id = any (v_tx);
  delete from public.installment_penalties where installment_schedule_id = any (v_sch);
  delete from public.purchase_refunds where customer_id = any (v_cust) or transaction_id = any (v_tx);
  delete from public.purchase_cancellation_requests where customer_id = any (v_cust) or transaction_id = any (v_tx);

  delete from public.payments where id = any (v_pay);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('pembayaran', n);

  -- ---------- 6. Komisi, cicilan, SPK, transaksi ----------
  delete from public.marketing_commissions where id = any (v_comm);
  delete from public.legacy_commissions where transaction_id = any (v_tx);
  delete from public.legacy_sales where transaction_id = any (v_tx);
  delete from public.installment_schedules where id = any (v_sch);

  delete from public.spk_review_activity where spk_request_id = any (v_spk);
  delete from public.spk_commission_drafts where spk_request_id = any (v_spk);
  delete from public.spk_process_steps where spk_request_id = any (v_spk);
  delete from public.spk_request_documents where spk_request_id = any (v_spk);
  delete from public.spk_request_status_history where spk_request_id = any (v_spk);
  delete from public.spk_requests where id = any (v_spk);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('spk', n);

  delete from public.lot_transactions where id = any (v_tx);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('transaksi', n);

  -- Jalankan dulu semua pengecekan foreign key yang tertunda. Tanpa ini,
  -- ALTER TABLE ditolak ("pending trigger events").
  set constraints all immediate;

  -- ---------- 7. Kavling kembali tersedia ----------
  alter table public.lots disable trigger user;
  update public.lots
     set status = 'Available', payment_type = 'Cash', customer_id = null,
         booking_date = null, sold_date = null, color = '#22c55e'
   where id = any (v_lots);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('kavling_dikembalikan', n);

  -- ---------- 8. Aktivitas buatan seed pada akun login ----------
  delete from public.customer_reviews
   where created_at = seed_ts or client_id = akun_demo;
  delete from public.survey_requests
   where created_at = seed_ts or client_id = akun_demo;
  delete from public.client_favorite_lots
   where created_at = seed_ts or user_id = akun_demo;
  delete from public.client_lot_views
   where last_viewed_at = seed_ts or user_id = akun_demo;
  delete from public.review_prompt_states where user_id = akun_demo;
  delete from public.lot_activity_logs where created_at = seed_ts;

  delete from public.notifications
   where created_at = seed_ts
      or data->>'customer_id' in (select x::text from unnest(v_cust) x)
      or data->>'spk_id' in (select x::text from unnest(v_spk) x)
      or data->>'transaction_id' in (select x::text from unnest(v_tx) x);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('notifikasi', n);

  -- ---------- 9. Klien demo dan catatan CRM-nya ----------
  delete from public.customer_note_histories where customer_id = any (v_cust);
  delete from public.customer_notes where customer_id = any (v_cust);
  delete from public.customer_followups where customer_id = any (v_cust);
  delete from public.customer_interests where customer_id = any (v_cust);
  delete from public.customer_crm_status_history where customer_id = any (v_cust);
  delete from public.customer_ownership_history where customer_id = any (v_cust);
  delete from public.customer_merge_log
   where kept_customer_id = any (v_cust) or dropped_customer_id = any (v_cust);
  delete from public.customer_identities where customer_id = any (v_cust);
  delete from public.customers where id = any (v_cust);
  get diagnostics n = row_count;
  hasil := hasil || jsonb_build_object('klien', n);

  -- ---------- 10. Nyalakan lagi trigger ----------
  set constraints all immediate;
  alter table public.lots enable trigger user;
  foreach tabel in array array[
    'customers','customer_crm_status_history','customer_followups','customer_identities',
    'customer_interests','customer_notes','customer_note_histories','customer_ownership_history',
    'customer_merge_log','customer_reviews','review_helpful_votes','review_reports',
    'review_moderation_logs','survey_requests','lot_transactions','installment_schedules',
    'installment_penalties','payments','payment_allocations','payment_status_history',
    'payment_proof_history','payment_correction_audits','booking_fee_refunds','purchase_refunds',
    'purchase_cancellation_requests','default_extensions','default_notices','default_reviews',
    'marketing_commissions','financial_transactions','financial_journals','financial_journal_lines',
    'bank_reconciliations','spk_requests','spk_request_documents','spk_request_status_history',
    'spk_review_activity','spk_process_steps','spk_corrections','spk_order_revisions',
    'spk_booking_fee_reuse','spk_booking_fee_reuse_history']
  loop
    execute format('alter table public.%I enable trigger user', tabel);
  end loop;

  -- ---------- 11. Pastikan data asli tidak berubah ----------
  execute q_jaga into sesudah using v_cust, v_spk, v_tx, v_pay, v_sch, v_comm, v_ft, v_lots;
  if sebelum is distinct from sesudah then
    raise exception 'Data asli berubah (%). Penghapusan dibatalkan.',
      (select string_agg(a.key, ', ') from jsonb_each(sebelum) a
        where a.value is distinct from (sesudah -> a.key));
  end if;

  if dry_run then
    raise exception 'DRY RUN selesai, semua dibatalkan. Akan dihapus: %. Ubah dry_run ke false untuk menghapus.', hasil;
  end if;

  -- ---------- 12. Nomor urut SPK lanjut dari SPK asli terakhir ----------
  -- Sequence tidak ikut rollback, jadi hanya dijalankan saat penghapusan sungguhan.
  perform setval('public.spk_request_number_seq',
                 coalesce((select max((regexp_replace(spk_number, '^.*-', ''))::bigint)
                             from public.spk_requests), 1),
                 exists (select 1 from public.spk_requests));
end
$hapus$;

-- Ringkasan sisa data (jalankan setelah dry_run = false).
select
  (select count(*) from public.customers)                      as klien,
  (select count(*) from public.customers where email like '%@demo.example') as klien_demo,
  (select count(*) from public.spk_requests)                   as spk,
  (select count(*) from public.lot_transactions)               as transaksi,
  (select count(*) from public.payments)                       as pembayaran,
  (select count(*) from public.lots where status <> 'Available') as kavling_terpakai;

-- Cek file contoh demo di Storage masih dirujuk data asli atau tidak.
-- Kalau hasilnya 0, aman dihapus lewat Dashboard > Storage:
--   payment-proofs:                 1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg
--   payment-proofs:                 commission/bukti-komisi.jpg
--   spk-client-private-documents:   folder demo/ dan file bukti-tanda-jadi.jpeg milik SPK demo
select
  (select count(*) from public.payments
    where proof_path = '1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg') as dirujuk_pembayaran,
  (select count(*) from public.marketing_commissions
    where proof_path in ('1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg',
                         'commission/bukti-komisi.jpg')) as dirujuk_komisi;
