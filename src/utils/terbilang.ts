const SATUAN = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas']

function ejaan(n: number): string {
  if (n < 12) return SATUAN[n]
  if (n < 20) return `${SATUAN[n - 10]} belas`
  if (n < 100) return `${SATUAN[Math.floor(n / 10)]} puluh ${ejaan(n % 10)}`
  if (n < 200) return `seratus ${ejaan(n - 100)}`
  if (n < 1000) return `${SATUAN[Math.floor(n / 100)]} ratus ${ejaan(n % 100)}`
  if (n < 2000) return `seribu ${ejaan(n - 1000)}`
  if (n < 1e6) return `${ejaan(Math.floor(n / 1000))} ribu ${ejaan(n % 1000)}`
  if (n < 1e9) return `${ejaan(Math.floor(n / 1e6))} juta ${ejaan(n % 1e6)}`
  if (n < 1e12) return `${ejaan(Math.floor(n / 1e9))} miliar ${ejaan(n % 1e9)}`
  return `${ejaan(Math.floor(n / 1e12))} triliun ${ejaan(n % 1e12)}`
}

/** 25000000 menjadi "Dua Puluh Lima Juta Rupiah". Pecahan dibulatkan ke rupiah. */
export function terbilangRupiah(value: number): string {
  const amount = Math.max(0, Math.round(Number(value) || 0))
  if (amount === 0) return 'Nol Rupiah'
  const words = ejaan(amount).replace(/\s+/g, ' ').trim()
  return `${words.replace(/\b\p{L}/gu, (c) => c.toUpperCase())} Rupiah`
}
