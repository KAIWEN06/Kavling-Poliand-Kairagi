// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref, type InjectionKey } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { widgetsForRole, type DashboardId } from '@/config/dashboardWidgets'
import type { UserRole } from '@/services/auth/authService'

// Klien Supabase tiruan: setiap rantai pemanggilan bisa di-await dan menghasilkan { data: null, error: null }.
const chain = (): any => new Proxy(function () {}, {
  get: (_target, prop) => (prop === 'then' ? (resolve: (value: unknown) => void) => resolve({ data: null, error: null }) : chain()),
  apply: () => chain(),
})
vi.mock('@/services/config/supabase', () => ({ supabase: chain() }))
// Router Ionic tidak tersedia di jsdom.
vi.mock('@ionic/vue', async (importOriginal) => ({ ...(await importOriginal<typeof import('@ionic/vue')>()), useIonRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/composables/useRealtimeRefresh', () => ({ useRealtimeRefresh: vi.fn() }))

const listBetween = vi.fn()
vi.mock('@/services/Finance/financialLedgerService', () => ({ financialLedgerService: { listBetween: (...a: unknown[]) => listBetween(...a) } }))

const getActiveBankAccounts = vi.fn()
vi.mock('@/services/Finance/bankAccountService', () => ({ bankAccountService: { getActiveBankAccounts: () => getActiveBankAccounts() } }))

const getMarketingNotifications = vi.fn()
const getMarketingActivity = vi.fn()
vi.mock('@/services/marketing/marketingCrmService', () => ({
  getMarketingNotifications: (...a: unknown[]) => getMarketingNotifications(...a),
  getMarketingActivity: (...a: unknown[]) => getMarketingActivity(...a),
}))

const getAdminCustomers = vi.fn()
vi.mock('@/services/marketing/customerService', () => ({ customerService: { getAdminCustomers: () => getAdminCustomers() } }))
vi.mock('@/services/Admin/spkAdminService', () => ({ getAdminSPKRequests: vi.fn().mockResolvedValue([]) }))
vi.mock('@/services/Finance/paymentInstallmentInfo', () => ({ loadPaymentInstallmentInfo: vi.fn().mockResolvedValue(new Map()) }))

async function renderWidgets(role: UserRole, dashboard: DashboardId, key: InjectionKey<unknown>, context: unknown, area?: string) {
  const list = widgetsForRole(role, dashboard).filter((widget) => !area || widget.area === area)
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<div />' } }] })
  const Harness = defineComponent({ setup: () => () => h('div', list.map((widget) => h(widget.component, { key: widget.id }))) })
  const wrapper = mount(Harness, { global: { plugins: [router], provide: { [key as symbol]: context } } })
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
  return wrapper
}

beforeEach(() => {
  vi.clearAllMocks()
  listBetween.mockResolvedValue([])
  getActiveBankAccounts.mockResolvedValue([])
  getMarketingNotifications.mockResolvedValue([])
  getMarketingActivity.mockResolvedValue([])
  getAdminCustomers.mockResolvedValue([])
})

describe('widget Beranda Owner', () => {
  it('merender widget dan mengambil arus kas sekali, lalu ulang saat refreshTick naik', async () => {
    const { OWNER_DASHBOARD_KEY } = await import('@/components/owner/widgets/ownerDashboardContext')
    const refreshTick = ref(0)
    const go = vi.fn()
    const context = {
      year: 2026,
      yearRange: { from: '2026-01-01', to: '2026-12-31' },
      yearSummary: computed(() => ({ contractValue: 0, units: 0, remaining: 0 })),
      monthlySales: computed(() => []),
      outstanding: computed(() => 0),
      pendingSpk: computed(() => 2),
      latestSales: computed(() => []),
      refreshTick,
      go,
    }
    const wrapper = await renderWidgets('owner', 'beranda-owner', OWNER_DASHBOARD_KEY, context)

    expect(wrapper.text()).toContain('2 SPK')
    expect(wrapper.text()).toContain('Keuangan 2026')
    expect(wrapper.text()).toContain('Penjualan terbaru')
    expect(listBetween).toHaveBeenCalledTimes(1)

    refreshTick.value += 1
    await flushPromises()
    expect(listBetween).toHaveBeenCalledTimes(2)
  })

  it('tidak mengambil arus kas untuk role lain', async () => {
    const { OWNER_DASHBOARD_KEY } = await import('@/components/owner/widgets/ownerDashboardContext')
    const wrapper = await renderWidgets('admin', 'beranda-owner', OWNER_DASHBOARD_KEY, {})
    expect(wrapper.text()).toBe('')
    expect(listBetween).not.toHaveBeenCalled()
  })
})

describe('widget Beranda Admin', () => {
  it('menampilkan tugas, statistik klien, dan aktivitas dari data pembeli', async () => {
    getAdminCustomers.mockResolvedValue([{
      id: 7,
      full_name: 'Budi Santoso',
      created_at: '2026-12-01T08:00:00Z',
      lot_transactions: [],
      customer_notes: [],
      customer_interests: [],
      payments: [{ id: 11, status: 'Pending', payment_category: 'Down Payment', amount: 5000000, created_at: new Date().toISOString(), lot_id: 1, lots: { lot_number: 'A-3' } }],
    }])
    const { useAdminBuyerData } = await import('@/composables/useAdminBuyerData')
    const { ADMIN_DASHBOARD_KEY } = await import('@/components/Admin/widgets/adminDashboardContext')
    const buyer = useAdminBuyerData()
    await buyer.loadBuyerData()

    const wrapper = await renderWidgets('admin', 'beranda-admin', ADMIN_DASHBOARD_KEY, buyer)
    const text = wrapper.text()
    expect(text).toContain('Verifikasi uang muka')
    expect(text).toContain('Kaveling A-3')
    expect(text).toContain('1 klien terdaftar')
    expect(text).toContain('Pelanggan baru ditambahkan')
  })
})

describe('widget Beranda Client', () => {
  it('mengambil rekening sekali di widget dan menyegarkannya lewat refreshTick', async () => {
    getActiveBankAccounts.mockResolvedValue([{ id: '1', bank_name: 'BCA', account_number: '1234567890', account_holder: 'PT Poliland', description: '' }])
    const { CLIENT_DASHBOARD_KEY } = await import('@/components/client/widgets/clientDashboardContext')
    const refreshTick = ref(0)
    const overview = { lotLabel: 'Kaveling A-3', area: 72, bookingDate: '2026-12-01', paidTotal: 1_000_000, finalPrice: 5_000_000, pendingCount: 0, schedules: [], payments: [], paymentType: 'Cash', months: null, transactionId: 1, transactionStatus: 'Booking' }
    const context = {
      overview: computed(() => overview),
      remaining: computed(() => 4_000_000),
      progressPercent: computed(() => 20),
      paidInstallments: computed(() => 0),
      nextSchedule: computed(() => null),
      schemeLabel: computed(() => 'Tunai'),
      transactionBadge: computed(() => ({ tone: 'gold', label: 'Dipesan' })),
      paymentStateBadge: computed(() => ({ tone: 'info', label: 'Sesuai jadwal' })),
      recentPayments: computed(() => []),
      purchaseError: ref(''),
      loadPurchase: vi.fn(),
      openPayments: vi.fn(),
      goTo: vi.fn(),
      refreshTick,
    }
    const wrapper = await renderWidgets('client', 'beranda-client', CLIENT_DASHBOARD_KEY, context)

    expect(wrapper.text()).toContain('Kaveling A-3')
    expect(wrapper.text()).toContain('1234 5678 90')
    expect(getActiveBankAccounts).toHaveBeenCalledTimes(1)

    refreshTick.value += 1
    await flushPromises()
    expect(getActiveBankAccounts).toHaveBeenCalledTimes(2)
  })
})

describe('widget Beranda Marketing', () => {
  it('mengambil tenggat dan aktivitas sekali di widget, lalu ulang saat refreshTick naik', async () => {
    getMarketingNotifications.mockResolvedValue([{ kind: 'installment_overdue', severity: 'danger', title: 'Cicilan terlambat', body: 'Jatuh tempo kemarin', customer_id: 3, customer_name: 'Sari' }])
    getMarketingActivity.mockResolvedValue([{ customer_name: 'Sari Dewi', title: 'Menghubungi klien', kind: 'followup', occurred_at: new Date().toISOString() }])
    const { MARKETING_DASHBOARD_KEY } = await import('@/components/marketing/widgets/marketingDashboardContext')
    const refreshTick = ref(0)
    const context = {
      s: computed(() => ({ commission_total: 0, commission_pending: 0, commission_paid: 0, total_clients: 3, new_clients: 1 })),
      crm: () => 0,
      report: ref({ period: { from: '2026-12-01', to: '2026-12-31' } }),
      reportLoading: ref(false),
      reportError: ref(''),
      refreshTick,
      goTo: vi.fn(),
    }
    const wrapper = await renderWidgets('marketing', 'beranda-marketing', MARKETING_DASHBOARD_KEY, context)

    expect(wrapper.text()).toContain('Komisi bulan ini')
    expect(wrapper.text()).toContain('Cicilan terlambat')
    expect(wrapper.text()).toContain('Menghubungi klien')
    expect(wrapper.text()).toContain('Baru bulan ini')
    expect(getMarketingNotifications).toHaveBeenCalledTimes(1)
    expect(getMarketingActivity).toHaveBeenCalledTimes(1)

    refreshTick.value += 1
    await flushPromises()
    expect(getMarketingNotifications).toHaveBeenCalledTimes(2)
    expect(getMarketingActivity).toHaveBeenCalledTimes(2)
  })
})

describe('widget Beranda Kepala Marketing', () => {
  it('menampilkan bar penjualan, peringatan, dan tahap klien', async () => {
    const { HEAD_DASHBOARD_KEY } = await import('@/components/marketing-head/widgets/headDashboardContext')
    const context = {
      s: computed(() => ({ spk_approved: 4, units_sold: 2, commission_total: 0, total_clients: 9, new_clients: 2 })),
      alerts: computed(() => [{ count: 3, label: 'Cicilan terlambat', hint: 'Rp 0', path: '/x', query: undefined, urgent: true }]),
      stages: computed(() => [{ label: 'Berminat', filter: 'group:interested', count: 5 }]),
      largestStage: computed(() => 5),
      go: vi.fn(),
    }
    const wrapper = await renderWidgets('marketing_head', 'beranda-head', HEAD_DASHBOARD_KEY, context)
    const text = wrapper.text()
    expect(text).toContain('SPK terkonfirmasi')
    expect(text).toContain('Cicilan terlambat')
    expect(text).toContain('Berminat')
    expect(text).toContain('9 klien tim pemasaran')
  })
})
