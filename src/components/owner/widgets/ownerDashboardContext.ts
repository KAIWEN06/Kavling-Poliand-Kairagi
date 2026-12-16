import { inject, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { DateRange, OwnerSale } from '@/utils/ownerReport'
import { salesSeries, summarizeSales } from '@/utils/ownerReport'

/** Data bersama untuk widget Beranda Owner. Halaman memuatnya sekali, widget hanya membaca. */
export interface OwnerDashboardContext {
  year: number
  yearRange: DateRange
  yearSummary: ComputedRef<ReturnType<typeof summarizeSales>>
  monthlySales: ComputedRef<ReturnType<typeof salesSeries>>
  outstanding: ComputedRef<number>
  pendingSpk: ComputedRef<number>
  latestSales: ComputedRef<OwnerSale[]>
  /** Naik satu setiap kali pengguna menarik layar untuk menyegarkan. */
  refreshTick: Ref<number>
  go: (path: string, query?: Record<string, string>) => void
}

export const OWNER_DASHBOARD_KEY: InjectionKey<OwnerDashboardContext> = Symbol('owner-dashboard')

export function useOwnerDashboardContext(): OwnerDashboardContext {
  const context = inject(OWNER_DASHBOARD_KEY)
  if (!context) throw new Error('Widget Beranda Owner dipakai di luar halaman Beranda Owner.')
  return context
}
