import { totalDue } from '@/composables/useFinanceCalculations'

const one = (value: any) => (Array.isArray(value) ? value[0] : value)

/**
 * Rincian satu pemasar: penjualan yang dipesan dalam periode beserta komisinya.
 * Saringannya sama dengan get_marketing_report (periode menurut tanggal pesan).
 * Komisi atas nama pemasar ini untuk klien yang kini dipegang orang lain tetap tampil.
 */
export function memberSalesEntries(memberId: string, transactions: any[], commissions: any[], from: string, to: string) {
  const inPeriod = (day: string) => day >= from && day <= to
  const entry = (id: number, tx: any, counted: boolean) => ({
    id,
    counted,
    lot: (one(tx.lots)?.lot_number ?? '-') as string,
    customer: (one(tx.customers)?.full_name ?? '-') as string,
    customerId: one(tx.customers)?.id as number | undefined,
    price: totalDue(tx),
    date: tx.booking_date as string,
    commissions: [] as Array<{ id: number; title: string; amount: number; formula: string; status: string }>,
  })

  const entries = new Map(
    transactions
      .filter((t) => one(t.customers)?.marketing_id === memberId && inPeriod(t.booking_date))
      .map((t) => [t.id as number, entry(t.id, t, true)]),
  )

  for (const c of commissions) {
    const tx = c.transaction
    if (c.marketing_id !== memberId || c.status === 'Cancelled' || !tx || !inPeriod(tx.booking_date)) continue
    if (!entries.has(tx.id)) entries.set(tx.id, entry(tx.id, tx, false))
    const booking = c.commission_type === 'Booking Fee'
    entries.get(tx.id)!.commissions.push({
      id: c.id,
      title: booking ? 'Komisi tanda jadi' : 'Komisi penjualan',
      amount: Number(c.commission_amount),
      formula: c.commission_rate == null
        ? 'Nominal tetap'
        : `${Number(c.commission_rate).toLocaleString('id-ID')}% dari ${booking ? 'tanda jadi' : 'harga kaveling'} Rp ${Number(c.base_amount).toLocaleString('id-ID')}`,
      status: c.status,
    })
  }

  return [...entries.values()].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
}
