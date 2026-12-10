/**
 * Titik ribuan pada isian nominal, supaya jumlah nol mudah diperiksa.
 * Pasang data-input="free" pada input agar inputGuard tidak membuang titiknya
 * lebih dulu (posisi kursor jadi meleset).
 */

/** "11654625" atau 11654625 -> "11.654.625". Kosong tetap kosong. */
export function groupDigits(value: string | number | null | undefined): string {
  return String(value ?? '').replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Tulis ulang isi input dengan titik tanpa memindahkan kursor; kembalikan angkanya saja. */
export function readRupiahInput(event: Event): string {
  const input = event.target as HTMLInputElement
  const caret = input.selectionStart ?? input.value.length
  let digitsBefore = input.value.slice(0, caret).replace(/\D/g, '').length
  const digits = input.value.replace(/\D/g, '').slice(0, 13)

  input.value = groupDigits(digits)
  let next = 0
  while (next < input.value.length && digitsBefore > 0) {
    if (input.value[next] !== '.') digitsBefore -= 1
    next += 1
  }
  input.setSelectionRange(next, next)
  return digits
}

/**
 * Isian harga yang juga menerima singkatan ("300jt", "1,5 m"). Titik hanya
 * dipasang bila isinya angka saja dan sudah ribuan, jadi "1.5" tidak berubah.
 */
export function readPriceText(event: Event): string {
  const input = event.target as HTMLInputElement
  if (/^[\d.]+$/.test(input.value) && input.value.replace(/\./g, '').length >= 4) readRupiahInput(event)
  return input.value
}
