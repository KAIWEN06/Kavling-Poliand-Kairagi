-- Melengkapi penjualan data lama yang sudah tersimpan: tambah pembayaran
-- (tanda jadi, uang muka, cicilan) dan komisi yang sudah dibayar di luar sistem.
-- Data identitas (kaveling, pembeli, harga, jadwal) tidak diubah.
begin;

create or replace function public.admin_add_legacy_entries(p_transaction_id bigint, p_data jsonb)
returns void
language plpgsql security definer set search_path = 'public' as $$
declare
  v_admin uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Makassar')::date;
  v_sale public.legacy_sales%rowtype;
  v_tx public.lot_transactions%rowtype;
  v_spk public.spk_requests%rowtype;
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
  v_marketing_name text;
begin
  if v_admin is null or not exists (
    select 1 from public.profiles where id = v_admin and role = 'admin'
  ) then
    raise exception 'Hanya Admin yang dapat melengkapi data lama.';
  end if;

  select * into v_sale from public.legacy_sales where transaction_id = p_transaction_id;
  if not found then raise exception 'Transaksi ini bukan data lama.'; end if;
  select * into v_tx from public.lot_transactions where id = p_transaction_id for update;
  select * into v_spk from public.spk_requests where transaction_id = p_transaction_id order by id limit 1;

  perform set_config('app.legacy_import', 'on', true);

  -- Pembayaran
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
    if v_category in ('Booking', 'Down Payment') and exists (
      select 1 from public.payments
       where transaction_id = p_transaction_id and payment_category = v_category
         and status in ('Pending', 'Confirmed')
    ) then
      raise exception '% sudah tercatat pada penjualan ini.',
        case v_category when 'Booking' then 'Tanda jadi' else 'Uang muka' end;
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
      v_tx.customer_id, v_tx.lot_id, p_transaction_id, v_spk.id, v_date, v_amount,
      coalesce(nullif(btrim(v_item->>'method'), ''), 'Transfer Bank'),
      v_category, v_proof, v_note, 'Pending'
    ) returning id into v_payment;

    if v_category = 'Installment' then
      v_left := v_amount;
      for v_row in
        select s.id, s.amount - coalesce(sum(a.allocated_amount), 0) as due
          from public.installment_schedules s
          left join public.payment_allocations a on a.installment_schedule_id = s.id
         where s.transaction_id = p_transaction_id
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

    update public.payments
       set status = 'Confirmed', verified_by = v_admin,
           verified_at = (v_date + time '12:00') at time zone 'Asia/Makassar'
     where id = v_payment;
  end loop;

  perform public.sync_installment_schedule_status(id)
     from public.installment_schedules where transaction_id = p_transaction_id;

  -- Denda yang sudah dibayar.
  for v_item in select value from jsonb_array_elements(coalesce(p_data->'penalties', '[]'::jsonb))
  loop
    v_date := (v_item->>'paid_date')::date;
    v_amount := (v_item->>'amount')::bigint;
    if v_date is null or v_date > v_today then raise exception 'Tanggal bayar denda tidak valid.'; end if;
    if coalesce(v_amount, 0) <= 0 or v_amount > 1800000 then
      raise exception 'Nominal denda harus antara 1 dan 1.800.000 per cicilan.';
    end if;

    v_id := null;
    insert into public.installment_penalties (
      installment_schedule_id, valid_transfer_date, days_late, amount, status, closed_at
    )
    select s.id, v_date,
           coalesce((v_item->>'days_late')::integer, greatest(v_date - s.due_date, 0)),
           v_amount, 'Paid', v_date
      from public.installment_schedules s
     where s.transaction_id = p_transaction_id and s.installment_number = (v_item->>'installment_number')::integer
    returning id into v_id;
    if v_id is null then raise exception 'Nomor cicilan pada denda tidak ditemukan.'; end if;

    perform public._post_legacy_ledger('inflow', 'Denda Keterlambatan', v_amount,
      'installment_penalties', v_id, v_date, '2190', 'Denda cicilan (data lama) #' || v_id);
  end loop;

  -- Komisi yang sudah dibayar di luar sistem.
  v_marketing_name := v_sale.marketing_name;
  for v_item in select value from jsonb_array_elements(coalesce(p_data->'commissions', '[]'::jsonb))
  loop
    v_date := (v_item->>'paid_date')::date;
    v_amount := (v_item->>'amount')::bigint;
    v_category := v_item->>'type';
    v_proof := nullif(btrim(v_item->>'proof_path'), '');
    v_note := concat_ws(' · ', 'Data lama', nullif(btrim(v_item->>'note'), ''));
    if v_category is null or v_category not in ('Booking Fee', 'Sales') then
      raise exception 'Jenis komisi tidak dikenali.';
    end if;
    if v_date is null or v_date > v_today then raise exception 'Tanggal bayar komisi tidak valid.'; end if;
    if coalesce(v_amount, 0) <= 0 then raise exception 'Nominal komisi harus lebih dari nol.'; end if;

    if v_spk.marketing_id is not null then
      if exists (select 1 from public.marketing_commissions
                  where transaction_id = p_transaction_id and commission_type = v_category) then
        raise exception 'Komisi % sudah tercatat pada penjualan ini.',
          case v_category when 'Booking Fee' then 'tanda jadi' else 'penjualan' end;
      end if;
      insert into public.marketing_commissions (
        transaction_id, marketing_id, commission_type, base_amount, commission_amount,
        status, paid_at, paid_by, proof_path, notes, release_date
      ) values (
        p_transaction_id, v_spk.marketing_id, v_category,
        case when v_category = 'Booking Fee' then coalesce(v_spk.booking_fee_snapshot, 1000000) else v_tx.final_price end,
        v_amount, 'Paid', (v_date + time '12:00') at time zone 'Asia/Makassar', v_admin,
        v_proof, v_note, v_date
      ) returning id into v_id;
      perform public._post_legacy_ledger('outflow', 'Komisi Marketing', v_amount,
        'marketing_commissions', v_id, v_date, '5110', 'Komisi Marketing (data lama) #' || v_id);
    else
      if v_marketing_name is null then raise exception 'Penjualan ini tidak punya nama marketing untuk komisi.'; end if;
      if exists (select 1 from public.legacy_commissions
                  where transaction_id = p_transaction_id and commission_type = v_category) then
        raise exception 'Komisi % sudah tercatat pada penjualan ini.',
          case v_category when 'Booking Fee' then 'tanda jadi' else 'penjualan' end;
      end if;
      insert into public.legacy_commissions (
        transaction_id, marketing_name, commission_type, amount, paid_date, proof_path, note
      ) values (p_transaction_id, v_marketing_name, v_category, v_amount, v_date, v_proof, v_note)
      returning id into v_id;
      perform public._post_legacy_ledger('outflow', 'Komisi Marketing', v_amount,
        'legacy_commissions', v_id, v_date, '5110', 'Komisi ' || v_marketing_name || ' (data lama) #' || v_id);
    end if;
  end loop;

  perform set_config('app.legacy_import', '', true);
end;
$$;

revoke all on function public.admin_add_legacy_entries(bigint, jsonb) from public, anon;
grant execute on function public.admin_add_legacy_entries(bigint, jsonb) to authenticated;

commit;
