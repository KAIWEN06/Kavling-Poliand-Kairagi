<script setup lang="ts">
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import AppNotice from '@/components/ui/AppNotice.vue'
import { computed, onMounted, provide, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  IonContent,
  IonIcon,
  IonPage,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue'
import { chevronForward, logOutOutline } from 'ionicons/icons'

import { authService } from '@/services/auth/authService'
import { getClientSpks, type ClientSpkRecord } from '@/services/clientSpkService'
import { surveyService } from '@/services/surveyService'
import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import RecommendedLots from '@/components/client/RecommendedLots.vue'
import PurchaseJourney from '@/components/client/PurchaseJourney.vue'
import GettingStartedChecklist from '@/components/client/GettingStartedChecklist.vue'
import AppButton from '@/components/ui/AppButton.vue'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import Reveal from '@/components/ui/Reveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import type { BadgeTone } from '@/components/ui/StatusBadge.vue'
import { useClientPurchaseOverview } from '@/composables/useClientPurchaseOverview'
import PurchasePicker from '@/components/client/PurchasePicker.vue'
import { buildPurchaseEntries, isPaidOff, overdueSince } from '@/utils/purchaseSelection'
import { useRoleWidgets } from '@/composables/useRoleWidgets'
import { CLIENT_DASHBOARD_KEY } from '@/components/client/widgets/clientDashboardContext'
import { formatDay } from '@/components/client/widgets/clientDashboardFormat'

const router = useRouter()
const ionRouter = useIonRouter()
const clientName = ref('Pembeli')

// Widget ditentukan registri berdasarkan role. Selama profil belum terbaca, tampilkan skeleton agar tidak ada widget yang salah sempat muncul.
const { roleLoading, widgetsIn } = useRoleWidgets('beranda-client')
const heroWidgets = widgetsIn('hero')
const railWidgets = widgetsIn('rail')
const historyWidgets = widgetsIn('history')
const refreshTick = ref(0)
const clientSpks = ref<ClientSpkRecord[]>([])
const documentsLoaded = ref(false)
const documentsFailed = ref(false)

async function loadClientDocuments({ silent = false }: LoadOptions = {}) {
  try {
    clientSpks.value = await getClientSpks()
    documentsFailed.value = false
  } catch (error) {
    console.error('[Beranda Klien] Gagal memuat pengajuan SPK:', error)
    if (!silent) {
      clientSpks.value = []
      documentsFailed.value = true
    }
  } finally {
    documentsLoaded.value = true
  }
}

async function loadClientName() {
  try {
    const user = await authService.getCurrentUser()
    const metadata = user?.user_metadata ?? {}
    const registeredName = metadata.full_name ?? metadata.name
    const emailName = user?.email?.split('@')[0]

    clientName.value =
      typeof registeredName === 'string' && registeredName.trim()
        ? registeredName.trim()
        : emailName || 'Pembeli'
  } catch (error) {
    console.error('[Beranda Klien] Gagal memuat nama akun:', error)
    clientName.value = 'Pembeli'
  }
}

const {
  loading: purchaseLoading,
  error: purchaseError,
  purchases,
  load: loadPurchase,
} = useClientPurchaseOverview()

const entries = computed(() => buildPurchaseEntries(purchases.value, clientSpks.value))
/* null: ikuti pilihan otomatis sampai pembeli memilih sendiri. */
const pickedKey = ref<string | null>(null)
const selected = computed(
  () => entries.value.find((entry) => entry.key === pickedKey.value) ?? entries.value[0] ?? null,
)

/* Pilihan awal bergantung pada kedua sumber, jadi tunggu keduanya agar kartu tidak berganti sendiri. */
const initialLoading = computed(
  () => !documentsLoaded.value || (purchaseLoading.value && !purchases.value.length),
)

const overview = computed(() => selected.value?.purchase ?? null)
const spkOnly = computed(
  () => !initialLoading.value && !purchaseError.value && Boolean(selected.value && !selected.value.purchase),
)
const remaining = computed(() =>
  overview.value ? Math.max(0, overview.value.finalPrice - overview.value.paidTotal) : 0,
)
const progressPercent = computed(() => {
  const o = overview.value
  if (!o || o.finalPrice <= 0) return 0
  return Math.min(100, Math.round((o.paidTotal / o.finalPrice) * 100))
})
const paidInstallments = computed(
  () => overview.value?.schedules.filter((s) => s.status === 'Paid').length ?? 0,
)
const nextSchedule = computed(
  () => overview.value?.schedules.find((s) => s.status !== 'Paid') ?? null,
)
const hasLateSchedule = computed(() => Boolean(selected.value && overdueSince(selected.value) !== null))

const lateElsewhere = computed(() =>
  entries.value
    .filter((entry) => entry.key !== selected.value?.key)
    .map((entry) => ({ entry, since: overdueSince(entry) }))
    .filter((item) => item.since !== null),
)

/* Halaman Pembayaran membaca query ini (jalur yang sama dengan notifikasi). */
function openPayments(paymentId?: number) {
  if (!overview.value) {
    goTo('/client/pembayaran')
    return
  }
  void router.push({
    path: '/client/pembayaran',
    query: {
      transactionId: String(overview.value.transactionId),
      ...(paymentId ? { paymentId: String(paymentId) } : {}),
      nt: String(Date.now()),
    },
  })
}

const transactionBadge = computed<{ tone: BadgeTone; label: string }>(() => {
  const status = overview.value?.transactionStatus
  if (status === 'Sold') return { tone: 'success', label: 'Terjual' }
  if (status === 'Booking') return { tone: 'gold', label: 'Dipesan' }
  return { tone: 'neutral', label: status || 'Dalam proses' }
})

const paymentStateBadge = computed<{ tone: BadgeTone; label: string }>(() => {
  const o = overview.value
  if (!o) return { tone: 'neutral', label: '-' }
  if (isPaidOff(o)) return { tone: 'success', label: 'Lunas' }
  if (hasLateSchedule.value) return { tone: 'danger', label: 'Ada cicilan terlambat' }
  if (o.pendingCount > 0) return { tone: 'warning', label: 'Menunggu verifikasi' }
  return { tone: 'info', label: 'Sesuai jadwal' }
})

const schemeLabel = computed(() => {
  const o = overview.value
  if (!o) return ''
  return o.paymentType === 'Installment' && o.months ? `Cicilan ${o.months} bulan` : 'Tunai'
})

const recentPayments = computed(() => overview.value?.payments.slice(0, 5) ?? [])

provide(CLIENT_DASHBOARD_KEY, {
  overview, remaining, progressPercent, paidInstallments, nextSchedule, schemeLabel,
  transactionBadge, paymentStateBadge, recentPayments, purchaseError, loadPurchase, openPayments, goTo, refreshTick,
})

const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

/* Lencana Survei: pengajuan yang masih menunggu konfirmasi. Gagal dimuat = angka lama dipertahankan. */
const pendingSurveys = ref(0)

async function loadPendingSurveys() {
  try {
    const agenda = await surveyService.getMyAgenda()
    pendingSurveys.value = agenda.filter((item) => item.status === 'pending').length
  } catch (error) {
    console.error('[Beranda Klien] Gagal memuat jumlah survei:', error)
  }
}

/* Menu hanya berisi tujuan client yang bisa dibuka langsung tanpa ID. */
const menuItems = computed<{ id: MenuIllustrationName; label: string; gold?: boolean; badge?: number }[]>(() => [
  { id: 'denah', label: 'Denah' },
  { id: 'lokasi', label: 'Kaveling', gold: true },
  { id: 'favorit', label: 'Favorit' },
  { id: 'survei', label: 'Survei', gold: true, badge: pendingSurveys.value },
  { id: 'pembayaran', label: 'Pembayaran', gold: true },
  { id: 'spk', label: 'SPK' },
  { id: 'ulasan', label: 'Ulasan', gold: true },
  { id: 'akun', label: 'Akun' },
])
const menuRoutes: Partial<Record<MenuIllustrationName, string>> = {
  denah: '/client/siteplan',
  lokasi: '/client/kavling',
  favorit: '/client/favorit',
  survei: '/client/survei',
  spk: '/client/dokumen',
  ulasan: '/client/ulasan',
  akun: '/akun',
}
const menuPlay = ref(false)

function openMenu(id: MenuIllustrationName) {
  // Pembayaran membawa kaveling yang sedang dipilih.
  if (id === 'pembayaran') return openPayments()
  const path = menuRoutes[id]
  if (path) goTo(path)
}

onMounted(() => {
  // Dua frame agar menu punya keadaan awal untuk dianimasikan.
  requestAnimationFrame(() => requestAnimationFrame(() => { menuPlay.value = true }))
  void loadClientName()
})

const recommendations = ref<InstanceType<typeof RecommendedLots> | null>(null)
const checklist = ref<InstanceType<typeof GettingStartedChecklist> | null>(null)

onIonViewWillEnter(() => {
  void recommendations.value?.refresh()
  void checklist.value?.refresh()
  refreshTick.value += 1
  // Data yang sudah tampil diperbarui senyap agar skeleton dan animasi masuk tidak terulang.
  void loadClientDocuments({ silent: documentsLoaded.value && !documentsFailed.value })
  void loadPurchase({ silent: !initialLoading.value && !purchaseError.value })
  void loadPendingSurveys()
})

async function logout() {
  await authService.logout()
  ionRouter.replace('/login')
}

function goTo(path: string) {
  void router.push(path)
}

useRealtimeRefresh(
  ['customers', 'spk_requests', 'lot_transactions', 'payments', 'installment_schedules', 'lots', 'survey_requests'],
  () => {
    // Rekening dan Marketing saya menyegarkan diri sendiri lewat refreshTick.
    refreshTick.value += 1
    return Promise.all([
      loadClientDocuments({ silent: true }),
      loadPurchase({ silent: true }),
      loadPendingSurveys(),
    ])
  },
)

</script>

<template>
  <ion-page class="pl-client">
    <app-header variant="client" title="PoliLand Kairagi" :show-back="false" />

    <ion-content class="client-content" :fullscreen="true">
      <AdminPageFill>
      <main class="dash">
        <section class="banner" aria-labelledby="banner-title">
          <div class="banner__top">
            <p class="banner__date">{{ today }}</p>
            <button type="button" class="banner__logout" aria-label="Keluar dari akun" @click="logout">
              <ion-icon :icon="logOutOutline" aria-hidden="true" />
            </button>
          </div>
          <h1 id="banner-title" class="banner__title">Halo, {{ clientName }}</h1>
          <button type="button" class="banner__cta" @click="goTo('/client/kavling')">Lihat kaveling</button>
        </section>

        <HomeMenu class="dash__menu" :play="menuPlay" :items="menuItems" label="Menu pembeli" @select="openMenu" />

        <Reveal v-if="!initialLoading && !purchaseError && entries.length > 1" :order="1" class="dash__block">
          <PurchasePicker :entries="entries" :selected-key="selected?.key ?? ''" @select="pickedKey = $event" />
        </Reveal>

        <AppNotice
          v-if="!initialLoading && lateElsewhere.length"
          tone="warning"
          title="Cicilan terlambat di kaveling lain"
          class="dash__block"
        >
          <template #actions>
            <button
              v-for="item in lateElsewhere"
              :key="item.entry.key"
              type="button"
              class="late-link"
              @click="pickedKey = item.entry.key"
            >
              {{ item.entry.lotLabel }}, jatuh tempo {{ formatDay(item.since) }}
              <ion-icon :icon="chevronForward" aria-hidden="true" />
            </button>
          </template>
        </AppNotice>

        <AppNotice v-if="documentsFailed" tone="warning" class="dash__block">
          <p>Pengajuan SPK belum bisa dimuat.</p>
          <AppButton size="small" fill="outline" @click="loadClientDocuments()">Coba lagi</AppButton>
        </AppNotice>

        <Reveal
          v-if="!initialLoading && !documentsFailed && !purchaseError"
          :order="1"
          class="dash__journey"
        >
          <!-- Pembeli baru: langkah awal dulu. Setelah SPK pertama, perjalanan pembelian yang tampil. -->
          <GettingStartedChecklist v-if="!entries.length" ref="checklist" />
          <PurchaseJourney
            v-else
            :spk="selected?.spk ?? null"
            :has-purchase="entries.length > 0"
            :show-lot="spkOnly"
          />
        </Reveal>

        <div v-if="initialLoading || roleLoading" class="dash__grid" role="status" aria-label="Memuat data pembelian">
          <div class="card skel area-hero">
            <Skeleton width="45%" height="36px" border-radius="8px" />
            <Skeleton height="12px" border-radius="6px" />
            <div class="skel__row"><Skeleton height="56px" /><Skeleton height="56px" /></div>
          </div>
          <div class="rail"><Skeleton height="120px" border-radius="14px" /></div>
          <div class="card skel area-history">
            <Skeleton v-for="n in 3" :key="n" height="60px" border-radius="14px" />
          </div>
        </div>

        <!-- Widget ditentukan registri berdasarkan role, dikelompokkan per area grid. -->
        <div v-else class="dash__grid" :class="{ 'dash__grid--plain': spkOnly }">
          <div v-if="!spkOnly && heroWidgets.length" class="area-hero">
            <component :is="widget.component" v-for="widget in heroWidgets" :key="widget.id" />
          </div>
          <div class="rail">
            <component :is="widget.component" v-for="widget in railWidgets" :key="widget.id" />
          </div>
          <div v-if="!spkOnly && historyWidgets.length" class="area-history">
            <component :is="widget.component" v-for="widget in historyWidgets" :key="widget.id" />
          </div>
        </div>

        <!-- v-show: ref tetap ada, dan bagian ini tidak muncul lebih dulu lalu terdorong ke bawah. -->
        <RecommendedLots v-show="!initialLoading" ref="recommendations" class="dash__reco" />
      </main>
      </AdminPageFill>
    </ion-content>

    <mobile-tab-bar variant="client" />
  </ion-page>
</template>

<style scoped>
.client-content { --background: var(--surface-primary); }

.dash {
  width: min(100%, var(--container-max));
  margin-inline: auto;
  padding: 0 var(--space-5) var(--space-6);
  color: var(--text-primary);
  font-family: var(--font-ui);
}

.dash__journey:not(:empty),
.dash__block {
  margin-bottom: var(--space-4);
}

.dash__reco { margin-top: var(--space-6); }

.late-link {
  display: inline-flex;
  align-items: center;
  gap: var(--space-1);
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 700;
  text-align: left;
  text-decoration: underline;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
  transition: transform var(--dur-instant) var(--ease-out);
}
.late-link:active { transform: scale(0.97); }

.dash__grid {
  display: grid;
  gap: var(--space-4);
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'hero' 'rail' 'history';
}
.dash__grid--plain { grid-template-areas: 'rail'; }
.area-hero { grid-area: hero; }
.rail { grid-area: rail; display: grid; gap: var(--space-4); align-content: start; }
.area-history { grid-area: history; }
/* Jarak antarkartu rail sudah diatur gap. */
.rail > :deep(.agenda) { margin-bottom: 0; }

@media (min-width: 1024px) {
  .dash { padding: var(--space-6) var(--space-8) var(--space-12); }
  .dash__grid {
    gap: var(--space-5);
    grid-template-columns: minmax(0, 1fr) 340px;
    grid-template-areas: 'hero rail' 'history rail';
  }
  /* Pengajuan tanpa transaksi hanya mengisi rail. */
  .dash__grid--plain { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'rail'; }
}

.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }

/* ---------- banner (sama dengan Beranda Admin) ---------- */
.banner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: var(--space-3) calc(var(--space-2) * -1) 0;
  padding: var(--space-3) var(--space-5) var(--space-5);
  border-radius: var(--radius-card);
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(203, 160, 68, 0.3), rgba(203, 160, 68, 0) 62%),
    var(--surface-forest);
  color: var(--on-forest);
}
.banner__top { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); width: 100%; }
.banner__date { margin: 0; color: var(--poliland-gold-soft); font-size: var(--text-sm); }
.banner__logout { display: grid; flex-shrink: 0; place-items: center; width: 44px; height: 44px; margin-right: calc(var(--space-2) * -1); border: 1px solid rgba(244, 241, 232, 0.3); border-radius: var(--radius-control); background: transparent; color: var(--on-forest); font-size: 1.25rem; cursor: pointer; }
.banner__title { margin: var(--space-2) 0 0; font-family: var(--font-display); font-size: clamp(27px, 7.6vw, 38px); font-weight: 650; line-height: 1.12; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.banner__cta { min-height: 44px; margin-top: var(--space-4); padding: 0 var(--space-5); border: 0; border-radius: var(--radius-control); background: var(--poliland-gold); color: var(--ink); font: 700 14px/1 var(--font-ui); cursor: pointer; }
.banner__logout, .banner__cta { touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.dash__menu { margin: 0 calc(var(--space-3) * -1) var(--space-3); }

/* ---------- card ---------- */
.card {
  display: block;
  width: 100%;
  min-width: 0;
  padding: var(--space-4);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  background: var(--surface-primary);
  color: inherit;
  font: inherit;
  text-align: left;
}
@media (prefers-reduced-motion: reduce) {
  .late-link { transition: none; }
  .late-link:active { transform: none; }
}

</style>
