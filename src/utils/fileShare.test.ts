import { describe, expect, it } from 'vitest'
import { whatsappNumber } from './fileShare'

describe('whatsappNumber', () => {
  it('menyeragamkan nomor Indonesia ke format 62', () => {
    expect(whatsappNumber('0812-3456-7890')).toBe('6281234567890')
    expect(whatsappNumber('+62 812 3456 7890')).toBe('6281234567890')
    expect(whatsappNumber('81234567890')).toBe('6281234567890')
    expect(whatsappNumber('6281234567890')).toBe('6281234567890')
  })
  it('menolak nomor kosong atau pendek', () => {
    expect(whatsappNumber('')).toBe('')
    expect(whatsappNumber(null)).toBe('')
    expect(whatsappNumber('0812')).toBe('')
  })
})
