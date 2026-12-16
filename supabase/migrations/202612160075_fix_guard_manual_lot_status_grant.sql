-- Perbaikan 202612160074: trigger guard_manual_lot_status berjalan sebagai pemanggil
-- (SECURITY INVOKER), jadi peran authenticated harus boleh memanggil fungsi pembantu.
-- Tanpa ini setiap ubah status oleh admin gagal "permission denied for function".
--
-- Fungsi ini hanya mengembalikan true/false untuk satu id kaveling dan tidak
-- membuka data transaksi.
grant execute on function public._lot_has_active_transaction(bigint) to authenticated;
