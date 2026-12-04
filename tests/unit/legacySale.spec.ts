import { describe, expect, it } from 'vitest'
import { addMonths, emptyDraft, routineInstallments, summarize, validateDraft } from '@/utils/legacySale'

const draft = () => ({
  ...emptyDraft(), lot_id: 1, customer_id: 1, price: 100_000_000, down_payment: 20_000_000, plan_id: 1,
  months: 10, monthly_payment: 9_000_000, booking_date: '2025-01-10', first_due_date: '2025-01-31',
})

describe('legacySale', () => {
  it('menjepit tanggal ke akhir bulan', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28')
    expect(addMonths('2025-01-31', 2)).toBe('2025-03-31')
  })

  it('membuat cicilan rutin dan menghitung ringkasan', () => {
    const data = draft()
    data.payments = routineInstallments(data, 3, '2026-01-01')
    expect(data.payments.map((p) => p.date)).toEqual(['2025-01-31', '2025-02-28', '2025-03-31'])
    expect(summarize(data)).toMatchObject({ total: 110_000_000, paid: 27_000_000, paidInstallments: 3, nextDue: '2025-04-30' })
  })

  it('menolak cicilan tanpa DP, tanpa bukti, atau tidak pas', () => {
    const data = draft()
    data.payments = [{ date: '2025-02-01', category: 'Installment', amount: 5_000_000, method: 'Tunai', no_proof_reason: '' }]
    const errors = validateDraft(data, [false], '2026-01-01').join(' ')
    expect(errors).toContain('kelipatan')
    expect(errors).toContain('Uang muka belum lunas')
    expect(errors).toContain('alasan')
  })
})
