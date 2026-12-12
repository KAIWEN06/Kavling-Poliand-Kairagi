-- Alasan wajib saat jadwal survei yang sudah dikonfirmasi dibatalkan.
-- Disimpan di kolom survey_requests.rejection_reason (dipakai untuk status rejected dan cancelled).

create or replace function public.admin_update_survey_request_status(p_request_id uuid, p_status text, p_rejection_reason text default null)
returns void
language plpgsql
security definer
set search_path to 'public', 'auth'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_old_status text;
  v_reason text;
begin
  if v_user_id is null then
    raise exception 'AUTHENTICATION_REQUIRED' using errcode = '28000';
  end if;

  select lower(trim(coalesce(role, '')))
    into v_role
  from public.profiles
  where id = v_user_id;

  if v_role not in ('admin', 'owner', 'kepala_bagian', 'kepala bagian', 'kepala-bagian') then
    raise exception 'ADMIN_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if p_status not in ('confirmed', 'rejected', 'cancelled', 'completed') then
    raise exception 'INVALID_SURVEY_STATUS' using errcode = '22023';
  end if;

  v_reason := nullif(left(trim(coalesce(p_rejection_reason, '')), 500), '');
  if p_status = 'rejected' and v_reason is null then
    raise exception 'REJECTION_REASON_REQUIRED' using errcode = '22023';
  end if;

  select status into v_old_status
  from public.survey_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'SURVEY_REQUEST_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_old_status = p_status then
    return;
  end if;

  if not (
    (v_old_status = 'pending' and p_status in ('confirmed', 'rejected', 'cancelled'))
    or (v_old_status = 'confirmed' and p_status in ('completed', 'cancelled'))
  ) then
    raise exception 'INVALID_SURVEY_STATUS_TRANSITION: % -> %', v_old_status, p_status
      using errcode = '22023';
  end if;

  if v_old_status = 'confirmed' and p_status = 'cancelled' and v_reason is null then
    raise exception 'CANCELLATION_REASON_REQUIRED' using errcode = '22023';
  end if;

  update public.survey_requests
  set
    status = p_status,
    rejection_reason = case when p_status in ('rejected', 'cancelled') then v_reason else null end,
    updated_at = now()
  where id = p_request_id;
end;
$function$;

-- Sertakan alasan di notifikasi pembatalan.
create or replace function public.trg_notify_survey_request()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_lot text;
  v_name text;
  v_owner uuid;
  v_when text;
  v_body text;
  v_data jsonb;
  v_key text;
  v_reason text;
  v_actor uuid := (select auth.uid());
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  select l.lot_number into v_lot from public.lots l where l.id = new.lot_id;
  select c.full_name, c.marketing_id into v_name, v_owner
    from public.customers c where c.user_id = new.client_id limit 1;

  v_when := to_char(new.scheduled_at at time zone 'Asia/Makassar', 'DD-MM-YYYY HH24:MI') || ' WITA';
  v_body := 'Kavling ' || coalesce(v_lot, '-') || ' · ' || v_when;
  v_reason := coalesce(' · Alasan: ' || nullif(new.rejection_reason, ''), '');
  v_data := jsonb_build_object(
    'survey_id', new.id, 'lot_id', new.lot_id, 'scheduled_at', new.scheduled_at,
    'customer_id', (select c.id from public.customers c where c.user_id = new.client_id limit 1)
  );
  v_key := 'survey:' || new.id || ':' || new.status;

  if tg_op = 'INSERT' then
    perform public._notify_role('admin', 'survey', 'survey_requested', 'high', 'Jadwal survei baru',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
    perform public._notify(v_owner, 'survey', 'survey_requested', 'normal', 'Client menjadwalkan survei',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
    perform public._notify_role('marketing_head', 'survey', 'survey_requested', 'low', 'Survei baru di tim',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
    perform public._notify(new.client_id, 'survey', 'survey_requested', 'normal', 'Pengajuan survei terkirim',
      v_body || ' · menunggu konfirmasi Admin', v_data, v_key, v_actor);
  elsif new.status = 'confirmed' then
    perform public._notify(new.client_id, 'survey', 'survey_confirmed', 'high', 'Jadwal survei dikonfirmasi',
      v_body, v_data, v_key, v_actor);
    perform public._notify(v_owner, 'survey', 'survey_confirmed', 'normal', 'Survei client dikonfirmasi',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
  elsif new.status = 'rejected' then
    perform public._notify(new.client_id, 'survey', 'survey_rejected', 'high', 'Jadwal survei ditolak',
      v_body || v_reason, v_data, v_key, v_actor);
    perform public._notify(v_owner, 'survey', 'survey_rejected', 'normal', 'Survei client ditolak',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
  elsif new.status = 'cancelled' then
    perform public._notify_role('admin', 'survey', 'survey_cancelled', 'normal', 'Jadwal survei dibatalkan',
      coalesce(v_name, 'Client') || ' · ' || v_body || v_reason, v_data, v_key, v_actor);
    perform public._notify(new.client_id, 'survey', 'survey_cancelled', 'normal', 'Jadwal survei dibatalkan',
      v_body || v_reason, v_data, v_key, v_actor);
    perform public._notify(v_owner, 'survey', 'survey_cancelled', 'normal', 'Survei client dibatalkan',
      coalesce(v_name, 'Client') || ' · ' || v_body || v_reason, v_data, v_key, v_actor);
  elsif new.status = 'completed' then
    perform public._notify(new.client_id, 'survey', 'survey_completed', 'normal', 'Survei selesai',
      v_body || ' · hubungi kami bila Anda tertarik melanjutkan', v_data, v_key, v_actor);
    perform public._notify(v_owner, 'survey', 'survey_completed', 'normal', 'Survei client selesai',
      coalesce(v_name, 'Client') || ' · ' || v_body, v_data, v_key, v_actor);
  end if;
  return new;
end;
$function$;
