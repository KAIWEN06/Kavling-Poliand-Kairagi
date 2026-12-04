-- Menyeragamkan pesan dari database: "Booking Fee" -> "tanda jadi", "refund" -> "pengembalian".
-- Hanya teks di dalam fungsi yang diganti. Nilai data ('Booking Fee', 'Booking Fee Refund',
-- status 'Pending Refund', dll.) tidak disentuh. Catatan dan jurnal lama tetap apa adanya.
-- Jalankan setelah 202612040047. Aman diulang.

do $migrasi$
declare
  v_pairs constant text[][] := array[
    ['Booking Fee hanya dapat dikembalikan setelah SPK ditolak dan tidak ada pembelian yang masih berjalan.',
     'Tanda jadi hanya dapat dikembalikan setelah SPK ditolak dan tidak ada pembelian yang masih berjalan.'],
    ['Booking Fee ini sedang dipakai pada SPK lain, jadi tidak dapat dikembalikan.',
     'Tanda jadi ini sedang dipakai pada SPK lain, jadi tidak dapat dikembalikan.'],
    ['Booking Fee ini sudah dikembalikan atau dibatalkan, jadi tidak dapat dipakai untuk SPK lain.',
     'Tanda jadi ini sudah dikembalikan atau dibatalkan, jadi tidak dapat dipakai untuk SPK lain.'],
    ['Booking Fee ini sudah dipakai pada SPK lain, jadi tidak dapat dikembalikan.',
     'Tanda jadi ini sudah dipakai pada SPK lain, jadi tidak dapat dikembalikan.'],
    ['Booking Fee ini sudah masuk alur pengembalian dana. Catat transfernya lewat pengembalian, bukan pembatalan pembayaran.',
     'Tanda jadi ini sudah masuk alur pengembalian dana. Catat transfernya lewat pengembalian, bukan pembatalan pembayaran.'],
    ['Booking Fee terverifikasi belum mencukupi. Dibutuhkan: %, Terverifikasi: %',
     'Tanda jadi yang terverifikasi belum cukup. Dibutuhkan: %, Terverifikasi: %'],
    ['Pembayaran Booking Fee tidak ditemukan.',
     'Pembayaran tanda jadi tidak ditemukan.'],
    ['Penerimaan Booking Fee belum tercatat di buku kas.',
     'Penerimaan tanda jadi belum tercatat di buku kas.'],
    ['Nominal refund harus sama dengan Booking Fee yang diterima.',
     'Nominal pengembalian harus sama dengan tanda jadi yang diterima.'],
    ['Refund hanya dapat dicatat setelah Booking Fee diterima dan diverifikasi.',
     'Pengembalian hanya dapat dicatat setelah tanda jadi diterima dan diverifikasi.'],
    ['Refund ini sudah memiliki transaksi buku kas.',
     'Pengembalian ini sudah tercatat di buku kas.'],
    ['Refund ini sudah pernah dibayarkan atau tidak lagi menunggu transfer.',
     'Pengembalian ini sudah dibayarkan atau tidak lagi menunggu transfer.'],
    ['Waktu transfer refund tidak boleh mendahului verifikasi pembayaran.',
     'Waktu transfer pengembalian tidak boleh mendahului verifikasi pembayaran.'],
    ['Jurnal refund #% sudah ada tetapi tidak sesuai atau tidak seimbang.',
     'Jurnal pengembalian #% sudah ada tetapi tidak sesuai atau tidak seimbang.'],
    ['Transaksi buku kas refund #% sudah ada tetapi nilainya tidak sesuai.',
     'Catatan buku kas pengembalian #% sudah ada tetapi nilainya tidak sesuai.'],
    ['Tanggal booking wajib diisi dan tidak boleh setelah hari ini.',
     'Tanggal pemesanan wajib diisi dan tidak boleh setelah hari ini.'],
    -- keterangan baru yang tampil di buku kas dan komisi
    ['Pengembalian Booking Fee #',
     'Pengembalian tanda jadi #'],
    [': 50% dari Booking Fee, cair saat pembayaran kavling (di luar Booking Fee) mencapai 50%.',
     ': 50% dari tanda jadi, cair saat pembayaran kaveling (di luar tanda jadi) mencapai 50%.']
  ];
  v_fn record;
  v_def text;
  v_new text;
  v_count int := 0;
begin
  for v_fn in
    select p.oid, p.oid::regprocedure as nama
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_language l on l.oid = p.prolang
    where n.nspname in ('public', 'private')
      and p.prokind in ('f', 'p')
      and l.lanname in ('plpgsql', 'sql')
  loop
    v_def := pg_get_functiondef(v_fn.oid);
    v_new := v_def;
    for i in 1 .. array_length(v_pairs, 1) loop
      v_new := replace(v_new, v_pairs[i][1], v_pairs[i][2]);
    end loop;
    if v_new <> v_def then
      execute v_new; -- create or replace: hak akses dan trigger tetap
      v_count := v_count + 1;
      raise notice 'Pesan diperbarui: %', v_fn.nama;
    end if;
  end loop;
  raise notice '% fungsi diperbarui.', v_count;
end
$migrasi$;
