import { inject, type InjectionKey } from 'vue'
import type { AdminBuyerData } from '@/composables/useAdminBuyerData'

export const ADMIN_DASHBOARD_KEY: InjectionKey<AdminBuyerData> = Symbol('admin-dashboard')

export function useAdminDashboardContext(): AdminBuyerData {
  const context = inject(ADMIN_DASHBOARD_KEY)
  if (!context) throw new Error('Widget Beranda Admin dipakai di luar halaman Beranda Admin.')
  return context
}
