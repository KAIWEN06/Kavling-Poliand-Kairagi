import { describe, expect, it } from 'vitest'
import { terbilangRupiah } from './terbilang'

describe('terbilangRupiah', () => {
  it('mengeja nominal umum', () => {
    expect(terbilangRupiah(25_000_000)).toBe('Dua Puluh Lima Juta Rupiah')
    expect(terbilangRupiah(1_000_000)).toBe('Satu Juta Rupiah')
    expect(terbilangRupiah(1_500_000)).toBe('Satu Juta Lima Ratus Ribu Rupiah')
    expect(terbilangRupiah(111_111)).toBe('Seratus Sebelas Ribu Seratus Sebelas Rupiah')
    expect(terbilangRupiah(2_000)).toBe('Dua Ribu Rupiah')
    expect(terbilangRupiah(100_000_000)).toBe('Seratus Juta Rupiah')
    expect(terbilangRupiah(0)).toBe('Nol Rupiah')
  })
})
