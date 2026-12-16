import { inject, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { BadgeTone } from '@/components/ui/StatusBadge.vue'
import type { buildPurchaseEntries } from '@/utils/purchaseSelection'

export type ClientPurchase = NonNullable<ReturnType<typeof buildPurchaseEntries>[number]['purchase']>
type Badge = { tone: BadgeTone; label: string }

/** State pembelian terpilih untuk widget Beranda Client. Halaman memuatnya sekali, widget hanya membaca. */
export interface ClientDashboardContext {
  overview: ComputedRef<ClientPurchase | null>
  remaining: ComputedRef<number>
  progressPercent: ComputedRef<number>
  paidInstallments: ComputedRef<number>
  nextSchedule: ComputedRef<ClientPurchase['schedules'][number] | null>
  schemeLabel: ComputedRef<string>
  transactionBadge: ComputedRef<Badge>
  paymentStateBadge: ComputedRef<Badge>
  recentPayments: ComputedRef<ClientPurchase['payments']>
  purchaseError: Ref<string>
  loadPurchase: () => unknown
  openPayments: (paymentId?: number) => void
  goTo: (path: string) => void
  /** Naik setiap kali halaman dibuka lagi atau ada perubahan realtime. */
  refreshTick: Ref<number>
}

export const CLIENT_DASHBOARD_KEY: InjectionKey<ClientDashboardContext> = Symbol('client-dashboard')

export function useClientDashboardContext(): ClientDashboardContext {
  const context = inject(CLIENT_DASHBOARD_KEY)
  if (!context) throw new Error('Widget Beranda Client dipakai di luar halaman Beranda Client.')
  return context
}
