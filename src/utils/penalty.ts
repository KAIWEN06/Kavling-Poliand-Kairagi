import { calculateLatePenalty } from '@/services/payment/paymentCalculator'

export type PenaltyRow = {
  key: number
  installmentNumber: number
  dueDate: string
  /** Tanggal transfer yang dipakai menghitung. */
  paidDate: string
  days: number
  amount: number
  /** 'estimate' = belum diverifikasi Admin, dihitung dengan tanggal transfer pratinjau. */
  state: 'estimate' | 'unpaid' | 'paid' | 'waived'
}

export type PenaltySchedule = {
  id: number | string
  installment_number: number
  due_date: string | null
  due_date_official?: boolean | null
  status?: string
  installment_penalties?: any
}

/**
 * Denda tercatat diambil dari database. Bila belum ada catatan, cicilan yang lewat
 * jatuh tempo dan belum lunas dihitung sebagai perkiraan memakai `transferDate`.
 */
export function buildPenaltyRows(schedules: PenaltySchedule[], transferDate: string): PenaltyRow[] {
  const rows: PenaltyRow[] = []
  for (const schedule of schedules) {
    const record = Array.isArray(schedule.installment_penalties)
      ? schedule.installment_penalties[0]
      : schedule.installment_penalties
    const base = { key: Number(schedule.id), installmentNumber: Number(schedule.installment_number), dueDate: schedule.due_date ?? '' }

    // Catatan 'Pending' pada cicilan yang belum lunas (pembayarannya dibatalkan) dihitung ulang.
    if (record && !(record.status === 'Pending' && schedule.status !== 'Paid')) {
      if (Number(record.amount) > 0) {
        rows.push({
          ...base,
          paidDate: record.valid_transfer_date,
          days: Number(record.days_late),
          amount: Number(record.amount),
          state: record.status === 'Paid' ? 'paid' : record.status === 'Pending' ? 'unpaid' : 'waived',
        })
      }
      continue
    }

    // Jatuh tempo yang masih menunggu PPJB belum bisa didenda.
    if (schedule.status === 'Paid' || schedule.due_date_official === false || !schedule.due_date || !transferDate) continue
    const late = calculateLatePenalty(schedule.due_date, transferDate)
    if (late.amount > 0) rows.push({ ...base, paidDate: transferDate, days: late.lateDays, amount: late.amount, state: 'estimate' })
  }
  return rows.sort((a, b) => a.installmentNumber - b.installmentNumber)
}
