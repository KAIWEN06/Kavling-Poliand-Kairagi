-- Rencana uang muka pada minat klien: null = belum pasti, false = langsung cicil, true = pakai uang muka.
alter table public.customer_interests
  add column if not exists use_down_payment boolean;
