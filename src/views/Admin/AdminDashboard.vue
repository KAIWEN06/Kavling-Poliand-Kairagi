<script setup lang="ts">
import AdminStartChecklist from '@/components/Admin/AdminStartChecklist.vue'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import AppNotice from '@/components/ui/AppNotice.vue'
import { computed, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  IonContent,
  IonIcon,
  IonPage,
  onIonViewWillEnter,
  useIonRouter,
} from '@ionic/vue'
import { logOutOutline } from 'ionicons/icons'

import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import SurveyAgendaCard from '@/components/common/SurveyAgendaCard.vue'
import { useAdminTaskBadges } from '@/composables/useAdminTaskBadges'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
import ScrollReveal from '@/components/ui/ScrollReveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { getLots, type SiteplanLot } from '@/services/siteplanService'
import { getLotStatusColor, normalizeLotStatus } from '@/utils/siteplan'
import { authService } from '@/services/auth/authService'
import { useAdminBuyerData } from '@/composables/useAdminBuyerData'
import { useRoleWidgets } from '@/composables/useRoleWidgets'
import { ADMIN_DASHBOARD_KEY } from '@/components/Admin/widgets/adminDashboardContext'

type LoadState = 'loading' | 'success' | 'empty' | 'error'
type InventoryStatus = {
  key: 'available' | 'booking' | 'sold'
  label: string
  value: number
  percentage: number
}

type QuickAction = {
  id: MenuIllustrationName
  label: string
  gold?: boolean
  routeName: string
  /** Query untuk membuka tab atau formulir tertentu di halaman tujuan. */
  query?: Record<string, string>
}

const router = useRouter()
const ionRouter = useIonRouter()
const lots = ref<SiteplanLot[]>([])
const loadState = ref<LoadState>('loading')
const loadError = ref('')
const loggingOut = ref(false)

// Widget ditentukan registri berdasarkan role. Data pembeli hanya diambil bila role punya widget yang memakainya.
const { roleLoading, widgets, hasWidgets } = useRoleWidgets('beranda-admin')
const buyer = useAdminBuyerData()
const { buyerDataLoading, loadBuyerData } = buyer
provide(ADMIN_DASHBOARD_KEY, buyer)
watch(hasWidgets, (allowed) => { if (allowed) void loadBuyerData() }, { immediate: true })
const menuPlay = ref(false)
let menuFrame = 0
let requestSequence = 0
let isUnmounted = false

const today = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}).format(new Date())

const totalUnits = computed(() => lots.value.length)

const inventory = computed<InventoryStatus[]>(() => {
  const counts = lots.value.reduce(
    (result, lot) => {
      const status = normalizeLotStatus(lot.status)
      if (status === 'available' || status === 'booking' || status === 'sold') {
        result[status] += 1
      }
      return result
    },
    { available: 0, booking: 0, sold: 0 },
  )

  const items: InventoryStatus[] = [
    { key: 'available', label: 'Tersedia', value: counts.available, percentage: 0 },
    { key: 'booking', label: 'Dipesan', value: counts.booking, percentage: 0 },
    { key: 'sold', label: 'Terjual', value: counts.sold, percentage: 0 },
  ]

  if (totalUnits.value === 0) return items

  return items.map((item) => ({
    ...item,
    percentage: Number(((item.value / totalUnits.value) * 100).toFixed(1)),
  }))
})

/** Warna status sama dengan denah. Warna saja tidak cukup, jadi label selalu ikut tampil. */
const statusColor = (status: InventoryStatus['key']) => getLotStatusColor({ status })

/** Empat aksi tersering. Fitur lain ada di tab Lainnya. */
const quickActions: QuickAction[] = [
  { id: 'klien', label: 'Tambah klien', gold: true, routeName: 'AdminPembeli', query: { action: 'tambah' } },
  { id: 'pembayaran', label: 'Pembayaran', routeName: 'AdminKeuangan', query: { tab: 'verification', status: 'pending' } },
  { id: 'spk', label: 'SPK', gold: true, routeName: 'AdminSPK' },
  { id: 'survei', label: 'Survei', gold: true, routeName: 'AdminSurvei' },
]

const { counts: badgeCounts } = useAdminTaskBadges()

const menuItems = computed(() => {
  const routeNames = new Set(router.getRoutes().map((route) => route.name))
  return quickActions.map(({ id, label, gold, routeName }) => ({
    id,
    label,
    gold,
    badge: badgeCounts.value[id as keyof typeof badgeCounts.value],
    disabled: !routeNames.has(routeName),
  }))
})

const inventoryDescription = computed(() => {
  const [available, booking, sold] = inventory.value
  return `Total ${totalUnits.value} unit: ${available.value} tersedia, ${booking.value} dipesan, dan ${sold.value} terjual.`
})

async function loadInventory(forceRefresh = false, { silent = false }: LoadOptions = {}) {
  const requestId = ++requestSequence
  const hasExistingData = lots.value.length > 0
  if (!silent) loadError.value = ''

  // Pembaruan otomatis atau paksa: tampilan lama tetap ada sampai data baru tiba.
  if (!((silent || forceRefresh) && hasExistingData)) {
    loadState.value = 'loading'
  }

  try {
    const records = await getLots({ forceRefresh })
    if (isUnmounted || requestId !== requestSequence) return

    lots.value = records
    loadError.value = ''
    loadState.value = records.length === 0 ? 'empty' : 'success'
  } catch (error) {
    if (isUnmounted || requestId !== requestSequence) return

    if (silent && hasExistingData) return

    if (hasExistingData) {
      loadError.value =
        error instanceof Error ? error.message : 'Data inventaris gagal diperbarui.'
      loadState.value = 'success'
    } else {
      loadState.value = 'error'
      loadError.value =
        error instanceof Error ? error.message : 'Data inventaris tidak dapat dimuat.'
    }
  }
}

function openQuickAction(id: MenuIllustrationName) {
  const action = quickActions.find((item) => item.id === id)
  if (!action || !router.getRoutes().some((route) => route.name === action.routeName)) return

  // nt: lihat openTask. Tanpa ini ketukan kedua tidak membuka ulang tab atau formulirnya.
  void router.push({
    name: action.routeName,
    query: action.query && { ...action.query, nt: String(Date.now()) },
  })
}

async function logout() {
  if (loggingOut.value) return

  loggingOut.value = true
  try {
    await authService.logout()
    ionRouter.replace('/login')
  } finally {
    loggingOut.value = false
  }
}

onMounted(() => {
  // Satu frame setelah tampil, agar menu punya keadaan awal untuk dianimasikan.
  menuFrame = requestAnimationFrame(() => {
    menuFrame = requestAnimationFrame(() => { menuPlay.value = true })
  })
  void loadInventory()
})

// Tugas yang sudah diselesaikan di halaman lain hilang saat admin kembali ke sini.
onIonViewWillEnter(() => {
  if (hasWidgets.value && !buyerDataLoading.value) void loadBuyerData(true)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(menuFrame)
  isUnmounted = true
  requestSequence += 1
})

const startChecklist = ref<InstanceType<typeof AdminStartChecklist> | null>(null)

useRealtimeRefresh(
  [
    'lots', 'blocks', 'lot_transactions', 'spk_requests', 'customers', 'payments',
    'installment_schedules', 'survey_requests', 'purchase_cancellation_requests',
  ],
  () => Promise.all([loadInventory(true, { silent: true }), hasWidgets.value ? loadBuyerData(true) : undefined, startChecklist.value?.refresh()]),
)

</script>

<template>
  <ion-page class="pl-admin">
    <AppHeader variant="admin" title="PoliLand Kairagi" :show-back="false" />

    <ion-content class="dashboard-content" :fullscreen="false">
      <main class="dash">
        <!-- 1. Banner -->
        <section class="banner" aria-labelledby="banner-title">
          <div class="banner__top">
            <p class="banner__date">{{ today }}</p>
            <button
              type="button"
              class="banner__logout"
              :disabled="loggingOut"
              :aria-label="loggingOut ? 'Sedang keluar' : 'Keluar dari akun'"
              @click="logout"
            >
              <IonIcon :icon="logOutOutline" aria-hidden="true" />
            </button>
          </div>
          <h1 id="banner-title" class="banner__title">Selamat datang, Admin</h1>
          <button type="button" class="banner__cta" @click="router.push({ name: 'AdminSiteplan' })">Lihat denah</button>
        </section>

        <!-- 2. Bar status kaveling -->
        <section class="inventory" aria-labelledby="inventory-title">
          <h2 id="inventory-title" class="sr-only">Inventaris kaveling</h2>

          <div v-if="loadState === 'loading'" role="status" aria-label="Memuat inventaris">
            <Skeleton height="98px" border-radius="12px" />
          </div>

          <template v-else-if="loadState === 'success'">
            <div class="bar">
              <dl class="bar__cols">
                <div v-for="item in inventory" :key="item.key" class="bar__col">
                  <dt>
                    <span class="bar__dot" :style="{ background: statusColor(item.key) }" aria-hidden="true"></span>
                    {{ item.label }}
                  </dt>
                  <dd class="bar__value">{{ item.value.toLocaleString('id-ID') }}</dd>
                  <dd class="bar__note">{{ item.percentage.toLocaleString('id-ID') }}%</dd>
                </div>
              </dl>
              <div class="bar__meter" role="img" :aria-label="inventoryDescription">
                <span
                  v-for="item in inventory"
                  v-show="item.percentage > 0"
                  :key="item.key"
                  :style="{ width: `${item.percentage}%`, background: statusColor(item.key) }"
                ></span>
              </div>
            </div>
            <p v-if="loadError" class="inventory__warn" role="status">
              Data terakhir tetap ditampilkan. Pembaruan terbaru gagal dimuat.
            </p>
          </template>

          <AppNotice v-else-if="loadState === 'error'" tone="error" title="Inventaris belum dapat dimuat">
            <p>{{ loadError }}</p>
            <AppButton size="small" @click="loadInventory(true)">Coba lagi</AppButton>
          </AppNotice>

          <EmptyState
            v-else
            kind="lots"
            compact
            title="Belum ada kaveling terdaftar"
            description="Data inventaris akan muncul setelah kaveling ditambahkan."
          />
        </section>

        <!-- 3. Menu pintas -->
        <HomeMenu :play="menuPlay" :items="menuItems" label="Menu admin" @select="openQuickAction" />

        <div class="agenda-slot">
          <AdminStartChecklist ref="startChecklist" class="start-slot" />
        </div>

        <!-- Tidak tampil sama sekali bila tidak ada jadwal. -->
        <div class="agenda-slot">
          <SurveyAgendaCard variant="admin" />
        </div>

        <!-- 4. Isi -->
        <!-- 4. Isi: widget ditentukan registri berdasarkan role -->
        <div v-if="roleLoading" class="dash__skeleton" role="status" aria-label="Memuat widget">
          <Skeleton v-for="n in 3" :key="n" height="120px" border-radius="12px" />
        </div>
        <div v-else class="dash__sections">
          <ScrollReveal v-for="widget in widgets" :key="widget.id" :class="widget.area ? `area-${widget.area}` : ''">
            <component :is="widget.component" />
          </ScrollReveal>
        </div>
      </main>

      <!-- Penutup: bukit dan matahari yang sama dengan Beranda publik. -->
      <footer class="dash-footer" aria-hidden="true">
        <SceneBackdrop class="dash-footer__scene" height="100%" :sway="false" />
      </footer>
    </ion-content>
    <MobileTabBar variant="admin" />
  </ion-page>
</template>

<style scoped>
/* Satu lembar putih menyambung; jarak antar-section cukup dari ruang kosong. */
.dashboard-content {
  --background: var(--surface-primary);
  --padding-bottom: 0px;
}

.dash {
  width: min(100%, var(--container-max));
  margin-inline: auto;
  color: var(--text-primary);
  font-family: var(--font-ui);
}

.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}

button {
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
button:focus-visible {
  outline: 3px solid var(--poliland-green);
  outline-offset: 2px;
}

/* ---------- banner ---------- */
.banner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 12px 12px 0;
  padding: var(--space-3) var(--space-5) var(--space-5);
  border-radius: var(--radius-card);
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(203, 160, 68, 0.3), rgba(203, 160, 68, 0) 62%),
    var(--surface-forest);
  color: var(--on-forest);
}
.banner__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-3);
  width: 100%;
}
.banner__date { margin: 0; color: var(--poliland-gold-soft); font-size: var(--text-sm); }
.banner__logout {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  margin-right: calc(-1 * var(--space-2));
  border: 1px solid rgba(244, 241, 232, 0.3);
  border-radius: var(--radius-control);
  background: transparent;
  color: var(--on-forest);
  font-size: 1.25rem;
  cursor: pointer;
  transition: transform var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out);
}
.banner__logout:active:not(:disabled) { transform: scale(0.94); background: rgba(244, 241, 232, 0.12); }
.banner__logout:disabled { opacity: 0.5; cursor: not-allowed; }
.banner__title {
  margin: var(--space-2) 0 0;
  font-family: var(--font-display);
  font-size: clamp(27px, 7.6vw, 38px);
  font-weight: 650;
  line-height: 1.12;
  letter-spacing: -0.02em;
  text-wrap: balance;
}
.banner__cta {
  min-height: 44px;
  margin-top: var(--space-4);
  padding: 0 var(--space-5);
  border: 0;
  border-radius: var(--radius-control);
  background: var(--poliland-gold);
  color: var(--ink);
  font: 700 14px/1 var(--font-ui);
  cursor: pointer;
  transition: transform var(--dur-fast) var(--ease-out);
}
.banner__cta:active { transform: scale(0.96); }
.banner button:focus-visible { outline-color: var(--poliland-gold-soft); }

/* ---------- bar angka ---------- */
.inventory { padding: 10px 12px 0; }
.inventory__warn { margin: var(--space-2) 0 0; color: var(--poliland-gold-text); font-size: var(--text-sm); }

.bar {
  padding: 12px 0;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--surface-primary);
  box-shadow: var(--shadow-sm);
}
.bar__cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; }
.bar__col { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 0 6px; text-align: center; }
.bar__col + .bar__col { border-left: 1px solid var(--border-default); }
.bar__col dt { color: var(--text-secondary); font-size: var(--text-xs); line-height: 1.3; }
.bar__col dd { margin: 0; }
/* Angka tampil di atas labelnya, urutan baca tetap label lalu nilai. */
.bar__col .bar__value {
  order: -1;
  color: var(--poliland-green);
  font-family: var(--font-display);
  font-size: 1.375rem;
  font-weight: 650;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.bar__note { color: var(--text-secondary); font-size: var(--text-2xs); line-height: 1.3; font-variant-numeric: tabular-nums; text-wrap: balance; }
.bar__dot { display: inline-block; width: 8px; height: 8px; margin-right: 3px; border-radius: 3px; }
.bar__meter {
  display: flex;
  gap: 2px;
  height: 6px;
  margin: 10px 12px 0;
  overflow: hidden;
  border-radius: var(--radius-pill);
  background: var(--surface-muted);
}
.bar__meter span { min-width: 4px; }

.agenda-slot { padding: 0 20px; }
.start-slot { margin-top: var(--space-3); }
.agenda-slot > :deep(.agenda) { margin: var(--space-3) 0 0; }

/* ---------- section ---------- */
.dash__sections { display: grid; grid-template-columns: minmax(0, 1fr); }
.dash__sections > * { min-width: 0; }
.dash__skeleton { display: grid; gap: var(--space-2); padding: 24px 20px 0; }

@media (min-width: 1024px) {
  .dash__sections {
    grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
    grid-template-areas: 'tasks clients' 'activity clients';
    align-content: start;
    align-items: start;
  }
  .area-tasks { grid-area: tasks; }
  .area-clients { grid-area: clients; }
  .area-activity { grid-area: activity; }
}

/* ---------- footer ---------- */
.dash-footer {
  position: relative;
  height: calc(210px + var(--safe-bottom));
  overflow: hidden;
  /* Putih memudar ke krem agar footer menyambung tanpa garis batas. */
  background: linear-gradient(180deg, var(--surface-primary) 0%, var(--pl-paper) 55%);
}
.dash-footer__scene :deep(.sun) {
  top: 0;
  right: -90px;
  width: 260px;
  height: 200px;
  background: radial-gradient(closest-side, rgba(244, 214, 154, 0.7), rgba(244, 214, 154, 0));
}

@media (prefers-reduced-motion: reduce) {
  .banner__logout:active:not(:disabled),
  .banner__cta:active { transform: none; }
}
</style>
