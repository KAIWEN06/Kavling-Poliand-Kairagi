/**
 * Update/delete yang ditolak RLS tidak mengembalikan error, hanya nol baris.
 * Panggil dengan hasil `.select('id')` supaya tidak tampil seolah berhasil.
 */
export function ensureAffected(rows: unknown[] | null | undefined, message: string): void {
  if (!rows?.length) throw new Error(message)
}

/** Untuk simpan yang disaring `.eq('updated_at', versi)`: nol baris berarti datanya sudah berubah. */
export const STALE_MESSAGE =
  'Belum tersimpan karena data ini baru saja diubah di tempat lain. Tutup formulir, buka lagi, lalu ulangi perubahan.'
