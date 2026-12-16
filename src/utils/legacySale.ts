/** Aturan formulir Input Data Lama. Cermin dari admin_import_legacy_sale agar salah isi ketahuan sebelum disimpan. */
export const LEGACY_BOOKING_FEE = 1_000_000
export const LEGACY_MAX_PENALTY = 1_800_000

export type LegacyCategory = 'Booking' | 'Down Payment' | 'Installment' | 'Cash Purchase'

export interface LegacyPayment {
  date: string
  category: LegacyCategory
  amount: number | null
  method: string
  no_proof_reason: string
}
export interface LegacyPenalty {
  installment_number: number | null
  paid_date: string
  amount: number | null
}
export interface LegacyCommission {
  type: 'Booking Fee' | 'Sales'
  amount: number | null
  paid_date: string
  note: string
}
export interface LegacySaleDraft {
  lot_id: number | null
  customer_id: number | null
  marketing_id: string
  marketing_name: string
  payment_method: 'Installment' | 'Cash'
  price: number | null
  down_payment: number | null
  plan_id: number | null
  months: number | null
  monthly_payment: number | null
  booking_date: string
  ppjb_date: string
  first_due_date: string
  ajb_date: string
  sold_date: string
  note: string
  payments: LegacyPayment[]
  penalties: LegacyPenalty[]
  commissions: LegacyCommission[]
}

export function emptyDraft(): LegacySaleDraft {
  return {
    lot_id: null, customer_id: null, marketing_id: '', marketing_name: '',
    payment_method: 'Installment', price: null, down_payment: null, plan_id: null, months: null,
    monthly_payment: null, booking_date: '', ppjb_date: '', first_due_date: '', ajb_date: '',
    sold_date: '', note: '', payments: [], penalties: [], commissions: [],
  }
}

/** Tambah n bulan seperti Postgres: tanggal 31 jatuh ke akhir bulan yang lebih pendek. */
export function addMonths(date: string, count: number): string {
  const [year, month, day] = date.split('-').map(Number)
  const last = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + count, Math.min(day, last))).toISOString().slice(0, 10)
}

const sumOf = (draft: LegacySaleDraft, category: LegacyCategory) =>
  draft.payments.filter((p) => p.category === category).reduce((total, p) => total + (Number(p.amount) || 0), 0)

export function summarize(draft: LegacySaleDraft) {
  const installment = draft.payment_method === 'Installment'
  const monthly = Number(draft.monthly_payment) || 0
  const months = Number(draft.months) || 0
  const total = installment ? (Number(draft.down_payment) || 0) + monthly * months : Number(draft.price) || 0
  const paid = installment ? sumOf(draft, 'Down Payment') + sumOf(draft, 'Installment') : sumOf(draft, 'Cash Purchase')
  const paidInstallments = installment && monthly ? Math.floor(sumOf(draft, 'Installment') / monthly) : 0
  const nextDue = installment && draft.first_due_date && paidInstallments < months
    ? addMonths(draft.first_due_date, paidInstallments)
    : ''
  return { total, paid, remaining: Math.max(total - paid, 0), paidInstallments, nextDue }
}

/** Baris cicilan rutin berikutnya, tanggal mengikuti jatuh tempo. */
export function routineInstallments(draft: LegacySaleDraft, count: number, today: string): LegacyPayment[] {
  const monthly = Number(draft.monthly_payment) || 0
  if (!monthly || !draft.first_due_date) return []
  const start = summarize(draft).paidInstallments
  const end = Math.min(start + count, Number(draft.months) || 0)
  const rows: LegacyPayment[] = []
  for (let index = start; index < end; index += 1) {
    const due = addMonths(draft.first_due_date, index)
    rows.push({ date: due > today ? today : due, category: 'Installment', amount: monthly, method: 'Transfer Bank', no_proof_reason: '' })
  }
  return rows
}

/** hasProof[i] = baris pembayaran ke-i sudah punya berkas bukti. */
const PAYMENT_LABELS: Record<LegacyCategory, string> = {
  Booking: 'Tanda jadi', 'Down Payment': 'Uang muka', Installment: 'Cicilan', 'Cash Purchase': 'Pembelian tunai',
}

/** Nama baris pembayaran. Cicilan dinomori menurut urutan cicilannya, bukan urutan barisnya. */
export function paymentTitle(payments: Array<{ category: LegacyCategory }>, index: number): string {
  const category = payments[index].category
  const nth = payments.slice(0, index + 1).filter((payment) => payment.category === category).length
  if (category === 'Installment') return `Cicilan ke-${nth}`
  const total = payments.filter((payment) => payment.category === category).length
  return total > 1 ? `${PAYMENT_LABELS[category]} ${nth}` : PAYMENT_LABELS[category]
}

export function validateDraft(draft: LegacySaleDraft, hasProof: boolean[], today: string): string[] {
  const errors: string[] = []
  const installment = draft.payment_method === 'Installment'
  const price = Number(draft.price) || 0
  const dp = Number(draft.down_payment) || 0
  const monthly = Number(draft.monthly_payment) || 0
  const months = Number(draft.months) || 0
  const badDate = (date: string) => !date || date > today

  if (!draft.lot_id) errors.push('Pilih kavling.')
  if (!draft.customer_id) errors.push('Pilih pembeli.')
  if (price <= 0) errors.push('Isi harga kavling.')
  if (badDate(draft.booking_date)) errors.push('Isi tanggal tanda jadi, paling lambat hari ini.')
  if ([draft.ppjb_date, draft.ajb_date, draft.sold_date].some((date) => date && date > today)) {
    errors.push('Tanggal PPJB, AJB, dan lunas tidak boleh setelah hari ini.')
  }
  if (installment) {
    if (!draft.plan_id || months <= 0 || monthly <= 0 || !draft.first_due_date) {
      errors.push('Isi lama cicilan, angsuran, dan jatuh tempo pertama.')
    } else if (monthly * months < price - dp) {
      errors.push('Angsuran dikali jumlah bulan lebih kecil daripada sisa harga setelah uang muka.')
    }
    if (dp < 0 || (price > 0 && dp >= price)) errors.push('Uang muka harus lebih kecil daripada harga.')
    const cicilan = sumOf(draft, 'Installment')
    if (monthly && cicilan % monthly !== 0) errors.push('Total cicilan harus pas kelipatan angsuran.')
    if (cicilan > monthly * months) errors.push('Total cicilan melebihi tagihan.')
    if (cicilan > 0 && sumOf(draft, 'Down Payment') < dp) errors.push('Uang muka belum lunas, jadi cicilan belum bisa dicatat.')
  } else if (sumOf(draft, 'Cash Purchase') !== price) {
    errors.push('Pembelian tunai harus lunas sebesar harga kavling.')
  }
  if (sumOf(draft, 'Booking') > LEGACY_BOOKING_FEE) errors.push('Tanda jadi paling banyak Rp1.000.000.')

  draft.payments.forEach((payment, index) => {
    const name = paymentTitle(draft.payments, index)
    if (badDate(payment.date)) errors.push(`${name}: tanggal kosong atau setelah hari ini.`)
    if ((Number(payment.amount) || 0) <= 0) errors.push(`${name}: isi nominal.`)
    if (!hasProof[index] && !payment.no_proof_reason.trim()) errors.push(`${name}: unggah bukti atau tulis alasan tidak ada.`)
  })

  const penaltyNumbers = new Set<number>()
  draft.penalties.forEach((penalty, index) => {
    const name = `Denda ${index + 1}`
    const number = Number(penalty.installment_number) || 0
    const amount = Number(penalty.amount) || 0
    if (!installment || number < 1 || number > months) errors.push(`${name}: nomor cicilan tidak ada.`)
    else if (penaltyNumbers.has(number)) errors.push(`${name}: cicilan ${number} sudah punya denda.`)
    penaltyNumbers.add(number)
    if (badDate(penalty.paid_date)) errors.push(`${name}: isi tanggal bayar.`)
    if (amount <= 0 || amount > LEGACY_MAX_PENALTY) errors.push(`${name}: nominal 1 sampai Rp1.800.000.`)
  })

  const types = new Set<string>()
  draft.commissions.forEach((commission, index) => {
    const name = `Komisi ${index + 1}`
    if (types.has(commission.type)) errors.push(`${name}: jenis komisi ini sudah diisi.`)
    types.add(commission.type)
    if ((Number(commission.amount) || 0) <= 0) errors.push(`${name}: isi nominal.`)
    if (badDate(commission.paid_date)) errors.push(`${name}: isi tanggal bayar.`)
  })
  if (draft.commissions.length && !draft.marketing_id && !draft.marketing_name.trim()) {
    errors.push('Isi nama pemasar untuk mencatat komisi.')
  }

  if (draft.sold_date && summarize(draft).remaining > 0) errors.push('Tanggal lunas hanya untuk penjualan yang sudah lunas.')
  return errors
}
