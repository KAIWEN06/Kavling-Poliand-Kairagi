-- =====================================================================
-- DATA DEMO POLILAND (bukan migrasi, jalankan manual satu kali)
-- =====================================================================
-- Mengisi klien, CRM, survei, SPK, pembayaran, cicilan, komisi, dan ulasan
-- memakai fungsi aplikasi yang asli, menempel pada akun yang sudah ada.
-- Semua klien buatan ber-email @demo.example dan bernomor 0800....
--
-- Bersihkan setelah demo:
--   1. jalankan reset_riwayat.sql (menghapus SEMUA riwayat, termasuk yang
--      bukan dari script ini)
--   2. delete from public.customers where email like '%@demo.example';
--
-- Satu blok DO: kalau ada yang gagal, tidak ada data yang berubah.
-- Push ke HP dimatikan selama script berjalan; notifikasi di aplikasi tetap ada.
-- =====================================================================
do $seed$
declare
  adm    constant uuid := '4ac6de37-94ef-49c6-9f71-d5a05083e089';
  mk     constant uuid[] := array['0787f6bc-119d-4a9e-99f7-8fda8c281055','259c489a-08ce-428b-b0e7-b782b73b35a1',
                                  '764221bb-2004-4176-9e41-d6c2c07ee8d8','7aac4e5d-61b7-415c-b15c-99aebc154221']::uuid[];
  cl1    constant uuid := 'b6e79f60-6c99-452c-9a1f-f7cb3696c29c';
  cl2    constant uuid := '0368f7d8-e312-49b4-a00d-7a6dc06981c8';
  proof  constant text := '1/1796315696903-14c50047-d415-4bf4-8512-eea4734332f0.jpeg';
  today  constant date := (now() at time zone 'Asia/Makassar')::date;
  names  constant text[] := array[
    'Yohanis Tumbelaka','Maria Wenas','Ferdinand Rumagit','Olivia Mandagi','Rizal Lasut','Grace Pontoh',
    'Hendra Kalalo','Natalia Sumual','Stevan Rorong','Debby Langi','Jefri Watung','Cindy Mamahit',
    'Alfian Tangkudung','Priska Lontoh','Roni Kaunang','Vanessa Sigar','Gerald Mokoginta','Meity Paat',
    'Christo Wuisan','Anita Kambey'];
  crm    constant text[] := array['Baru','Belum Dihubungi','Sudah Dihubungi','Follow-up','Berminat',
                                  'Survey Lokasi','Negosiasi','Pengajuan','Berhasil','Tidak Lanjut'];
  areas  constant text[] := array['Kairagi Dua, Manado','Paniki Bawah, Manado','Airmadidi, Minahasa Utara',
                                  'Malalayang, Manado','Tomohon Tengah, Tomohon'];
  c      bigint[] := '{}';   -- klien buatan
  l      bigint[];           -- kavling kosong yang dipakai
  k1     bigint;             -- klien akun login 1
  k2     bigint;             -- klien akun login 2
  i int; m uuid; v_id bigint; v_spk bigint; v_tx bigint; v_tx2 bigint; v_pay bigint; v_amt bigint;
  d jsonb; v_sch record;

begin
  if exists (select 1 from public.customers where email like '%@demo.example') then
    raise exception 'Data demo sudah pernah dimasukkan.';
  end if;

  alter table public.notifications disable trigger send_push_on_notification;

  select array_agg(id) into l from (
    select id from public.lots x
     where x.status = 'Available' and x.cash_price > 0
       and not exists (select 1 from public.spk_requests s where s.lot_id = x.id)
       and not exists (select 1 from public.lot_transactions t where t.lot_id = x.id)
     order by md5(x.id::text) limit 34) q;

  -- ---------- 1. Klien dan CRM ----------
  for i in 1..array_length(names, 1) loop
    m := case when i > 18 then null else mk[1 + (i - 1) % 4] end;  -- 2 klien belum punya marketing
    insert into public.customers (full_name, phone, whatsapp_phone, email, address, marketing_id,
                                  registration_source, crm_status, created_at)
    values (names[i], '08000000' || lpad((1000 + i)::text, 4, '0'), '08000000' || lpad((1000 + i)::text, 4, '0'),
            lower(replace(names[i], ' ', '.')) || '@demo.example', areas[1 + i % 5], m,
            case when m is null then 'Admin' else 'Marketing' end, 'Baru', now() - make_interval(days => 95 - i * 4))
    returning id into v_id;
    c := c || v_id;

    if m is not null then
      perform set_config('request.jwt.claims', jsonb_build_object('sub', m, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', m::text, true);
      if crm[1 + (i - 1) % 10] <> 'Baru' then
        update public.customers set crm_status = crm[1 + (i - 1) % 10],
               last_contacted_at = now() - make_interval(days => i % 9) where id = v_id;
        insert into public.customer_followups (customer_id, user_id, followup_date, method, status, notes, next_followup_date)
        values (v_id, m, today - (i % 12),
                (array['WhatsApp','Telepon','Pertemuan','Email'])[1 + i % 4],
                (array['Follow Up','Tertarik','Negosiasi','Menunggu','Selesai','Tidak Tertarik'])[1 + i % 6],
                (array['Minta rincian cicilan 12 bulan.','Ingin lihat lokasi akhir pekan ini.',
                       'Menunggu keputusan keluarga.','Tanya soal proses AJB dan sertifikat.'])[1 + i % 4],
                today + (i % 9) - 3);
      end if;
      insert into public.customer_interests (customer_id, lot_id, payment_type, plan_id, notes)
      values (v_id, l[20 + i % 14], case when i % 3 = 0 then 'Cash' else 'Installment' end,
              case when i % 3 = 0 then null else 4 end, 'Tertarik posisi dekat jalan utama.');
      if i % 4 = 1 then
        insert into public.customer_notes (customer_id, title, note, content, is_pinned, created_by)
        values (v_id, 'Preferensi klien', 'Cari kavling sudut, anggaran sekitar 100 juta.',
                'Cari kavling sudut, anggaran sekitar 100 juta.', i = 1, m);
      end if;
    end if;
  end loop;

  select id into k1 from public.customers where user_id = cl1;
  select id into k2 from public.customers where user_id = cl2;
  if k2 is null then
    insert into public.customers (full_name, phone, email, address, user_id, registration_source)
    select full_name, '080000002002', 'klien2@demo.example', 'Kairagi Dua, Manado', id, 'Client'
      from public.profiles where id = cl2
    returning id into k2;
  end if;

  -- ---------- 2. Penjualan berjalan sejak beberapa bulan (lewat Data Lama) ----------
  perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', adm::text, true);

  -- kolom: kavling, klien, marketing, tenor (0 = tunai), bulan lalu jatuh tempo pertama, cicilan lunas, sudah serah terima
  for v_sch in
    select * from (values
      (1, c[9],  mk[1], 0,  5, 0, true),
      (2, c[19], mk[2], 0,  3, 0, true),
      (3, c[10], mk[2], 6,  8, 6, true),
      (4, c[20], mk[3], 12, 8, 8, false),
      (5, c[1],  mk[1], 12, 5, 5, false),
      (6, c[2],  mk[4], 24, 2, 2, false),
      (7, k1,    mk[1], 12, 3, 3, false),
      (8, k2,    mk[2], 12, 6, 2, false),
      (9, k1,    mk[3], 24, 2, 2, false)
    ) t(n, cust, mkt, tenor, ago, paid, done)
  loop
    declare
      v_price bigint; v_dp bigint; v_plan bigint; v_margin numeric; v_monthly bigint;
      v_first date; v_book date; v_pays jsonb;
    begin
      select case when promo_price > 0 and promo_price < cash_price then promo_price else cash_price end
        into v_price from public.lots where id = l[v_sch.n];
      v_first := (today - make_interval(months => v_sch.ago) + interval '8 days')::date;
      v_book := least((v_first - interval '40 days')::date, today - 30);
      if v_sch.tenor = 0 then
        v_dp := 0; v_plan := null; v_monthly := null;
        v_pays := jsonb_build_array(
          jsonb_build_object('date', v_book, 'amount', 1000000, 'category', 'Booking', 'proof_path', proof),
          jsonb_build_object('date', v_book + 14, 'amount', v_price, 'category', 'Cash Purchase', 'proof_path', proof));
      else
        select id, margin_percent into v_plan, v_margin from public.payment_plans where months = v_sch.tenor;
        v_dp := round(v_price * 0.2, -5);
        v_monthly := ceil((v_price - v_dp) * (1 + v_margin / 100) / v_sch.tenor / 1000) * 1000;
        v_pays := jsonb_build_array(
          jsonb_build_object('date', v_book, 'amount', 1000000, 'category', 'Booking', 'proof_path', proof),
          jsonb_build_object('date', v_book + 7, 'amount', v_dp, 'category', 'Down Payment', 'proof_path', proof));
        for i in 1..v_sch.paid loop
          v_pays := v_pays || jsonb_build_object('date',
            least((v_first + make_interval(months => i - 1))::date, today),
            'amount', v_monthly, 'category', 'Installment', 'proof_path', proof);
        end loop;
      end if;
      v_tx := public.admin_import_legacy_sale(jsonb_build_object(
        'lot_id', l[v_sch.n], 'customer_id', v_sch.cust, 'marketing_id', v_sch.mkt,
        'payment_method', case when v_sch.tenor = 0 then 'Cash' else 'Installment' end,
        'price', v_price, 'down_payment', v_dp, 'plan_id', v_plan,
        'months', nullif(v_sch.tenor, 0), 'monthly_payment', v_monthly,
        'booking_date', v_book, 'ppjb_date', case when v_sch.tenor > 0 then v_book + 20 end,
        'first_due_date', case when v_sch.tenor > 0 then v_first end,
        'ajb_date', case when v_sch.done then today - 10 end,
        'sold_date', case when v_sch.done then today - 7 end,
        'payments', v_pays,
        'commissions', jsonb_build_array(jsonb_build_object(
          'type', 'Booking Fee', 'amount', 500000, 'paid_date', v_book + 10, 'proof_path', 'commission/bukti-komisi.jpg'))));
      update public.spk_requests set submitted_at = v_book, created_at = v_book where transaction_id = v_tx;
      if v_sch.n = 8 then v_tx2 := v_tx; end if;
    end;
  end loop;

  -- tunggakan akun klien 2: tandai wanprestasi dan kirim SP1
  perform public.detect_installment_defaults(today);
  perform public.admin_record_default_notice(v_tx2, 1, today - 5, 'Diantar langsung', today - 4, 'Klien diminta datang ke kantor.');

  -- ---------- 3. SPK dari Marketing, satu per kondisi ----------
  -- 1 menunggu verifikasi tanda jadi, 2 tanda jadi sah menunggu persetujuan,
  -- 3 DP menunggu verifikasi, 4 PPJB dijadwalkan, 5 cicilan menunggu verifikasi,
  -- 6 tunai menunggu AJB, 7 tunai siap serah terima,
  -- 8 ditolak pembeli batal (refund), 9 ditolak salah berkas
  for i in 1..9 loop
    declare
      v_cust bigint := c[(array[3,4,5,6,7,8,11,12,13])[i]];
      v_cash boolean := i in (6, 7);
    begin
      select marketing_id into m from public.customers where id = v_cust;
      perform set_config('request.jwt.claims', jsonb_build_object('sub', m, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', m::text, true);
      v_spk := public.create_marketing_spk_request(v_cust, l[9 + i],
        case when v_cash then 'Cash' else 'Installment' end,
        case when v_cash then null else 4 end,
        case when v_cash then 0 else 15000000 end,
        'Pengajuan dari kunjungan lokasi.');
      insert into public.spk_request_documents (spk_request_id, document_type, file_name, file_path, mime_type, uploaded_by)
      values (v_spk, 'Payment Proof', 'bukti-tanda-jadi.jpeg', m::text || '/' || v_spk || '/bukti-tanda-jadi.jpeg', 'image/jpeg', m);
      v_pay := public.create_marketing_spk_initial_payment(v_spk);
      update public.payments set proof_path = proof where id = v_pay;

      perform set_config('request.jwt.claims', jsonb_build_object('sub', adm, 'role', 'authenticated')::text, true);
      perform set_config('request.jwt.claim.sub', adm::text, true);
      update public.spk_requests set submitted_at = now() - make_interval(days => 12 - i),
             created_at = now() - make_interval(days => 12 - i) where id = v_spk;
      continue when i = 1;
      perform public.review_payment_with_transfer_date(v_pay, 'Confirmed', null, today - (10 - i));
      continue when i = 2;
      if i = 8 then
        perform public.admin_reject_spk_request_with_category(v_spk, 'Pembeli membatalkan rencana pembelian.', 'Buyer Cancellation');
        continue;
      elsif i = 9 then
        perform public.admin_reject_spk_request_with_category(v_spk, 'Nama pada KTP tidak sama dengan formulir.', 'Administrative Error');
        continue;
      end if;

      perform public.admin_set_spk_commission(v_spk, 2.5);
      perform public.admin_approve_spk_request(v_spk);
      select transaction_id, lot_price_snapshot into v_tx, v_amt from public.spk_requests where id = v_spk;

      select id into v_id from public.spk_process_steps where spk_request_id = v_spk and step_key = 'ttd_spk';
      if i = 3 then
        perform public.admin_set_spk_step_schedule(v_id, today + 4, 'Tanda tangan di kantor pemasaran.');
        insert into public.payments (customer_id, lot_id, transaction_id, spk_request_id, payment_date, amount,
                                     payment_method, payment_category, proof_path, status)
        values (v_cust, l[9 + i], v_tx, v_spk, today, 15000000, 'Transfer Bank', 'Down Payment', proof, 'Pending');
        continue;
      end if;
      perform public.admin_complete_spk_step(v_id, 'SPK sudah ditandatangani.');

      if v_cash then
        v_pay := (public.create_admin_payment_with_allocations(v_cust, l[9 + i], v_tx, today, v_amt,
          'Transfer Bank', 'Cash Purchase', null, proof, 'Pelunasan tunai', '[]'::jsonb)).id;
        perform public.review_payment_with_transfer_date(v_pay, 'Confirmed', null, today);
        select id into v_id from public.spk_process_steps where spk_request_id = v_spk and step_key = 'ajb';
        if i = 6 then
          perform public.admin_mark_spk_step_ready(v_id, 'Jadwal notaris minggu depan.');
        else
          perform public.admin_complete_spk_ajb(v_id, today, 'AJB selesai.');
          select id into v_id from public.spk_process_steps where spk_request_id = v_spk and step_key = 'shm';
          perform public.admin_complete_spk_step(v_id, 'Sertifikat sudah terbit.');
          -- serah terima butuh unggah bukti, diselesaikan lewat aplikasi saat demo
          select id into v_id from public.spk_process_steps where spk_request_id = v_spk and step_key = 'serah_terima';
          perform public.admin_mark_spk_step_ready(v_id, 'Sertifikat siap diambil.');
        end if;
        continue;
      end if;

      insert into public.payments (customer_id, lot_id, transaction_id, spk_request_id, payment_date, amount,
                                   payment_method, payment_category, proof_path, status)
      values (v_cust, l[9 + i], v_tx, v_spk, today, 15000000, 'Transfer Bank', 'Down Payment', proof, 'Pending')
      returning id into v_pay;
      perform public.review_payment_with_transfer_date(v_pay, 'Confirmed', null, today);
      select id into v_id from public.spk_process_steps where spk_request_id = v_spk and step_key = 'ppjb';
      if i = 4 then
        perform public.admin_set_spk_step_schedule(v_id, today + 6, 'Notaris sudah dihubungi.');
      else
        perform public.admin_complete_spk_step(v_id, 'PPJB ditandatangani di notaris.');
        select id, amount into v_sch from public.installment_schedules
         where transaction_id = v_tx and installment_number = 1;
        perform public.create_admin_payment_with_allocations(v_cust, l[9 + i], v_tx, today, v_sch.amount,
          'Transfer Bank', 'Installment', null, proof, 'Cicilan pertama',
          jsonb_build_array(jsonb_build_object('installment_schedule_id', v_sch.id)));
      end if;
    end;
  end loop;

  -- ---------- 4. Akun klien: pembayaran, pembatalan, survei, favorit, ulasan ----------
  perform set_config('request.jwt.claims', jsonb_build_object('sub', cl1, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', cl1::text, true);
  select t.id into v_tx from public.lot_transactions t where t.customer_id = k1 and t.lot_id = l[7];
  select id, amount into v_sch from public.installment_schedules
   where transaction_id = v_tx and status <> 'Paid' order by installment_number limit 1;
  perform public.submit_client_payment(v_tx, 'Installment', v_sch.amount, 'Transfer Bank', proof,
                                       'Cicilan bulan ini', array[v_sch.id]);
  select t.id into v_tx from public.lot_transactions t where t.customer_id = k1 and t.lot_id = l[9];
  perform public.request_purchase_cancellation(v_tx, 'Ingin fokus melunasi kavling pertama.',
                                               'BNI', '0000000000', 'Contoh Demo');

  insert into public.client_favorite_lots (user_id, lot_id)
  select u, l[n] from (values (cl1), (cl2)) a(u), generate_series(20, 23) n
  on conflict do nothing;

  -- survei: menunggu, dikonfirmasi, selesai, ditolak, dibatalkan
  for v_sch in
    select * from (values
      (cl1, 24,   3, '10:00', 'pending',   null),
      (cl2, 25,   5, '13:00', 'confirmed', null),
      (cl1, 26, -20, '09:00', 'completed', null),
      (cl2, 27, -12, '14:00', 'rejected',  'Petugas tidak tersedia pada jam itu.'),
      (cl1, 28,  -6, '11:00', 'cancelled', null),
      (cl2, 29,   9, '15:00', 'pending',   null)
    ) t(u, n, days, jam, st, alasan)
  loop
    insert into public.survey_requests (lot_id, client_id, scheduled_at, note, status, rejection_reason)
    values (l[v_sch.n], v_sch.u,
      ((today + v_sch.days + case extract(isodow from today + v_sch.days) when 6 then 2 when 7 then 1 else 0 end)
        + v_sch.jam::time) at time zone 'Asia/Makassar',
      'Ingin melihat batas kavling dan akses jalan.', v_sch.st, v_sch.alasan);
  end loop;

  -- ulasan: satu tayang dan satu menunggu moderasi
  insert into public.customer_reviews (client_id, rating, title, content, recommend)
  values (cl1, 5, 'Contoh ulasan demo', 'Proses pengajuan jelas dan jadwal cicilan mudah dipantau.', true);
  update public.customer_reviews set status = 'approved', approved_by = adm, approved_at = now()
   where client_id = cl1 and status = 'pending';
  insert into public.customer_reviews (client_id, rating, title, content, recommend)
  values (cl2, 4, 'Contoh ulasan menunggu', 'Lokasi mudah dijangkau, semoga jalan dalam kawasan segera rampung.', true);

  perform public.refresh_due_marketing_commissions();

  alter table public.notifications enable trigger send_push_on_notification;
end
$seed$;
