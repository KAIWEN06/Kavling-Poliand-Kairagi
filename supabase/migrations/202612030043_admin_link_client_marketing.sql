-- Admin menghubungkan klien yang daftar sendiri ke pemasar.
-- Komisi mengikuti: SPK klien diberi marketing_id, dan SPK yang sudah disetujui
-- dibuatkan komisinya. Aman dijalankan ulang.
begin;

create or replace function public.admin_link_customer_marketing(p_customer_id bigint, p_marketing_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_customer public.customers%rowtype;
  v_spk record;
begin
  if public.current_app_role() is distinct from 'admin' then
    raise exception 'Hanya Admin yang dapat menghubungkan klien ke pemasar.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = p_marketing_id and role = 'marketing') then
    raise exception 'Pilih akun pemasar.';
  end if;

  select * into v_customer from public.customers where id = p_customer_id for update;
  if not found then raise exception 'Klien tidak ditemukan.'; end if;
  if v_customer.registration_source <> 'Client' then
    raise exception 'Hanya klien yang daftar sendiri yang dapat dihubungkan di sini.';
  end if;
  if v_customer.marketing_id is not null then
    raise exception 'Klien ini sudah terhubung dengan pemasar.';
  end if;

  perform set_config('app.ownership_change_reason', 'Dihubungkan Admin', true);
  update public.customers set marketing_id = p_marketing_id, updated_at = now() where id = p_customer_id;

  update public.spk_requests set marketing_id = p_marketing_id
   where customer_id = p_customer_id and marketing_id is null;

  -- SPK yang sudah disetujui tidak memicu trigger komisi lagi, jadi dibuat di sini.
  for v_spk in
    select s.spk_number, s.transaction_id, coalesce(s.booking_fee_snapshot, 1000000) as base
      from public.spk_requests s
      join public.lot_transactions t on t.id = s.transaction_id
     where s.customer_id = p_customer_id and s.marketing_id = p_marketing_id
       and s.status = 'Approved' and t.status <> 'Cancelled'
  loop
    insert into public.marketing_commissions (
      transaction_id, marketing_id, commission_type, base_amount,
      commission_rate, commission_amount, release_threshold_percent, status, notes
    ) values (
      v_spk.transaction_id, p_marketing_id, 'Booking Fee', v_spk.base,
      50, round(v_spk.base * 50 / 100.0), 50, 'Pending',
      'Komisi SPK ' || v_spk.spk_number || ': 50% dari Booking Fee, cair saat pembayaran kavling (di luar Booking Fee) mencapai 50%.'
    )
    on conflict (transaction_id, commission_type) do nothing;

    perform public.refresh_marketing_commission_eligibility(v_spk.transaction_id);
  end loop;
end;
$$;

revoke all on function public.admin_link_customer_marketing(bigint, uuid) from public, anon;
grant execute on function public.admin_link_customer_marketing(bigint, uuid) to authenticated;

-- SPK yang dibuat Admin untuk klien berpemasar juga harus menghasilkan komisi.
create or replace function public.trg_normalize_spk_marketing()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- SPK dari klien selalu mengikuti penanggung jawab klien; sumber lain hanya bila kosong.
  if new.submission_source = 'Client' or new.marketing_id is null then
    select c.marketing_id into new.marketing_id
    from public.customers c where c.id = new.customer_id;
  end if;

  if new.marketing_id is not null and not exists (
    select 1 from public.profiles p
    where p.id = new.marketing_id and p.role in ('marketing', 'marketing_head')
  ) then
    new.marketing_id := null;
  end if;
  return new;
end;
$$;

-- Pemberitahuan ke pemasar dan ke klien.
create or replace function public.trg_notify_customer_reassigned()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_stamp text := floor(extract(epoch from now()))::bigint::text;
  v_marketer text;
begin
  if new.marketing_id is not null and new.marketing_id is distinct from old.marketing_id then
    perform public._notify(new.marketing_id, 'client', 'customer_assigned', 'normal', 'Klien terhubung kepada Anda',
      coalesce(nullif(btrim(new.full_name), ''), 'Klien'),
      jsonb_build_object('customer_id', new.id),
      'customer:' || new.id || ':assigned:' || new.marketing_id || ':' || v_stamp,
      (select auth.uid()));

    select nullif(btrim(p.full_name), '') into v_marketer from public.profiles p where p.id = new.marketing_id;
    perform public._notify(new.user_id, 'client', 'marketing_linked', 'normal', 'Anda terhubung dengan pemasar',
      coalesce(v_marketer, 'Tim pemasaran') || ' mendampingi pembelian Anda.',
      jsonb_build_object('customer_id', new.id),
      'customer:' || new.id || ':linked:' || new.marketing_id || ':' || v_stamp,
      (select auth.uid()));
  end if;
  return new;
end;
$$;

-- Nama pemasar untuk klien (klien tidak boleh membaca profiles orang lain).
create or replace function public.get_my_marketing()
returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.full_name,
    'linked_at', (select max(h.created_at) from public.customer_ownership_history h
                   where h.customer_id = c.id and h.new_marketing_id = c.marketing_id))
  from public.customers c
  join public.profiles p on p.id = c.marketing_id
  where c.user_id = (select auth.uid())
  limit 1
$$;

revoke all on function public.get_my_marketing() from public, anon;
grant execute on function public.get_my_marketing() to authenticated;

-- Riwayat di Beranda pemasar: tambah peristiwa "klien terhubung".
-- Disisipkan ke definisi yang sedang berjalan agar bagian lain tetap sama.
do $migration$
declare
  v_def text := pg_get_functiondef('public.get_marketing_activity(uuid,integer)'::regprocedure);
  v_new constant text := $new$events as (
    select 'link' as kind, oh.created_at as occurred_at, oh.customer_id, cust.full_name as customer_name,
           oh.changed_by as actor_id, 'Klien terhubung kepada pemasar' as title, null::text as body
    from public.customer_ownership_history oh
    join cust on cust.id = oh.customer_id and cust.marketing_id = oh.new_marketing_id
    union all
    select 'crm', $new$;
begin
  if position('customer_ownership_history' in v_def) > 0 then
    raise notice 'get_marketing_activity sudah memuat riwayat tautan.';
    return;
  end if;
  if v_def !~ 'events as \(\s+select ''crm'' as kind, ' then
    raise exception 'Isi get_marketing_activity berbeda dari perkiraan. Migrasi dibatalkan.';
  end if;
  execute regexp_replace(v_def, 'events as \(\s+select ''crm'' as kind, ', v_new);
end
$migration$;

commit;
