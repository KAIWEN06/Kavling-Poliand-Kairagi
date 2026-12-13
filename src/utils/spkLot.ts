/**
 * Batas harga kaveling yang masuk akal untuk diajukan SPK. Di luar rentang ini
 * (termasuk 0 atau kosong) datanya dianggap belum benar.
 * Samakan dengan supabase/migrations/202612130060_spk_harga_wajar.sql.
 */
export const MIN_SPK_LOT_PRICE = 10_000_000
export const MAX_SPK_LOT_PRICE = 10_000_000_000

interface SpkLotLike {
  status?: string | null
  cash_price?: number | string | null
  promo_price?: number | string | null
}

/** Harga yang dipakai database (promo hanya bila lebih murah), atau null bila tidak wajar. */
export function spkLotPrice(lot: SpkLotLike): number | null {
  const cash = Number(lot.cash_price ?? 0)
  const promo = Number(lot.promo_price ?? 0)
  const price = promo > 0 && (cash <= 0 || promo < cash) ? promo : cash
  return Number.isSafeInteger(price) && price >= MIN_SPK_LOT_PRICE && price <= MAX_SPK_LOT_PRICE
    ? price
    : null
}

/** Boleh ditawarkan di pengajuan SPK: belum dipesan atau terjual, dan harganya wajar. */
export function isSpkLotSelectable(lot: SpkLotLike): boolean {
  const status = (lot.status ?? '').toLowerCase()
  return (status === 'available' || status === 'tersedia') && spkLotPrice(lot) !== null
}
