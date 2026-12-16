<template>
  <MarketingPageLayout title="Ringkasan tim" tab-variant="head" bare @refresh="refresh">
    <section class="hd-banner" aria-labelledby="hd-title">
      <p class="hd-banner__date">{{ today }}</p>
      <h1 id="hd-title">Halo, {{ headName }}</h1>
      <button type="button" class="hd-banner__cta" @click="go('/kepala-marketing/siteplan')">Lihat denah</button>
    </section>

    <HomeMenu class="hd-menu" :play="menuPlay" :items="menuItems" label="Menu Kepala Marketing" @select="openMenu" />

    <HeadStartChecklist class="hd-start" />

    <Reveal :order="1">
      <PeriodFilter :members="members" @change="onRange" />
    </Reveal>

    <div v-if="(loading && !report) || roleLoading" class="mk-section" role="status" aria-label="Memuat ringkasan tim">
      <Skeleton height="66px" border-radius="12px" />
      <Skeleton v-for="n in 3" :key="n" height="64px" border-radius="14px" />
    </div>
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Ringkasan belum dapat dimuat" :on-action="() => load()" />

    <template v-else-if="report">
      <component :is="widget.component" v-for="widget in widgets" :key="widget.id" />
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import HeadStartChecklist from '@/components/marketing-head/HeadStartChecklist.vue'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { computed, onMounted, provide, ref } from 'vue'
import { useIonRouter } from '@ionic/vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import PeriodFilter from '@/components/marketing/shared/PeriodFilter.vue'
import Reveal from '@/components/ui/Reveal.vue'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { useMarketingTaskBadges } from '@/composables/useMarketingTaskBadges'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useRoleWidgets } from '@/composables/useRoleWidgets'
import { useMarketingReport } from '@/composables/useMarketingReport'
import { getTeamMembers, type TeamMember } from '@/services/marketing/marketingCrmService'
import { formatRupiahShort } from '@/utils/marketingStatus'
import { HEAD_DASHBOARD_KEY } from '@/components/marketing-head/widgets/headDashboardContext'

const router = useIonRouter()
const { firstName } = useCurrentUser()
// Widget ditentukan registri berdasarkan role. Selama profil belum terbaca, tampilkan skeleton agar tidak ada widget yang salah sempat muncul.
const { roleLoading, widgets } = useRoleWidgets('beranda-head')
const headName = computed(() => firstName.value || 'Kepala Marketing')
const { report, loading, error, load, s, crm } = useMarketingReport()
const members = ref<TeamMember[]>([])


/* Hanya yang berjumlah di atas nol, diurutkan dari yang paling mendesak. */
const alerts = computed(() =>
  [
    { count: s.value.installments_overdue, label: 'Cicilan terlambat', hint: formatRupiahShort(s.value.installments_overdue_amount), path: '/kepala-marketing/pembayaran', query: { tab: 'schedules' }, urgent: true },
    { count: s.value.no_followup_7d, label: 'Klien belum dihubungi', hint: 'Lebih dari 7 hari', path: '/kepala-marketing/perkembangan', query: undefined, urgent: true },
    { count: s.value.installments_due_soon, label: 'Cicilan segera jatuh tempo', hint: 'Dalam 7 hari', path: '/kepala-marketing/pembayaran', query: { tab: 'schedules' }, urgent: false },
    { count: s.value.spk_pending, label: 'SPK menunggu Admin', hint: 'Belum diputuskan', path: '/kepala-marketing/spk', query: undefined, urgent: false },
    { count: s.value.payments_pending_count, label: 'Pembayaran menunggu Admin', hint: formatRupiahShort(s.value.payments_pending_amount), path: '/kepala-marketing/pembayaran', query: undefined, urgent: false },
  ].filter((item) => Number(item.count) > 0),
)

/* Pengelompokan mengikuti chip di halaman Klien agar angka dan hasil ketuk sejalan. */
const stages = computed(() => [
  { label: 'Belum dihubungi', filter: 'group:uncontacted', count: crm('Baru') + crm('Belum Dihubungi') },
  { label: 'Sudah dihubungi', filter: 'group:followup', count: crm('Sudah Dihubungi') + crm('Follow-up') },
  { label: 'Berminat', filter: 'group:interested', count: crm('Berminat') + crm('Survey Lokasi') + crm('Negosiasi') },
  { label: 'Pengajuan', filter: 'Pengajuan', count: crm('Pengajuan') },
  { label: 'Berhasil', filter: 'Berhasil', count: crm('Berhasil') },
])
const largestStage = computed(() => Math.max(1, ...stages.value.map((stage) => stage.count)))

provide(HEAD_DASHBOARD_KEY, { s, alerts, stages, largestStage, go })

const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

const MENU: Array<{ id: MenuIllustrationName; label: string; gold?: boolean }> = [
  { id: 'denah', label: 'Denah' },
  { id: 'tim', label: 'Klien', gold: true },
  { id: 'ulasan', label: 'Progres' },
  { id: 'spk', label: 'SPK', gold: true },
  { id: 'pembayaran', label: 'Pembayaran', gold: true },
  { id: 'komisi', label: 'Komisi' },
  { id: 'minat', label: 'Laporan', gold: true },
  { id: 'lokasi', label: 'Asal konsumen' },
]
const MENU_ROUTES: Partial<Record<MenuIllustrationName, string>> = {
  denah: '/kepala-marketing/siteplan',
  tim: '/kepala-marketing/clients',
  ulasan: '/kepala-marketing/perkembangan',
  spk: '/kepala-marketing/spk',
  pembayaran: '/kepala-marketing/pembayaran',
  komisi: '/kepala-marketing/komisi',
  minat: '/kepala-marketing/laporan',
  lokasi: '/kepala-marketing/laporan?tab=regions',
}
const { counts: badgeCounts } = useMarketingTaskBadges()
const menuItems = computed(() =>
  MENU.map((item) => ({ ...item, badge: badgeCounts.value[item.id as keyof typeof badgeCounts.value] })),
)
const menuPlay = ref(false)
function openMenu(id: MenuIllustrationName) {
  const path = MENU_ROUTES[id]
  if (path) go(path)
}

function go(path: string, query?: Record<string, string>) {
  const qs = query ? `?${new URLSearchParams(query).toString()}` : ''
  router.push(`${path}${qs}`)
}

function onRange(value: { from: string; to: string; marketingId: string | null }) {
  void load(value)
}

function refresh() {
  void load()
}

onMounted(async () => {
  // Dua frame agar menu punya keadaan awal untuk dianimasikan.
  requestAnimationFrame(() => requestAnimationFrame(() => { menuPlay.value = true }))
  try {
    members.value = (await getTeamMembers()).filter((m) => m.role === 'marketing')
  } catch { /* filter pemasar opsional */ }
})

useRealtimeRefresh(
  ['customers', 'customer_followups', 'customer_crm_status_history', 'lot_transactions', 'spk_requests', 'payments', 'installment_schedules', 'marketing_commissions', 'survey_requests'],
  () => load(undefined, { silent: true }),
)
</script>

<style scoped>
.hd-start { margin: 16px 0 0; }
button { font: inherit; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; transition: transform var(--dur-instant) var(--ease-out); }
button:active { transform: scale(0.97); }
button:focus-visible { outline: 3px solid var(--poliland-gold); outline-offset: 2px; }

/* ---------- banner (sama dengan Beranda Admin) ---------- */
.hd-banner { display: flex; flex-direction: column; align-items: flex-start; margin: -4px -4px 0; padding: 16px 20px 20px; border-radius: var(--radius-card); background: radial-gradient(120% 90% at 100% 0%, rgba(203, 160, 68, 0.3), rgba(203, 160, 68, 0) 62%), var(--surface-forest); color: var(--on-forest); }
.hd-banner p { margin: 0; color: var(--poliland-gold-soft); font-size: var(--text-sm); }
.hd-banner h1 { margin: 8px 0 0; font-family: var(--font-display); font-size: clamp(27px, 7.6vw, 38px); font-weight: 650; line-height: 1.12; letter-spacing: -0.02em; }
.hd-banner__cta { min-height: 44px; margin-top: 16px; padding: 0 20px; border: 0; border-radius: var(--radius-control); background: var(--poliland-gold); color: var(--ink); font-weight: 700; font-size: 0.875rem; }
.hd-banner .hd-banner__cta:focus-visible { outline-color: var(--poliland-gold-soft); }
.hd-banner h1 { overflow-wrap: anywhere; }
.hd-menu { margin: -12px -12px -8px; }

@media (prefers-reduced-motion: reduce) {
  button:active { transform: none; }
}
</style>
