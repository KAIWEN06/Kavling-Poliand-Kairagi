-- Momen serah terima ikut dicatat pada ajakan ulasan.
-- Jalankan di Supabase SQL Editor. Aman diulang.
alter table public.review_prompt_states drop constraint if exists review_prompt_states_seen_check;
alter table public.review_prompt_states
  add constraint review_prompt_states_seen_check
  check (seen <@ array['booking_paid', 'survey_done', 'paid_off', 'handover']::text[]);
