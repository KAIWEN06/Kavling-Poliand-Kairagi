import { describe, expect, it } from 'vitest'
import { buildPenaltyRows } from '@/utils/penalty'

const schedule = { id: 1, installment_number: 1, due_date: '2026-12-03', due_date_official: true, status: 'Pending' }

describe('buildPenaltyRows', () => {
  it('memperkirakan denda cicilan yang lewat jatuh tempo', () => {
    expect(buildPenaltyRows([schedule], '2026-12-13')[0]).toMatchObject({ days: 10, amount: 200_000, state: 'estimate' })
  })

  it('tidak mendenda cicilan tepat waktu, lunas, atau menunggu PPJB', () => {
    expect(buildPenaltyRows([schedule], '2026-12-03')).toEqual([])
    expect(buildPenaltyRows([{ ...schedule, status: 'Paid' }], '2026-12-13')).toEqual([])
    expect(buildPenaltyRows([{ ...schedule, due_date_official: false }], '2026-12-13')).toEqual([])
  })

  it('mengutamakan denda yang sudah tercatat di database', () => {
    const record = { days_late: 5, amount: 100_000, status: 'Pending', valid_transfer_date: '2026-12-08' }
    expect(buildPenaltyRows([{ ...schedule, status: 'Paid', installment_penalties: record }], '2026-12-13')[0])
      .toMatchObject({ days: 5, amount: 100_000, paidDate: '2026-12-08', state: 'unpaid' })
  })
})

describe('denda setelah pembayaran dibatalkan', () => {
  it('dihitung ulang dari tanggal transfer baru', () => {
    const record = { days_late: 5, amount: 100_000, status: 'Pending', valid_transfer_date: '2026-12-08' }
    expect(buildPenaltyRows([{ ...schedule, installment_penalties: record }], '2026-12-06')[0])
      .toMatchObject({ days: 3, amount: 60_000, state: 'estimate' })
  })
})
