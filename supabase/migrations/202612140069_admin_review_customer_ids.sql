-- Halaman Ulasan (Admin): nama penulis bisa dibuka ke data kliennya.
-- Hasil: { "<id ulasan>": <id klien> }. Ulasan tanpa data klien tidak muncul.
create or replace function public.admin_review_customer_ids(p_review_ids text[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if coalesce(public.current_app_role(), '') <> 'admin' then
    raise exception 'Hanya Admin yang dapat melihat data penulis ulasan.';
  end if;
  return coalesce((
    select jsonb_object_agg(r.id::text, c.id)
      from public.customer_reviews r
      join public.customers c on c.user_id = r.client_id
     where r.id::text = any(p_review_ids)
  ), '{}'::jsonb);
end;
$$;
revoke all on function public.admin_review_customer_ids(text[]) from public, anon;
grant execute on function public.admin_review_customer_ids(text[]) to authenticated;
