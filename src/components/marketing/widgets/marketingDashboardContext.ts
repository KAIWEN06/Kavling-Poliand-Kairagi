import { inject, type InjectionKey, type Ref } from 'vue'
import type { useMarketingReport } from '@/composables/useMarketingReport'

type Report = ReturnType<typeof useMarketingReport>

/** Laporan bulan ini untuk widget Beranda Marketing. Halaman memuatnya sekali, widget hanya membaca. */
export interface MarketingDashboardContext {
  s: Report['s']
  crm: Report['crm']
  report: Report['report']
  reportLoading: Report['loading']
  reportError: Report['error']
  /** Naik setiap kali ada perubahan realtime. */
  refreshTick: Ref<number>
  goTo: (path: string) => void
}

export const MARKETING_DASHBOARD_KEY: InjectionKey<MarketingDashboardContext> = Symbol('marketing-dashboard')

export function useMarketingDashboardContext(): MarketingDashboardContext {
  const context = inject(MARKETING_DASHBOARD_KEY)
  if (!context) throw new Error('Widget Beranda Marketing dipakai di luar halamannya.')
  return context
}
