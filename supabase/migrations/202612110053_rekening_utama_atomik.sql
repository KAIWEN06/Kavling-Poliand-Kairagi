-- Rekening utama diganti dalam satu transaksi: tanda "utama" yang lama hanya
-- tercabut bila rekening baru benar-benar tersimpan.
-- Indeks unik bank_accounts_single_primary_idx tetap menjaga hanya ada satu.

create or replace function public.keep_single_primary_bank_account()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.bank_accounts
     set is_primary = false
   where is_primary and id is distinct from new.id;
  return new;
end;
$$;

-- Nama diawali "trg_" supaya jalan sesudah aaa_block_owner_writes.
drop trigger if exists trg_bank_accounts_single_primary on public.bank_accounts;
create trigger trg_bank_accounts_single_primary
  before insert or update of is_primary on public.bank_accounts
  for each row
  when (new.is_primary)
  execute function public.keep_single_primary_bank_account();
