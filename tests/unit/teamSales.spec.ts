import { describe, expect, it } from 'vitest'
import { memberSalesEntries } from '@/utils/teamSales'

const tx = (id: number, booking_date: string, marketing_id = 'a') => ({ id, booking_date, final_price: 1000, customers: { full_name: 'K', marketing_id }, lots: { lot_number: String(id) } })
const commission = (id: number, transaction: any, extra = {}) => ({ id, transaction, marketing_id: 'a', status: 'Paid', commission_type: 'Booking Fee', commission_rate: null, commission_amount: 500, ...extra })

describe('memberSalesEntries', () => {
  it('mengikuti tanggal pesan, bukan tanggal komisi dicatat', () => {
    const now = tx(1, '2026-12-05')
    const old = tx(2, '2026-06-10')
    const rows = memberSalesEntries('a', [now, old], [commission(1, now), commission(2, old), commission(3, now, { status: 'Cancelled' })], '2026-12-01', '2026-12-31')
    expect(rows.map((r) => r.id)).toEqual([1])
    expect(rows[0].commissions.map((c) => c.id)).toEqual([1])
  })

  it('tetap menampilkan komisi untuk klien yang sudah pindah pemasar', () => {
    const moved = tx(3, '2026-12-05', 'b')
    const rows = memberSalesEntries('a', [moved], [commission(4, moved)], '2026-12-01', '2026-12-31')
    expect(rows).toMatchObject([{ id: 3, counted: false, commissions: [{ amount: 500 }] }])
  })
})
