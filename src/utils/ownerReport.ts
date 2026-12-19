/**
 * Perhitungan panel Owner: seluruh perusahaan, termasuk klien tanpa pemasar.
 * RPC get_marketing_report hanya menghitung klien milik tim pemasaran, jadi angka perusahaan
 * dihitung di sini dengan definisi yang sama:
 * - penjualan = transaksi yang tidak dibatalkan, menurut booking_date;
 * - lunas = sisa tagihan 0, sama dengan Keuangan Admin; sisanya belum lunas;
 * - nilai = total tagihan, termasuk margin cicilan;
 * - sisa tagihan = calculateFinanceBalance, sama dengan Keuangan Admin.
 */
import type { PaymentInstallmentInfo } from '@/services/Finance/paymentInstallmentInfo'
import { describePurchasePayment, formatInstallmentRange } from '@/utils/installmentFormat'
import { calculateFinanceBalance } from '@/composables/useFinanceCalculations'
import type { FinanceCustomerRecord, FinancePaymentRecord, FinanceTransactionRecord } from '@/types/finance'

export interface OwnerSale {
  id: number
  customerId: number
  customerName: string
  lotNumber: string
  block: string
  status: string
  paymentType: string
  /** YYYY-MM-DD */
  date: string
  contractValue: number
  paid: number
  remaining: number
  /** "Sudah bayar cicilan ke-3 dari 12", "Cicilan lunas", atau "Tunai, lunas". */
  installmentStatus: string
}

export interface OwnerPaymentRow {
  id: number
  customerId: number
  customerName: string
  lotNumber: string
  category: string
  /** "Cicilan ke-2 dari 12"; kosong untuk pembayaran selain cicilan. */
  installmentLabel: string
  status: string
  amount: number
  /** YYYY-MM-DD */
  date: string
  /** Waktu lengkap untuk urutan aktivitas. */
  occurredAt: string
}

export interface DateRange {
  from: string
  to: string
}

const one = <T>(value: T | T[] | null | undefined): T | null =>
  Array.isArray(value) ? value[0] ?? null : value ?? null

export const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export function periodName(year: number, month = 0): string {
  return month ? `${MONTH_NAMES[month - 1]} ${year}` : `Tahun ${year}`
}

/** Pembeli unik dari sekumpulan penjualan; satu orang dengan dua kaveling dihitung sekali. */
export function buyersOfSales<T extends { id: number | string }>(sales: Array<{ customerId: number }>, clients: T[]): T[] {
  const ids = new Set(sales.map((sale) => sale.customerId))
  return clients.filter((client) => ids.has(Number(client.id)))
}

export function purchasePlanLabel(method?: string | null, months?: number | null): string {
  if (method === 'Cash') return 'Tunai'
  if (method === 'Installment') return months ? `Cicilan ${months} bulan` : 'Cicilan'
  return 'Belum dipilih'
}

export function isPendingSpk(status?: string | null): boolean {
  return status === 'Submitted' || status === 'Under Review'
}

export function inRange(day: string, range: DateRange): boolean {
  return Boolean(day) && day >= range.from && day <= range.to
}

/** Pembayaran milik satu transaksi, dengan aturan pencocokan yang sama seperti Keuangan Admin. */
function paymentsOf(customer: FinanceCustomerRecord, transaction: FinanceTransactionRecord): FinancePaymentRecord[] {
  return (customer.payments ?? []).filter((payment) =>
    payment.transaction_id
      ? String(payment.transaction_id) === String(transaction.id)
      : !payment.spk_request_id && String(payment.lot_id) === String(transaction.lot_id),
  )
}

export function buildSales(
  customers: FinanceCustomerRecord[],
  installments: Map<number, PaymentInstallmentInfo> = new Map(),
): OwnerSale[] {
  return customers
    .flatMap((customer) =>
      (customer.lot_transactions ?? [])
        .filter((transaction) => transaction.status !== 'Cancelled')
        .map((transaction) => {
          const lot = one(transaction.lots) as { lot_number?: string; blocks?: unknown } | null
          const block = one(lot?.blocks as { name?: string; code?: string } | null)
          const ownPayments = paymentsOf(customer, transaction)
          const balance = calculateFinanceBalance(transaction, ownPayments)
          const paidNumbers = ownPayments
            .filter((payment) => payment.status === 'Confirmed')
            .flatMap((payment) => installments.get(Number(payment.id))?.numbers ?? payment.installment_numbers ?? [])
          return {
            id: Number(transaction.id),
            customerId: Number(customer.id),
            customerName: customer.full_name || 'Tanpa nama',
            lotNumber: lot?.lot_number || `#${transaction.lot_id}`,
            block: block?.name || block?.code || 'Tanpa blok',
            status: transaction.status,
            paymentType: transaction.payment_type,
            date: (transaction.booking_date || '').slice(0, 10),
            contractValue: balance.obligation,
            paid: balance.principalPaid,
            remaining: balance.remaining,
            installmentStatus: describePurchasePayment({
              paymentType: transaction.payment_type,
              months: transaction.months,
              paidNumbers,
              settled: balance.obligation > 0 && balance.remaining <= 0,
            }),
          }
        }),
    )
    .sort((a, b) => b.date.localeCompare(a.date))
}

/** Tanggal di zona Makassar, sama dengan pengelompokan di database. */
export function makassarDay(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

export function buildPayments(
  customers: FinanceCustomerRecord[],
  installments: Map<number, PaymentInstallmentInfo> = new Map(),
): OwnerPaymentRow[] {
  return customers
    .flatMap((customer) =>
      (customer.payments ?? []).map((payment) => {
        const lot = one((payment as { lots?: { lot_number?: string } | null }).lots)
        const verifiedAt = (payment as { verified_at?: string | null }).verified_at
        const occurredAt = (payment.status === 'Confirmed' && verifiedAt) || payment.created_at
        const installment = installments.get(Number(payment.id))
        return {
          id: Number(payment.id),
          customerId: Number(customer.id),
          customerName: customer.full_name || 'Tanpa nama',
          lotNumber: lot?.lot_number || '-',
          category: payment.payment_category || 'Other',
          installmentLabel: installment ? formatInstallmentRange(installment.numbers, installment.total) : '',
          status: payment.status,
          amount: Number(payment.amount ?? 0),
          date: makassarDay(occurredAt),
          occurredAt,
        }
      }),
    )
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}

export const isSettled = (sale: Pick<OwnerSale, 'contractValue' | 'remaining'>) => sale.contractValue > 0 && sale.remaining <= 0

export function summarizeSales(sales: OwnerSale[]) {
  const sum = (pick: (sale: OwnerSale) => number) => sales.reduce((total, sale) => total + pick(sale), 0)
  return {
    units: sales.length,
    unpaid: sales.filter((sale) => !isSettled(sale)).length,
    paidOff: sales.filter(isSettled).length,
    contractValue: sum((sale) => sale.contractValue),
    remaining: sum((sale) => sale.remaining),
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

/** Dua belas bulan untuk satu tahun. */
export function monthlySeries<T extends { date: string }>(rows: T[], year: number, pick: (row: T) => number = () => 1) {
  return MONTHS.map((label, index) => {
    const key = `${year}-${String(index + 1).padStart(2, '0')}`
    return {
      label,
      value: rows.filter((row) => row.date.startsWith(key)).reduce((total, row) => total + pick(row), 0),
    }
  })
}

/** Penjualan per bulan, tiap bulan membawa rincian transaksinya. */
export function salesSeries(sales: OwnerSale[], year: number, pick?: (sale: OwnerSale) => number) {
  return monthlySeries(sales, year, pick).map((month, index) => {
    const key = `${year}-${String(index + 1).padStart(2, '0')}`
    return {
      ...month,
      details: sales
        .filter((sale) => sale.date.startsWith(key))
        .map((sale) => ({
          key: `s${sale.id}`,
          title: sale.customerName,
          meta: `Kaveling ${sale.lotNumber} · ${sale.date.split('-').reverse().join('-')}`,
          amount: `Rp ${sale.contractValue.toLocaleString('id-ID')}`,
        })),
    }
  })
}

/** Tahun yang punya data, terbaru dulu; tahun berjalan selalu ada. */
export function availableYears(rows: Array<{ date: string }>, currentYear: number): number[] {
  const years = new Set<number>([currentYear])
  rows.forEach((row) => {
    const year = Number(row.date.slice(0, 4))
    if (year > 0) years.add(year)
  })
  return [...years].sort((a, b) => b - a)
}

export function countBy<T>(rows: T[], key: (row: T) => string): Array<{ label: string; value: number }> {
  const counts = new Map<string, number>()
  rows.forEach((row) => counts.set(key(row), (counts.get(key(row)) ?? 0) + 1))
  return [...counts]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label, 'id-ID'))
}

export interface BlockInventory {
  block: string
  available: number
  booking: number
  sold: number
  total: number
}

/** Stok per blok dari status kaveling saat ini; status di luar tiga itu hanya masuk total. */
export function blockInventory(rows: Array<{ block: string; status: string }>): BlockInventory[] {
  const blocks = new Map<string, BlockInventory>()
  rows.forEach(({ block, status }) => {
    const entry = blocks.get(block) ?? { block, available: 0, booking: 0, sold: 0, total: 0 }
    if (status === 'available' || status === 'booking' || status === 'sold') entry[status] += 1
    entry.total += 1
    blocks.set(block, entry)
  })
  return [...blocks.values()].sort((a, b) => a.block.localeCompare(b.block, 'id-ID', { numeric: true }))
}

/** Satu tahun penuh, atau satu bulan di tahun itu (1-12). */
export function periodOfYear(year: number, month = 0): DateRange {
  if (!month) return { from: `${year}-01-01`, to: `${year}-12-31` }
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  // Hari terakhir harus tanggal yang benar-benar ada karena dipakai untuk kueri database.
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { from: `${prefix}-01`, to: `${prefix}-${lastDay}` }
}
