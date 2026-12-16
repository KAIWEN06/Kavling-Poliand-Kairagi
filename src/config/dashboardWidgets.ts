import { defineAsyncComponent, type Component } from 'vue'
import type { UserRole } from '@/services/auth/authService'

/**
 * Registri widget dashboard per role. Halaman beranda hanya merender hasil
 * `widgetsForRole`, jadi menambah atau mengubah akses widget cukup di sini.
 *
 * Widget dimuat malas (chunk terpisah): kode dan fetch-nya tidak dijalankan
 * untuk role yang tidak diizinkan.
 */
export type DashboardId = 'beranda-owner' | 'beranda-admin' | 'beranda-client' | 'beranda-head' | 'beranda-marketing'

export interface DashboardWidget {
  id: string
  dashboard: DashboardId
  allowedRoles: readonly UserRole[]
  /** Urutan tampil, kecil di atas. */
  order: number
  /** `full` selalu satu baris penuh; `half` berbagi baris di layar lebar (tablet). */
  span: 'full' | 'half'
  /** Nama area grid di layar lebar. Halaman memberi kelas `area-<nama>` dan mengatur penempatannya sendiri. */
  area?: string
  component: Component
}

export const DASHBOARD_WIDGETS: readonly DashboardWidget[] = [
  {
    id: 'owner-pending-spk',
    dashboard: 'beranda-owner',
    allowedRoles: ['owner'],
    order: 10,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/owner/widgets/OwnerPendingSpkWidget.vue')),
  },
  {
    id: 'owner-finance',
    dashboard: 'beranda-owner',
    allowedRoles: ['owner'],
    order: 20,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/owner/widgets/OwnerFinanceWidget.vue')),
  },
  {
    id: 'owner-sales-chart',
    dashboard: 'beranda-owner',
    allowedRoles: ['owner'],
    order: 30,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/owner/widgets/OwnerSalesChartWidget.vue')),
  },
  {
    id: 'owner-latest-sales',
    dashboard: 'beranda-owner',
    allowedRoles: ['owner'],
    order: 40,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/owner/widgets/OwnerLatestSalesWidget.vue')),
  },
  {
    id: 'admin-tasks',
    dashboard: 'beranda-admin',
    allowedRoles: ['admin'],
    order: 10,
    span: 'full',
    area: 'tasks',
    component: defineAsyncComponent(() => import('@/components/Admin/widgets/AdminTasksWidget.vue')),
  },
  {
    id: 'admin-clients',
    dashboard: 'beranda-admin',
    allowedRoles: ['admin'],
    order: 20,
    span: 'full',
    area: 'clients',
    component: defineAsyncComponent(() => import('@/components/Admin/widgets/AdminClientsWidget.vue')),
  },
  {
    id: 'admin-activity',
    dashboard: 'beranda-admin',
    allowedRoles: ['admin'],
    order: 30,
    span: 'full',
    area: 'activity',
    component: defineAsyncComponent(() => import('@/components/Admin/widgets/AdminActivityWidget.vue')),
  },
  {
    id: 'client-purchase',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 10,
    span: 'full',
    area: 'hero',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientPurchaseWidget.vue')),
  },
  {
    id: 'client-next-payment',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 20,
    span: 'full',
    area: 'rail',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientNextPaymentWidget.vue')),
  },
  {
    id: 'client-bank',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 30,
    span: 'full',
    area: 'rail',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientBankWidget.vue')),
  },
  {
    id: 'client-marketing',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 40,
    span: 'full',
    area: 'rail',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientMarketingWidget.vue')),
  },
  {
    id: 'client-survey',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 50,
    span: 'full',
    area: 'rail',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientSurveyWidget.vue')),
  },
  {
    id: 'client-review',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 60,
    span: 'full',
    area: 'rail',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientReviewWidget.vue')),
  },
  {
    id: 'client-history',
    dashboard: 'beranda-client',
    allowedRoles: ['client'],
    order: 70,
    span: 'full',
    area: 'history',
    component: defineAsyncComponent(() => import('@/components/client/widgets/ClientHistoryWidget.vue')),
  },
  {
    id: 'head-sales-bar',
    dashboard: 'beranda-head',
    allowedRoles: ['marketing_head'],
    order: 10,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/marketing-head/widgets/HeadSalesBarWidget.vue')),
  },
  {
    id: 'head-alerts',
    dashboard: 'beranda-head',
    allowedRoles: ['marketing_head'],
    order: 20,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/marketing-head/widgets/HeadAlertsWidget.vue')),
  },
  {
    id: 'head-clients',
    dashboard: 'beranda-head',
    allowedRoles: ['marketing_head'],
    order: 30,
    span: 'full',
    component: defineAsyncComponent(() => import('@/components/marketing-head/widgets/HeadClientsWidget.vue')),
  },
  {
    id: 'marketing-commission',
    dashboard: 'beranda-marketing',
    allowedRoles: ['marketing'],
    order: 10,
    span: 'full',
    area: 'top',
    component: defineAsyncComponent(() => import('@/components/marketing/widgets/MarketingCommissionWidget.vue')),
  },
  {
    id: 'marketing-due',
    dashboard: 'beranda-marketing',
    allowedRoles: ['marketing'],
    order: 20,
    span: 'full',
    area: 'main',
    component: defineAsyncComponent(() => import('@/components/marketing/widgets/MarketingDueWidget.vue')),
  },
  {
    id: 'marketing-clients',
    dashboard: 'beranda-marketing',
    allowedRoles: ['marketing'],
    order: 30,
    span: 'full',
    area: 'main',
    component: defineAsyncComponent(() => import('@/components/marketing/widgets/MarketingClientsWidget.vue')),
  },
  {
    id: 'marketing-activity',
    dashboard: 'beranda-marketing',
    allowedRoles: ['marketing'],
    order: 40,
    span: 'full',
    area: 'main',
    component: defineAsyncComponent(() => import('@/components/marketing/widgets/MarketingActivityWidget.vue')),
  },
]

/** Widget yang boleh dilihat `role` pada `dashboard`, terurut. Role kosong atau tidak dikenal mendapat daftar kosong. */
export function widgetsForRole(role: UserRole | null | undefined, dashboard: DashboardId): DashboardWidget[] {
  if (!role) return []
  return DASHBOARD_WIDGETS
    .filter((widget) => widget.dashboard === dashboard && widget.allowedRoles.includes(role))
    .sort((a, b) => a.order - b.order)
}

const KNOWN_ROLES: readonly UserRole[] = ['owner', 'admin', 'marketing_head', 'marketing', 'client']

/**
 * Role yang dipakai untuk memilih widget. Profil yang sudah terbaca selalu menang.
 * Bila profil gagal dimuat (tidak sedang memuat dan kosong), pakai role dari rute: guard router sudah
 * memastikan pengguna boleh membuka halaman itu, jadi halaman tidak kosong hanya karena satu fetch gagal.
 */
export function resolveWidgetRole(
  profile: { role: UserRole | null } | null,
  profileLoading: boolean,
  routeRole: unknown,
): UserRole | null {
  if (profile) return profile.role
  if (profileLoading) return null
  return KNOWN_ROLES.find((role) => role === routeRole) ?? null
}
