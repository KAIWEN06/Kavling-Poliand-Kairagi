import { inject, type ComputedRef, type InjectionKey } from 'vue'
import type { useMarketingReport } from '@/composables/useMarketingReport'

type Report = ReturnType<typeof useMarketingReport>

export interface HeadAlert {
  count: number | string
  label: string
  hint: string
  path: string
  query: Record<string, string> | undefined
  urgent: boolean
}

export interface HeadStage {
  label: string
  filter: string
  count: number
}

/** Ringkasan tim untuk widget Beranda Kepala Marketing. Halaman memuatnya sekali, widget hanya membaca. */
export interface HeadDashboardContext {
  s: Report['s']
  alerts: ComputedRef<HeadAlert[]>
  stages: ComputedRef<HeadStage[]>
  largestStage: ComputedRef<number>
  go: (path: string, query?: Record<string, string>) => void
}

export const HEAD_DASHBOARD_KEY: InjectionKey<HeadDashboardContext> = Symbol('head-dashboard')

export function useHeadDashboardContext(): HeadDashboardContext {
  const context = inject(HEAD_DASHBOARD_KEY)
  if (!context) throw new Error('Widget Beranda Kepala Marketing dipakai di luar halamannya.')
  return context
}
