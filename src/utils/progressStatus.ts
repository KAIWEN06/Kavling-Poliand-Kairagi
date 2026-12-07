import type { ProgressItem } from '@/services/progressService'

export type ProgressStatus = NonNullable<ProgressItem['status']>

/** Urutan dan label sama dengan filter di halaman Kemajuan publik. */
export const PROGRESS_STATUSES: { value: ProgressStatus; label: string }[] = [
  { value: 'ongoing', label: 'Berjalan' },
  { value: 'completed', label: 'Selesai' },
  { value: 'planned', label: 'Direncanakan' },
]

export const progressStatusFromPercentage = (percentage: number): ProgressStatus =>
  percentage >= 100 ? 'completed' : percentage <= 0 ? 'planned' : 'ongoing'
