import type { BadgeTone } from '@/components/ui/StatusBadge.vue'
import { formatRupiah as formatRupiahId } from '@/utils/installmentFormat'

export function formatRupiah(value: number) {
  return formatRupiahId(value)
}

export function formatDay(value: string | null) {
  if (!value) return 'Belum dijadwalkan'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

export function paymentTone(status: string): BadgeTone {
  if (status === 'Confirmed') return 'success'
  if (status === 'Pending') return 'warning'
  return 'danger'
}

export function paymentLabel(status: string) {
  if (status === 'Confirmed') return 'Dikonfirmasi'
  if (status === 'Pending') return 'Menunggu'
  if (status === 'Needs Reupload') return 'Unggah ulang'
  if (status === 'Rejected') return 'Ditolak'
  if (status === 'Reversed') return 'Dibatalkan'
  return status
}
