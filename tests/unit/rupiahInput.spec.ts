// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { groupDigits, readPriceText, readRupiahInput } from '@/utils/rupiahInput'

const typed = (value: string, caret = value.length) => {
  const input = document.createElement('input')
  input.value = value
  input.setSelectionRange(caret, caret)
  return { input, event: { target: input } as unknown as Event }
}

describe('rupiahInput', () => {
  it('memberi titik ribuan', () => {
    expect(groupDigits('11654625')).toBe('11.654.625')
    expect(groupDigits(null)).toBe('')
  })

  it('mengembalikan angka polos dan menjaga kursor di tengah', () => {
    const { input, event } = typed('19.000', 2) // menyisipkan 9 setelah angka pertama
    expect(readRupiahInput(event)).toBe('19000')
    expect(input.value).toBe('19.000')
    expect(input.selectionStart).toBe(2)
  })

  it('membiarkan singkatan harga', () => {
    for (const text of ['300jt', '1.5', '1,5 m']) expect(readPriceText(typed(text).event)).toBe(text)
    expect(readPriceText(typed('300000000').event)).toBe('300.000.000')
  })
})
