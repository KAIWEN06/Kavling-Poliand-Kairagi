-- Input data lama: penjualan yang terjadi sebelum sistem ini dipakai.
-- Satu panggilan admin_import_legacy_sale membuat SPK, transaksi, jadwal,
-- pembayaran, denda, dan komisi dengan tanggal aslinya. Gagal satu, batal semua.
--
-- Bentuk p_data:
-- {
--   "lot_id": 1, "customer_id": 2, "marketing_id": null, "marketing_name": "Budi",
--   "payment_method": "Installment" | "Cash",
--   "price": 150000000, "down_payment": 30000000,
--   "plan_id": 1, "months": 24, "monthly_payment": 5500000,
--   "booking_date": "2025-03-01", "ppjb_date": "2025-03-20",
--   "first_due_date": "2025-04-05", "ajb_date": null, "sold_date": null, "note": null,
--   "payments": [{"date":"2025-03-01","category":"Booking","amount":1000000,
--                 "method":"Transfer Bank","proof_path":null,"no_proof_reason":"Kuitansi hilang"}],
--   "penalties": [{"installment_number":3,"paid_date":"2025-07-12","days_late":7,
--                  "amount":140000,"method":"Tunai"}],
--   "commissions": [{"type":"Sales","amount":3000000,"paid_date":"2025-05-01",
--                    "proof_path":null,"note":null}]
-- }

-- Jejak siapa memasukkan apa; data aslinya disimpan utuh untuk penelusuran.
create table if not exists public.legacy_sales (
  transaction_id bigint primary key references public.lot_transactions(id),
  marketing_name text,
  payload jsonb not null,
  imported_by uuid not null,
  imported_at timestamptz not null default now(),
  -- Terisi saat pemasar tanpa akun dikaitkan ke akunnya di kemudian hari.
  linked_marketing_id uuid,
  linked_at timestamptz,
  linked_by uuid
);

-- Database yang sudah menjalankan versi awal berkas ini belum punya kolom pengaitan.
alter table public.legacy_sales
  add column if not exists linked_marketing_id uuid,
  add column if not exists linked_at timestamptz,
  add column if not exists linked_by uuid;

-- Komisi untuk pemasar yang belum punya akun (marketing_commissions mewajibkan akun).
create table if not exists public.legacy_commissions (
  id bigint generated always as identity primary key,
  transaction_id bigint not null references public.lot_transactions(id),
  marketing_name text not null,
  commission_type text not null check (commission_type in ('Booking Fee', 'Sales')),
  amount bigint not null check (amount > 0),
  paid_date date not null,
  proof_path text,
  note text,
  unique (transaction_id, commission_type)
);

alter table public.legacy_sales enable row level security;
alter table public.legacy_commissions enable row level security;

drop policy if exists legacy_sales_read on public.legacy_sales;
create policy legacy_sales_read on public.legacy_sales
  for select to authenticated using (public.is_finance_admin());
drop policy if exists legacy_commissions_read on public.legacy_commissions;
create policy legacy_commissions_read on public.legacy_commissions
  for select to authenticated using (public.is_finance_admin());

revoke all on public.legacy_sales, public.legacy_commissions from anon, authenticated;
grant select on public.legacy_sales, public.legacy_commissions to authenticated;

-- Bukti data lama diunggah sebelum transaksi ada (folder legacy/), jadi klien
-- membacanya lewat pembayaran miliknya.
drop policy if exists "Client read own legacy payment proof" on storage.objects;
create policy "Client read own legacy payment proof" on storage.objects
  for select to authenticated using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = 'legacy'
    and exists (
      select 1 from public.payments p
        join public.customers c on c.id = p.customer_id
       where c.user_id = auth.uid() and p.proof_path = objects.name
    )
  );

-- Selama impor, tidak ada notifikasi (dan karena itu tidak ada push).
create or replace function public.trg_mute_notifications_during_import()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(current_setting('app.legacy_import', true), '') = 'on' then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists aaa_mute_during_import on public.notifications;
create trigger aaa_mute_during_import
  before insert on public.notifications
  for each row execute function public.trg_mute_notifications_during_import();

-- Buku kas untuk uang yang tidak lewat tabel payments (denda, komisi tanpa akun).
create or replace function public._post_legacy_ledger(
  p_direction text, p_category text, p_amount bigint, p_source_table text,
  p_source_id bigint, p_date date, p_account text, p_description text
) returns void
language plpgsql security definer set search_path = '' as $$
declare v_financial_id bigint; v_journal_id bigint;
begin
  insert into public.financial_transactions (
    flow_direction, category, amount, source_table, source_id,
    idempotency_key, occurred_on, posted_at
  ) values (
    p_direction, p_category, p_amount, p_source_table, p_source_id,
    p_source_table || ':' || p_source_id, p_date, now()
  ) returning id into v_financial_id;

  insert into public.financial_journals (financial_transaction_id, journal_date, description, created_by)
  values (v_financial_id, p_date, p_description, auth.uid())
  returning id into v_journal_id;

  insert into public.financial_journal_lines (journal_id, account_code, debit, credit)
  values
    (v_journal_id, case when p_direction = 'inflow' then '1010' else p_account end, p_amount, 0),
    (v_journal_id, case when p_direction = 'inflow' then p_account else '1010' end, 0, p_amount);
end;
$$;

revoke all on function public._post_legacy_ledger(text, text, bigint, text, bigint, date, text, text)
  from public, anon, authenticated;

create or replace function public.admin_import_legacy_sale(p_data jsonb)
returns bigint
language plpgsql security definer set search_path = 'public' as $$
declare
  v_admin uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Makassar')::date;
  v_lot public.lots%rowtype;
  v_customer public.customers%rowtype;
  v_method text := p_data->>'payment_method';
  v_price bigint := (p_data->>'price')::bigint;
  v_dp bigint := coalesce((p_data->>'down_payment')::bigint, 0);
  v_plan bigint := (p_data->>'plan_id')::bigint;
  v_months integer := (p_data->>'months')::integer;
  v_monthly bigint := (p_data->>'monthly_payment')::bigint;
  v_booking_date date := (p_data->>'booking_date')::date;
  v_ppjb date := (p_data->>'ppjb_date')::date;
  v_first_due date := (p_data->>'first_due_date')::date;
  v_ajb date := (p_data->>'ajb_date')::date;
  v_sold date := (p_data->>'sold_date')::date;
  v_marketing uuid := (p_data->>'marketing_id')::uuid;
  v_marketing_name text := nullif(btrim(p_data->>'marketing_name'), '');
  v_is_installment boolean;
  v_total bigint := 0;
  v_margin numeric := 0;
  v_tx bigint;
  v_spk bigint;
  v_item jsonb;
  v_payment bigint;
  v_date date;
  v_amount bigint;
  v_category text;
  v_proof text;
  v_note text;
  v_left bigint;
  v_part bigint;
  v_row record;
  v_id bigint;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles where id = v_admin and role = 'admin'
  ) then
    raise exception 'Hanya Admin yang dapat memasukkan data lama.';
  end if;

  perform set_config('app.legacy_import', 'on', true);

  if v_method is null or v_method not in ('Cash', 'Installment') then
    raise exception 'Pilih tunai atau cicilan.';
  end if;
  v_is_installment := v_method = 'Installment';
  if coalesce(v_price, 0) <= 0 then raise exception 'Harga kavling wajib diisi.'; end if;
  if v_booking_date is null or v_booking_date > v_today then
    raise exception 'Tanggal booking wajib diisi dan tidak boleh setelah hari ini.';
  end if;
  if v_ppjb > v_today or v_ajb > v_today or v_sold > v_today then
    raise exception 'Tanggal PPJB, AJB, dan lunas tidak boleh setelah hari ini.';
  end if;

  select * into v_lot from public.lots where id = (p_data->>'lot_id')::bigint for update;
  if not found then raise exception 'Kavling tidak ditemukan.'; end if;
  if exists (select 1 from public.lot_transactions where lot_id = v_lot.id and status <> 'Cancelled')
     or exists (select 1 from public.spk_requests
                 where lot_id = v_lot.id and status in ('Submitted', 'Under Review', 'Approved')) then
    raise exception 'Kavling % sudah punya transaksi atau SPK aktif.', v_lot.lot_number;
  end if;

  select * into v_customer from public.customers where id = (p_data->>'customer_id')::bigint;
  if not found then raise exception 'Klien tidak ditemukan.'; end if;

  if v_marketing is not null and not exists (
    select 1 from public.profiles where id = v_marketing and role in ('marketing', 'marketing_head')
  ) then
    raise exception 'Akun marketing tidak valid.';
  end if;

  if v_is_installment then
    if v_plan is null or coalesce(v_months, 0) <= 0 or coalesce(v_monthly, 0) <= 0 or v_first_due is null then
      raise exception 'Paket, tenor, angsuran, dan jatuh tempo pertama wajib diisi.';
    end if;
    if v_dp < 0 or v_dp >= v_price then raise exception 'DP tidak sesuai dengan harga.'; end if;
    -- Angsuran tetap; total tagihan cicilan mengikuti kesepakatan asli.
    v_total := v_monthly * v_months;
    if v_total < v_price - v_dp then
      raise exception 'Angsuran dikali tenor lebih kecil daripada sisa harga setelah DP.';
    end if;
    v_margin := round((v_total - (v_price - v_dp)) * 100.0 / (v_price - v_dp), 4);
  else
    v_dp := 0; v_plan := null; v_months := null; v_monthly := null;
  end if;

  insert into public.lot_transactions (
    lot_id, customer_id, status, payment_type, price_at_booking, final_price,
    down_payment, booking_fee, principal_amount, margin_amount, margin_percent,
    installment_total, plan_id, monthly_payment, months, booking_date
  ) values (
    v_lot.id, v_customer.id, 'Booking', v_method, v_price, v_price,
    v_dp, 1000000, v_price - v_dp,
    case when v_is_installment then v_total - (v_price - v_dp) else 0 end,
    v_margin, v_total, v_plan, v_monthly, v_months, v_booking_date
  ) returning id into v_tx;

  insert into public.spk_requests (
    marketing_id, customer_id, customer_full_name, customer_phone, customer_address,
    lot_id, lot_price_snapshot, payment_method, payment_plan_id, months, monthly_payment,
    margin_percent_snapshot, down_payment_snapshot, booking_fee_snapshot, status,
    submission_source, submitted_by, submitted_at, reviewed_by, reviewed_at,
    approved_at, transaction_id, admin_note
  ) values (
    v_marketing, v_customer.id, v_customer.full_name,
    coalesce(v_customer.phone, v_customer.whatsapp_phone, '-'), coalesce(v_customer.address, '-'),
    v_lot.id, v_price, v_method, v_plan, v_months, v_monthly,
    case when v_is_installment then v_margin end, v_dp, 1000000, 'Approved',
    'Admin', v_admin, v_booking_date, v_admin, now(),
    v_booking_date, v_tx, concat_ws(' · ', 'Data lama', nullif(btrim(p_data->>'note'), ''))
  ) returning id into v_spk;

  -- Trigger insert menyalin pemasar milik klien; penjualan lama mengikuti pilihan admin.
  update public.spk_requests set marketing_id = v_marketing where id = v_spk;

  -- Klien menjadi milik pemasar ini hanya bila belum punya pemasar.
  if v_marketing is not null then
    perform set_config('app.ownership_change_reason', 'Data lama', true);
    update public.customers set marketing_id = v_marketing, updated_at = now()
     where id = v_customer.id and marketing_id is null;
  end if;

  -- Komisi otomatis dibuang: data lama memakai komisi yang benar-benar sudah dibayar.
  delete from public.marketing_commissions where transaction_id = v_tx;

  -- Langkah proses ditandai selesai SEBELUM jadwal dibuat, agar jadwal tidak digeser.
  update public.spk_process_steps
     set status = 'done', completed_at = v_booking_date, completed_by = v_admin, note = 'Data lama'
   where spk_request_id = v_spk and step_key = 'ttd_spk';
  if v_ppjb is not null then
    update public.spk_process_steps
       set status = 'done', completed_at = v_ppjb, completed_by = v_admin,
           signed_date = v_ppjb, note = 'Data lama'
     where spk_request_id = v_spk and step_key = 'ppjb';
  end if;
  if v_ajb is not null then
    update public.spk_process_steps
       set status = 'done', completed_at = v_ajb, completed_by = v_admin,
           signed_date = v_ajb, note = 'Data lama'
     where spk_request_id = v_spk and step_key = 'ajb';
  end if;

  if v_is_installment then
    update public.lot_transactions set installment_start_date = v_first_due where id = v_tx;
    insert into public.installment_schedules (transaction_id, installment_number, due_date, amount, status)
    select v_tx, n, (v_first_due + make_interval(months => n - 1))::date, v_monthly, 'Pending'
      from generate_series(1, v_months) n;
  end if;

  -- Pembayaran: Booking, lalu DP, lalu cicilan, masing-masing urut tanggal.
  for v_item in
    select value from jsonb_array_elements(coalesce(p_data->'payments', '[]'::jsonb))
     order by case value->>'category' when 'Booking' then 1 when 'Down Payment' then 2 else 3 end,
              value->>'date'
  loop
    v_date := (v_item->>'date')::date;
    v_amount := (v_item->>'amount')::bigint;
    v_category := v_item->>'category';
    v_proof := nullif(btrim(v_item->>'proof_path'), '');

    if v_date is null or v_date > v_today then
      raise exception 'Setiap pembayaran wajib punya tanggal yang tidak melewati hari ini.';
    end if;
    if coalesce(v_amount, 0) <= 0 then raise exception 'Nominal pembayaran harus lebih dari nol.'; end if;
    if v_category is null or v_category not in ('Booking', 'Down Payment', 'Installment', 'Cash Purchase') then
      raise exception 'Jenis pembayaran tidak dikenali.';
    end if;
    if v_proof is null and nullif(btrim(v_item->>'no_proof_reason'), '') is null then
      raise exception 'Pembayaran % tanpa bukti harus diberi alasan.', v_date;
    end if;
    v_note := concat_ws(' · ', 'Data lama',
      case when v_proof is null then 'Tanpa bukti: ' || btrim(v_item->>'no_proof_reason') end,
      nullif(btrim(v_item->>'note'), ''));

    insert into public.payments (
      customer_id, lot_id, transaction_id, spk_request_id, payment_date, amount,
      payment_method, payment_category, proof_path, note, status
    ) values (
      v_customer.id, v_lot.id, v_tx, v_spk, v_date, v_amount,
      coalesce(nullif(btrim(v_item->>'method'), ''), 'Transfer Bank'),
      v_category, v_proof, v_note, 'Pending'
    ) returning id into v_payment;

    if v_category = 'Installment' then
      v_left := v_amount;
      for v_row in
        select s.id, s.amount - coalesce(sum(a.allocated_amount), 0) as due
          from public.installment_schedules s
          left join public.payment_allocations a on a.installment_schedule_id = s.id
         where s.transaction_id = v_tx
         group by s.id
        having s.amount > coalesce(sum(a.allocated_amount), 0)
         order by s.installment_number
      loop
        exit when v_left = 0;
        v_part := least(v_left, v_row.due);
        insert into public.payment_allocations (payment_id, installment_schedule_id, allocated_amount)
        values (v_payment, v_row.id, v_part);
        v_left := v_left - v_part;
      end loop;
      if v_left > 0 then raise exception 'Total cicilan yang dimasukkan melebihi tagihan.'; end if;
    end if;

    -- Perubahan status ke Confirmed memicu buku kas (memakai payment_date) dan status jadwal.
    update public.payments
       set status = 'Confirmed', verified_by = v_admin,
           verified_at = (v_date + time '12:00') at time zone 'Asia/Makassar'
     where id = v_payment;
  end loop;

  -- Cicilan yang baru terbayar sebagian akan mengunci pembayaran berikutnya di aplikasi.
  if exists (
    select 1 from public.installment_schedules s
      join public.payment_allocations a on a.installment_schedule_id = s.id
     where s.transaction_id = v_tx
     group by s.id having sum(a.allocated_amount) < s.amount
  ) then
    raise exception 'Total cicilan harus pas kelipatan angsuran. Ada cicilan yang baru terbayar sebagian.';
  end if;

  if not v_is_installment and v_price <> (
    select coalesce(sum(amount), 0) from public.payments
     where transaction_id = v_tx and payment_category = 'Cash Purchase'
  ) then
    raise exception 'Pembelian tunai harus lunas sebesar harga kavling.';
  end if;

  perform public.sync_installment_schedule_status(id)
     from public.installment_schedules where transaction_id = v_tx;

  -- Denda yang sudah dibayar. Denda yang belum dibayar tetap dihitung lewat fitur denda biasa.
  for v_item in select value from jsonb_array_elements(coalesce(p_data->'penalties', '[]'::jsonb))
  loop
    v_date := (v_item->>'paid_date')::date;
    v_amount := (v_item->>'amount')::bigint;
    if v_date is null or v_date > v_today then raise exception 'Tanggal bayar denda tidak valid.'; end if;
    if coalesce(v_amount, 0) <= 0 or v_amount > 1800000 then
      raise exception 'Nominal denda harus antara 1 dan 1.800.000 per cicilan.';
    end if;

    insert into public.installment_penalties (
      installment_schedule_id, valid_transfer_date, days_late, amount, status, closed_at
    )
    select s.id, v_date,
           coalesce((v_item->>'days_late')::integer, greatest(v_date - s.due_date, 0)),
           v_amount, 'Paid', v_date
      from public.installment_schedules s
     where s.transaction_id = v_tx and s.installment_number = (v_item->>'installment_number')::integer
    returning id into v_id;
    if v_id is null then raise exception 'Nomor cicilan pada denda tidak ditemukan.'; end if;

    perform public._post_legacy_ledger('inflow', 'Denda Keterlambatan', v_amount,
      'installment_penalties', v_id, v_date, '2190', 'Denda cicilan (data lama) #' || v_id);
  end loop;

  -- Komisi yang sudah dibayar di luar sistem.
  for v_item in select value from jsonb_array_elements(coalesce(p_data->'commissions', '[]'::jsonb))
  loop
    v_date := (v_item->>'paid_date')::date;
    v_amount := (v_item->>'amount')::bigint;
    v_category := v_item->>'type';
    v_proof := nullif(btrim(v_item->>'proof_path'), '');
    v_note := concat_ws(' · ', 'Data lama', nullif(btrim(v_item->>'note'), ''));
    if v_date is null or v_date > v_today then raise exception 'Tanggal bayar komisi tidak valid.'; end if;
    if coalesce(v_amount, 0) <= 0 then raise exception 'Nominal komisi harus lebih dari nol.'; end if;

    if v_marketing is not null then
      insert into public.marketing_commissions (
        transaction_id, marketing_id, commission_type, base_amount, commission_amount,
        status, paid_at, paid_by, proof_path, notes, release_date
      ) values (
        v_tx, v_marketing, v_category,
        case when v_category = 'Booking Fee' then 1000000 else v_dp + v_total + case when v_is_installment then 0 else v_price end end,
        v_amount, 'Paid', (v_date + time '12:00') at time zone 'Asia/Makassar', v_admin,
        v_proof, v_note, v_date
      ) returning id into v_id;
      perform public._post_legacy_ledger('outflow', 'Komisi Marketing', v_amount,
        'marketing_commissions', v_id, v_date, '5110', 'Komisi Marketing (data lama) #' || v_id);
    else
      if v_marketing_name is null then raise exception 'Isi nama marketing untuk mencatat komisi.'; end if;
      insert into public.legacy_commissions (
        transaction_id, marketing_name, commission_type, amount, paid_date, proof_path, note
      ) values (v_tx, v_marketing_name, v_category, v_amount, v_date, v_proof, v_note)
      returning id into v_id;
      perform public._post_legacy_ledger('outflow', 'Komisi Marketing', v_amount,
        'legacy_commissions', v_id, v_date, '5110', 'Komisi ' || v_marketing_name || ' (data lama) #' || v_id);
    end if;
  end loop;

  update public.lots
     set status = 'Booking', customer_id = v_customer.id, payment_type = v_method,
         booking_date = v_booking_date, sold_date = null, updated_at = now()
   where id = v_lot.id;

  -- Terjual hanya bila admin mengisi tanggalnya; trigger menolak jika belum lunas.
  if v_sold is not null then
    update public.lot_transactions set status = 'Sold', sold_date = v_sold where id = v_tx;
  end if;

  insert into public.legacy_sales (transaction_id, marketing_name, payload, imported_by)
  values (v_tx, case when v_marketing is null then v_marketing_name end, p_data, v_admin);

  perform set_config('app.legacy_import', '', true);
  return v_tx;
end;
$$;

revoke all on function public.admin_import_legacy_sale(jsonb) from public, anon;
grant execute on function public.admin_import_legacy_sale(jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Pengaman komisi dobel dan pengaitan akun pemasar di kemudian hari.
-- ---------------------------------------------------------------------------

-- Komisi penjualan lama sudah dibayar di luar sistem: jalur mana pun (hubungkan
-- klien, gabung data, backfill) tidak boleh membuat komisi baru yang belum dibayar.
create or replace function public.trg_block_legacy_auto_commission()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'Paid'
     and exists (select 1 from public.legacy_sales s where s.transaction_id = new.transaction_id) then
    return null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_block_legacy_auto_commission on public.marketing_commissions;
create trigger trg_block_legacy_auto_commission
  before insert on public.marketing_commissions
  for each row execute function public.trg_block_legacy_auto_commission();

-- Penjualan yang tercatat atas nama pemasar tanpa akun hanya boleh diisi lewat pengaitan.
create or replace function public.trg_keep_legacy_marketing_name()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.marketing_id is null and new.marketing_id is not null
     and coalesce(current_setting('app.legacy_link', true), '') <> 'on'
     and exists (select 1 from public.legacy_sales s
                  where s.transaction_id = new.transaction_id
                    and s.marketing_name is not null and s.linked_at is null) then
    new.marketing_id := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_keep_legacy_marketing_name on public.spk_requests;
create trigger trg_keep_legacy_marketing_name
  before update of marketing_id on public.spk_requests
  for each row execute function public.trg_keep_legacy_marketing_name();

-- Kaitkan penjualan pilihan admin ke akun pemasar. Buku kas tidak ditambah:
-- uang komisinya sudah tercatat saat data lama dimasukkan.
create or replace function public.admin_link_legacy_marketing(
  p_marketing_id uuid, p_transaction_ids bigint[]
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_sale public.legacy_sales%rowtype;
  v_tx public.lot_transactions%rowtype;
  v_due bigint;
  v_count integer := 0;
begin
  if v_admin is null or public.current_app_role() is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat mengaitkan penjualan ke pemasar.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_marketing_id and role in ('marketing', 'marketing_head')) then
    raise exception 'Pilih akun pemasar.';
  end if;
  if coalesce(cardinality(p_transaction_ids), 0) = 0 then
    raise exception 'Pilih minimal satu penjualan.';
  end if;

  perform set_config('app.legacy_import', 'on', true);
  perform set_config('app.legacy_link', 'on', true);
  perform set_config('app.ownership_change_reason', 'Data lama dikaitkan Admin', true);

  for v_sale in
    select * from public.legacy_sales
     where transaction_id = any(p_transaction_ids)
       and marketing_name is not null and linked_at is null
     for update
  loop
    select * into v_tx from public.lot_transactions where id = v_sale.transaction_id;

    update public.spk_requests set marketing_id = p_marketing_id
     where transaction_id = v_sale.transaction_id;

    update public.customers set marketing_id = p_marketing_id, updated_at = now()
     where id = v_tx.customer_id and marketing_id is null;

    select coalesce(round(total_due), 0) into v_due
      from public.v_transaction_payment_summary where transaction_id = v_sale.transaction_id;

    insert into public.marketing_commissions (
      transaction_id, marketing_id, commission_type, base_amount, commission_amount,
      status, paid_at, paid_by, proof_path, notes, release_date
    )
    select c.transaction_id, p_marketing_id, c.commission_type,
           case when c.commission_type = 'Booking Fee' then 1000000 else coalesce(v_due, 0) end,
           c.amount, 'Paid', (c.paid_date + time '12:00') at time zone 'Asia/Makassar',
           v_sale.imported_by, c.proof_path, c.note, c.paid_date
      from public.legacy_commissions c
     where c.transaction_id = v_sale.transaction_id;

    update public.legacy_sales
       set linked_marketing_id = p_marketing_id, linked_at = now(), linked_by = v_admin
     where transaction_id = v_sale.transaction_id;
    v_count := v_count + 1;
  end loop;

  if v_count <> cardinality(p_transaction_ids) then
    raise exception 'Sebagian penjualan sudah dikaitkan atau tidak ditemukan. Muat ulang halaman.';
  end if;

  perform set_config('app.legacy_import', '', true);
  perform set_config('app.legacy_link', '', true);
  return v_count;
end;
$$;

revoke all on function public.admin_link_legacy_marketing(uuid, bigint[]) from public, anon;
grant execute on function public.admin_link_legacy_marketing(uuid, bigint[]) to authenticated;
