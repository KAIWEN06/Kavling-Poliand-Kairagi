-- Pencarian ulasan di panel Admin: nama klien, judul, dan isi ulasan.
-- Parameter baru p_search bersifat opsional; ringkasan jumlah per tab tidak ikut tersaring.
drop function if exists public.admin_list_reviews(text, integer, integer);

create or replace function public.admin_list_reviews(
  p_tab text default 'all',
  p_limit integer default 20,
  p_offset integer default 0,
  p_search text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_limit  integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
  v_term   text := nullif(btrim(coalesce(p_search, '')), '');
  v_like   text;
  v_total  integer;
  v_items  jsonb;
  v_counts jsonb;
begin
  if not public.is_review_admin() then
    raise exception 'ADMIN_ROLE_REQUIRED' using errcode = '42501';
  end if;

  if v_term is not null then
    v_like := '%' || replace(replace(replace(left(v_term, 80), '!', '!!'), '%', '!%'), '_', '!_') || '%';
  end if;

  select jsonb_build_object(
    'all',       count(*),
    'pending',   count(*) filter (where status = 'pending'),
    'published', count(*) filter (where status = 'approved'),
    'rejected',  count(*) filter (where status = 'rejected'),
    'reported',  count(*) filter (where report_count > 0)
  ) into v_counts
  from public.customer_reviews where deleted_at is null;

  select count(*) into v_total
  from public.customer_reviews r
  left join public.profiles p on p.id = r.client_id
  where r.deleted_at is null and (
      p_tab = 'all'
      or (p_tab = 'pending'   and r.status = 'pending')
      or (p_tab = 'published' and r.status = 'approved')
      or (p_tab = 'rejected'  and r.status = 'rejected')
      or (p_tab = 'reported'  and r.report_count > 0)
    )
    and (
      v_like is null
      or coalesce(p.full_name, '') ilike v_like escape '!'
      or coalesce(r.title, '')     ilike v_like escape '!'
      or coalesce(r.content, '')   ilike v_like escape '!'
    );

  select coalesce(jsonb_agg(x.item order by x.ord), '[]'::jsonb) into v_items
  from (
    select
      row_number() over (
        order by (r.status = 'pending') desc, r.needs_attention desc, r.created_at desc
      ) as ord,
      jsonb_build_object(
        'id', r.id,
        'client_name', coalesce(nullif(btrim(p.full_name), ''), 'Client PoliLand'),
        'client_avatar_url', p.avatar_url,
        'rating', r.rating,
        'title', r.title,
        'content', r.content,
        'photo_urls', r.photo_urls,
        'recommend', r.recommend,
        'status', r.status,
        'rejection_reason', r.rejection_reason,
        'needs_attention', r.needs_attention,
        'flag_reasons', r.flag_reasons,
        'approved_at', r.approved_at,
        'approved_by_name', ap.full_name,
        'helpful_count', r.helpful_count,
        'report_count', r.report_count,
        'created_at', r.created_at,
        'reports', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', rr.id,
            'reason', rr.reason,
            'details', rr.details,
            'status', rr.status,
            'reporter_name', coalesce(rp.full_name, 'Pengunjung'),
            'created_at', rr.created_at
          ) order by rr.created_at desc)
          from public.review_reports rr
          left join public.profiles rp on rp.id = rr.reporter_id
          where rr.review_id = r.id
        ), '[]'::jsonb),
        'history', coalesce((
          select jsonb_agg(jsonb_build_object(
            'action', l.action,
            'note', l.note,
            'admin_name', coalesce(lp.full_name, 'Admin'),
            'created_at', l.created_at
          ) order by l.created_at desc)
          from public.review_moderation_logs l
          left join public.profiles lp on lp.id = l.admin_id
          where l.review_id = r.id
        ), '[]'::jsonb)
      ) as item
    from public.customer_reviews r
    left join public.profiles p  on p.id  = r.client_id
    left join public.profiles ap on ap.id = r.approved_by
    where r.deleted_at is null and (
      p_tab = 'all'
      or (p_tab = 'pending'   and r.status = 'pending')
      or (p_tab = 'published' and r.status = 'approved')
      or (p_tab = 'rejected'  and r.status = 'rejected')
      or (p_tab = 'reported'  and r.report_count > 0)
    )
      and (
      v_like is null
      or coalesce(p.full_name, '') ilike v_like escape '!'
      or coalesce(r.title, '')     ilike v_like escape '!'
      or coalesce(r.content, '')   ilike v_like escape '!'
    )
    order by (r.status = 'pending') desc, r.needs_attention desc, r.created_at desc
    limit v_limit offset v_offset
  ) x;

  return jsonb_build_object('total', v_total, 'counts', v_counts, 'items', v_items);
end;
$function$;

revoke all on function public.admin_list_reviews(text, integer, integer, text) from public, anon;
grant execute on function public.admin_list_reviews(text, integer, integer, text) to authenticated;
