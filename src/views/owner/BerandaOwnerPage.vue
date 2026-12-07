<template>
  <ion-page class="pl-marketing">
    <AppHeader variant="marketing" title="PoliLand Kairagi" :show-back="false" />
    <AppPullRefresh scoped :refresh-handler="refresh" />

    <ion-content :fullscreen="false" class="ow-content">
      <main class="ow-dash">
        <!-- 1. Banner -->
        <section class="banner" aria-labelledby="banner-title">
          <p class="banner__date">{{ today }}</p>
          <h1 id="banner-title" class="banner__title">Halo, {{ ownerName }}</h1>
          <button type="button" class="banner__cta" @click="go('/owner/siteplan')">Lihat denah</button>
        </section>

        <!-- 2. Bar status kaveling -->
        <div v-if="loading && !loaded" class="ow-pad" role="status" aria-label="Memuat ringkasan">
          <Skeleton height="98px" border-radius="12px" />
        </div>
        <div v-else-if="error && !loaded" class="ow-pad">
          <StatusIllustration :variant="resolveErrorVariant(error)" title="Ringkasan belum dapat dimuat" :on-action="() => load()" />
        </div>
        <p v-else-if="!inventory.total" class="ow-pad mk-muted">Belum ada data kaveling.</p>
        <section v-else class="bar" aria-label="Status kaveling">
          <ul class="bar__cols">
            <li v-for="part in parts" :key="part.status">
              <button type="button" :aria-label="`${part.label}: ${part.count} unit, ${share(part.count)}. Lihat daftarnya`" @click="go('/owner/kavling', { status: part.status })">
                <strong><CountUp :value="String(part.count)" :duration="900" /></strong>
                <span><i :style="{ background: part.color }" aria-hidden="true" />{{ part.label }}</span>
                <small>{{ share(part.count) }}</small>
              </button>
            </li>
          </ul>
          <div class="bar__meter" aria-hidden="true">
            <span v-for="part in parts" v-show="part.count" :key="part.status" :style="{ flexGrow: part.count, background: part.color }" />
          </div>
        </section>

        <!-- 3. Menu -->
        <HomeMenu :play="menuPlay" :items="MENU" label="Menu Pemilik" @select="openMenu" />

        <OwnerStartChecklist class="ow-start" />

        <template v-if="loaded">
          <div v-if="pendingSpk" class="ow-pad">
            <button type="button" class="ow-task" @click="go('/owner/data/pembeli', { spk: 'menunggu' })">
              <span><strong>{{ pendingSpk }} SPK</strong> menunggu keputusan Admin</span>
              <span aria-hidden="true">›</span>
            </button>
          </div>

          <Reveal :order="1">
            <section class="ow-block" aria-label="Keuangan">
              <SectionHeader :title="`Keuangan ${year}`" />
              <div class="mk-grid">
                <StatCard label="Uang masuk" :value="cashIn === null ? '–' : formatRupiahShort(cashIn)" :hint="cashError || 'sudah diverifikasi'" clickable @open="go('/owner/penjualan', { tab: 'payments' })" />
                <StatCard label="Nilai kontrak" :value="formatRupiahShort(yearSummary.contractValue)" clickable @open="go('/owner/penjualan')" />
                <StatCard label="Sisa tagihan" :value="formatRupiahShort(outstanding)" hint="semua tahun" clickable @open="go('/owner/penjualan', { tab: 'payments' })" />
              </div>
            </section>
          </Reveal>

          <Reveal :order="2">
            <div class="ow-block">
              <BarChart title="Penjualan per bulan" :subtitle="`${yearSummary.units} transaksi di ${year}`" orientation="vertical" :items="monthlySales" label-header="Bulan" value-header="Transaksi" show-values />
            </div>
          </Reveal>

          <Reveal :order="3">
            <section class="ow-block" aria-label="Penjualan terbaru">
              <SectionHeader title="Penjualan terbaru">
                <button type="button" class="mk-link" @click="go('/owner/penjualan')">Lihat semua</button>
              </SectionHeader>
              <OwnerSalesTable :rows="latestSales" empty-text="Belum ada penjualan. Transaksi baru akan muncul di sini." />
            </section>
          </Reveal>
        </template>
      </main>

      <!-- Penutup: bukit dan matahari seperti beranda -->
      <div class="ow-footer" aria-hidden="true">
        <SceneBackdrop class="ow-footer__scene" height="100%" :sway="false" />
      </div>
    </ion-content>

    <MobileTabBar variant="owner" />
  </ion-page>
</template>

<script setup lang="ts">
import OwnerStartChecklist from '@/components/owner/OwnerStartChecklist.vue'
import { computed, onMounted, ref } from 'vue'
import { IonContent, IonPage, useIonRouter } from '@ionic/vue'
import AppHeader from '@/components/common/AppHeader.vue'
import AppPullRefresh from '@/components/common/AppPullRefresh.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import BarChart from '@/components/marketing/shared/BarChart.vue'
import OwnerSalesTable from '@/components/owner/OwnerSalesTable.vue'
import CountUp from '@/components/ui/CountUp.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatCard from '@/components/ui/StatCard.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useOwnerData } from '@/composables/useOwnerData'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { financialLedgerService } from '@/services/Finance/financialLedgerService'
import { getLotStatusColor } from '@/utils/siteplan'
import { currentMakassarDay, summarizeCashflow } from '@/utils/financialCashflow'
import { formatRupiahShort } from '@/utils/marketingStatus'
import { inRange, isPendingSpk, monthlySeries, periodOfYear, summarizeSales } from '@/utils/ownerReport'

const router = useIonRouter()
const { firstName } = useCurrentUser()
const ownerName = computed(() => firstName.value || 'Pemilik')
const { clients, sales, inventory, loading, loaded, error, load } = useOwnerData()

const year = Number(currentMakassarDay().slice(0, 4))
const yearRange = periodOfYear(year)
const yearSummary = computed(() => summarizeSales(sales.value.filter((sale) => inRange(sale.date, yearRange))))
const monthlySales = computed(() => monthlySeries(sales.value, year))
const outstanding = computed(() => summarizeSales(sales.value).remaining)
const pendingSpk = computed(() => clients.value.reduce((total, client) => total + (client.spks?.filter((spk) => isPendingSpk(spk.status)).length ?? 0), 0))
const latestSales = computed(() => sales.value.slice(0, 5))

const parts = computed(() => [
  { status: 'available', label: 'Tersedia', count: inventory.value.available, color: getLotStatusColor({ status: 'available' }) },
  { status: 'booking', label: 'Dipesan', count: inventory.value.booking, color: getLotStatusColor({ status: 'booking' }) },
  { status: 'sold', label: 'Terjual', count: inventory.value.sold, color: getLotStatusColor({ status: 'sold' }) },
])

const today = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())

const MENU: Array<{ id: MenuIllustrationName; label: string; gold?: boolean }> = [
  { id: 'denah', label: 'Denah' },
  { id: 'lokasi', label: 'Kaveling', gold: true },
  { id: 'minat', label: 'Penjualan' },
  { id: 'pembayaran', label: 'Pembayaran', gold: true },
  { id: 'pembeli', label: 'Pembeli', gold: true },
  { id: 'tim', label: 'Tim' },
  { id: 'akun', label: 'Profil', gold: true },
  { id: 'pengaturan', label: 'Pengaturan' },
]
const MENU_ROUTES: Partial<Record<MenuIllustrationName, string>> = {
  denah: '/owner/siteplan',
  lokasi: '/owner/kavling',
  minat: '/owner/penjualan',
  pembayaran: '/owner/penjualan?tab=payments',
  pembeli: '/owner/data/pembeli',
  tim: '/admin/akses-tim',
  akun: '/akun',
  pengaturan: '/pengaturan',
}
const menuPlay = ref(false)
function openMenu(id: MenuIllustrationName) {
  const path = MENU_ROUTES[id]
  if (path) go(path)
}

function share(count: number) {
  const percent = (count / inventory.value.total) * 100
  return `${percent.toLocaleString('id-ID', { maximumFractionDigits: percent < 10 ? 1 : 0 })}%`
}

const cashIn = ref<number | null>(null)
const cashError = ref('')
async function loadCash() {
  try {
    const entries = await financialLedgerService.listBetween(yearRange.from, yearRange.to)
    cashIn.value = summarizeCashflow(entries).grossIncome
    cashError.value = ''
  } catch (cause) {
    console.error('[Beranda Owner] Riwayat uang gagal dimuat:', cause)
    if (cashIn.value === null) cashError.value = 'Belum dapat dimuat. Tarik layar untuk mencoba lagi.'
  }
}

function go(path: string, query?: Record<string, string>) {
  router.push(query ? `${path}?${new URLSearchParams(query).toString()}` : path)
}

function refresh() {
  void load()
  void loadCash()
}

onMounted(() => {
  // Dua frame agar menu punya keadaan awal untuk dianimasikan.
  requestAnimationFrame(() => requestAnimationFrame(() => { menuPlay.value = true }))
  void loadCash()
})
useRealtimeRefresh(['payments', 'lot_transactions'], loadCash)
</script>

<style scoped>
.ow-start { margin: 12px 12px 0; }
.ow-content { --background: var(--surface-primary); --padding-bottom: 0px; }
.ow-dash { width: min(100%, var(--tablet-max)); margin-inline: auto; color: var(--text-primary); font-family: var(--font-ui); }
.ow-pad { margin: 0; padding: 10px 12px 0; }
.ow-block { padding: 24px 20px 0; }

/* ---------- banner (sama dengan Beranda Admin) ---------- */
.banner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 12px 12px 0;
  padding: 16px 20px 20px;
  border-radius: var(--radius-card);
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(203, 160, 68, 0.3), rgba(203, 160, 68, 0) 62%),
    var(--surface-forest);
  color: var(--on-forest);
}
.banner__date { margin: 0; color: var(--poliland-gold-soft); font-size: var(--text-sm); }
.banner__title { margin: 8px 0 0; font-family: var(--font-display); font-size: clamp(27px, 7.6vw, 38px); font-weight: 650; line-height: 1.12; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.banner__cta { min-height: 44px; margin-top: 16px; padding: 0 20px; border: 0; border-radius: var(--radius-control); background: var(--poliland-gold); color: var(--ink); font: 700 14px/1 var(--font-ui); cursor: pointer; }

/* ---------- bar status: nilai di atas label ---------- */
.bar { margin: 10px 12px 0; padding-bottom: 12px; border: 1px solid var(--border-default); border-radius: 12px; box-shadow: var(--shadow-sm); }
.bar__cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; padding: 0; list-style: none; }
.bar__cols li + li { border-left: 1px solid var(--border-default); }
.bar__cols button { display: flex; width: 100%; flex-direction: column; align-items: center; gap: 3px; padding: 12px 4px 10px; border: 0; border-radius: 11px; background: none; color: var(--text-secondary); font: inherit; cursor: pointer; }
.bar__cols button:active { background: var(--green-50); }
.bar__cols strong { color: var(--poliland-green); font-family: var(--font-display); font-size: 1.375rem; font-weight: 650; line-height: 1.1; font-variant-numeric: tabular-nums; }
.bar__cols span { font-size: var(--text-xs); }
.bar__cols i { display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 3px; }
.bar__cols small { font-size: var(--text-2xs); font-variant-numeric: tabular-nums; }
.bar__meter { display: flex; gap: 2px; height: 6px; margin: 0 12px; overflow: hidden; border-radius: var(--radius-pill); background: var(--surface-muted); }
.bar__meter span { flex-basis: 0; min-width: 4px; }

.ow-task { display: flex; width: 100%; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border: 1px solid var(--border-default); border-radius: 12px; background: var(--gold-50); color: var(--text-primary); font: 500 var(--text-sm)/1.4 var(--font-ui); text-align: left; cursor: pointer; }
.ow-task:active { transform: scale(0.98); }

.ow-dash button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.ow-dash button:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
.ow-dash .banner__cta:focus-visible { outline: 3px solid var(--poliland-gold-soft); outline-offset: 2px; }

/* ---------- footer ---------- */
.ow-footer { position: relative; height: calc(200px + var(--safe-bottom)); margin-top: 24px; overflow: hidden; background: linear-gradient(180deg, var(--surface-primary) 0%, var(--pl-paper) 55%); }
.ow-footer__scene :deep(.sun) { top: 0; right: -90px; width: 260px; height: 200px; background: radial-gradient(closest-side, rgba(244, 214, 154, 0.7), rgba(244, 214, 154, 0)); }
</style>
