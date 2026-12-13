<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
import { computed, ref, watch } from 'vue'
import BuyerRegions from '@/components/owner/BuyerRegions.vue'
import { IonContent, IonPage, onIonViewWillEnter } from '@ionic/vue'
import AppHeader from '@/components/common/AppHeader.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import Reveal from '@/components/ui/Reveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { useOwnerData } from '@/composables/useOwnerData'
import { FUNNEL_STAGES, getFunnelSummary, getSpkIntake } from '@/services/funnelService'
import { currentMakassarDay } from '@/utils/financialCashflow'
import { availableYears, buyersOfSales, inRange, MONTH_NAMES, periodName, periodOfYear } from '@/utils/ownerReport'

/* ---------- asal pembeli per tahun dan bulan ---------- */

const { clients, sales, loading, loaded, error: buyersError, load: loadBuyers } = useOwnerData()
const currentYear = Number(currentMakassarDay().slice(0, 4))
const year = ref(currentYear)
const month = ref(0)
const years = computed(() => availableYears(sales.value, currentYear))
const periodBuyers = computed(() => {
  const range = periodOfYear(year.value, month.value)
  return buyersOfSales(sales.value.filter((sale) => inRange(sale.date, range)), clients.value)
})

/* ---------- ringkasan tahap pembelian ---------- */

const PERIODS = [7, 30, 90]
const days = ref(30)
const counts = ref<Record<string, number>>({})
const funnelState = ref<'loading' | 'ready' | 'unavailable' | 'error'>('loading')
let funnelRequest = 0

async function loadFunnel() {
  const request = ++funnelRequest
  if (funnelState.value !== 'ready') funnelState.value = 'loading'
  try {
    const result = await getFunnelSummary(days.value)
    if (request !== funnelRequest) return
    counts.value = result
    funnelState.value = 'ready'
  } catch (error) {
    console.error('[Minat] Gagal memuat ringkasan:', error)
    if (request !== funnelRequest) return
    funnelState.value = (error as { code?: string })?.code === 'PGRST202' ? 'unavailable' : 'error'
  }
}

/* ---------- SPK masuk, dari data SPK ---------- */

const spk = ref<{ client: number; marketing: number } | null>(null)
const spkFailed = ref(false)
let spkRequest = 0

async function loadSpk() {
  const request = ++spkRequest
  spkFailed.value = false
  try {
    const result = await getSpkIntake(days.value)
    if (request === spkRequest) spk.value = result
  } catch (error) {
    console.error('[Minat] Gagal memuat SPK masuk:', error)
    if (request !== spkRequest) return
    spk.value = null
    spkFailed.value = true
  }
}

watch(days, () => {
  spk.value = null
  void loadFunnel()
  void loadSpk()
})

const maxCount = computed(() => Math.max(1, ...FUNNEL_STAGES.map((s) => counts.value[s.key] ?? 0)))
const hasEvents = computed(() => FUNNEL_STAGES.some((s) => counts.value[s.key]))

onIonViewWillEnter(() => {
  void loadFunnel()
  void loadSpk()
})
</script>

<template>
  <ion-page class="pl-admin pl-sheet">
    <AppHeader variant="admin" title="PoliLand Kairagi" :show-back="false" />

    <ion-content :fullscreen="true">
      <AdminPageFill>
      <main class="mnt">
        <Reveal :order="0">
          <PageHeader title="Minat pembeli" show-back back-fallback="/admin/lainnya" back-label="Lainnya" />
        </Reveal>

        <Reveal :order="1">
          <section class="mnt__card" aria-labelledby="funnel-title">
            <h2 id="funnel-title">Tahap pembelian</h2>
            <p class="mnt__help">Jumlah sesi aplikasi pembeli yang sampai di tiap tahap. Tidak menyimpan nama atau akun.</p>

            <div v-choice-group class="mnt__periods" role="radiogroup" aria-label="Rentang waktu">
              <button v-for="period in PERIODS" :key="period" type="button" role="radio" :aria-checked="days === period" @click="days = period">
                {{ period }} hari
              </button>
            </div>

            <p v-if="funnelState === 'loading'" class="mnt__help" role="status">Memuat ringkasan...</p>
            <AppNotice v-else-if="funnelState === 'unavailable'" tone="info">
              Pencatatan belum diaktifkan.
            </AppNotice>
            <div v-else-if="funnelState === 'error'">
              <AppNotice tone="error">Ringkasan belum bisa dimuat.</AppNotice>
              <AppButton size="small" @click="loadFunnel">Coba lagi</AppButton>
            </div>
            <p v-else-if="!hasEvents" class="mnt__help">Belum ada catatan pada rentang ini.</p>
            <ol v-else class="mnt__funnel">
              <li v-for="stage in FUNNEL_STAGES" :key="stage.key">
                <div>
                  <span>{{ stage.label }}</span>
                  <strong>{{ (counts[stage.key] ?? 0).toLocaleString('id-ID') }}</strong>
                </div>
                <span class="mnt__bar" aria-hidden="true">
                  <span :style="{ transform: `scaleX(${(counts[stage.key] ?? 0) / maxCount})` }"></span>
                </span>
              </li>
            </ol>

            <h3 id="spk-title">SPK masuk</h3>
            <div v-if="spkFailed">
              <AppNotice tone="error">Jumlah SPK belum bisa dimuat.</AppNotice>
              <AppButton size="small" @click="loadSpk">Coba lagi</AppButton>
            </div>
            <template v-else>
              <dl class="mnt__spk" aria-labelledby="spk-title">
                <div>
                  <dt>Dari pembeli</dt>
                  <dd>{{ spk ? spk.client.toLocaleString('id-ID') : '…' }}</dd>
                </div>
                <div>
                  <dt>Dari pemasar</dt>
                  <dd>{{ spk ? spk.marketing.toLocaleString('id-ID') : '…' }}</dd>
                </div>
              </dl>
              <p class="mnt__help">Semua status, termasuk yang ditolak.</p>
            </template>
          </section>
        </Reveal>

        <Reveal :order="2">
          <div v-if="loading && !loaded" role="status" aria-label="Memuat asal pembeli">
            <Skeleton height="220px" border-radius="14px" />
          </div>
          <div v-else-if="buyersError && !loaded">
            <AppNotice tone="error">Asal pembeli belum bisa dimuat.</AppNotice>
            <AppButton size="small" @click="loadBuyers()">Coba lagi</AppButton>
          </div>
          <BuyerRegions v-else :buyers="periodBuyers" :period-label="periodName(year, month)">
            <template #filter>
              <div v-choice-group class="mk-chips" role="radiogroup" aria-label="Tahun">
                <button v-for="option in years" :key="option" type="button" class="mk-chip" role="radio" :aria-checked="year === option" @click="year = option">{{ option }}</button>
              </div>
              <label class="mk-field">
                <span>Bulan</span>
                <AppSelect v-model.number="month" class="mk-input">
                  <option :value="0">Semua bulan</option>
                  <option v-for="(name, index) in MONTH_NAMES" :key="name" :value="index + 1">{{ name }}</option>
                </AppSelect>
              </label>
            </template>
          </BuyerRegions>
        </Reveal>
      </main>
      </AdminPageFill>
    </ion-content>

    <MobileTabBar variant="admin" />
  </ion-page>
</template>

<style scoped>
.mnt {
  display: grid;
  align-content: start;
  gap: var(--space-4, 16px);
  width: min(100%, var(--tablet-max));
  margin-inline: auto;
  padding: 16px 16px calc(112px + var(--safe-bottom));
  color: var(--text-primary, #252525);
  font-family: var(--font-primary, 'Plus Jakarta Sans', sans-serif);
}

.mnt__card {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: var(--radius-card, 16px);
  background: var(--surface-primary, #fff);
}

.mnt h2 {
  margin: 0;
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 1.125rem;
  font-weight: 700;
}

.mnt h3 {
  margin: 4px 0 0;
  padding-top: 12px;
  border-top: 1px solid var(--border-default, #eae7e0);
  font-size: 0.875rem;
  font-weight: 700;
}

.mnt__spk {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: var(--radius-control, 12px);
}

.mnt__spk > div {
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 2px;
  padding: 10px 8px;
}

.mnt__spk > div + div {
  border-left: 1px solid var(--border-default, #eae7e0);
}

.mnt__spk dt {
  color: var(--text-secondary, #5f5f66);
  font-size: 0.75rem;
}

.mnt__spk dd {
  margin: 0;
  color: var(--poliland-green, #355a2c);
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 1.375rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.mnt__help {
  margin: 0;
  color: var(--text-secondary, #5f5f66);
  font-size: 0.8125rem;
  line-height: 1.55;
}

.mnt button {
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.mnt button:focus-visible {
  outline: 3px solid var(--poliland-green, #355a2c);
  outline-offset: 2px;
}

.mnt__periods {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.mnt__periods button {
  min-height: 44px;
  border: 1.5px solid var(--border-default, #eae7e0);
  border-radius: var(--radius-control, 12px);
  background: var(--surface-primary, #fff);
  color: var(--text-primary, #252525);
  font: 700 13px/1 inherit;
}

.mnt__periods button[aria-checked='true'] {
  border-color: var(--poliland-green, #355a2c);
  background: var(--status-success-bg, #eef5ec);
  color: var(--poliland-green, #355a2c);
}

.mnt__funnel {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.mnt__funnel li {
  display: grid;
  gap: 6px;
}

.mnt__funnel li > div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 0.8125rem;
}

.mnt__funnel strong {
  font-variant-numeric: tabular-nums;
}

.mnt__bar {
  display: block;
  height: 8px;
  overflow: hidden;
  border-radius: var(--radius-pill, 999px);
  background: var(--surface-muted, #f5f3ee);
}

.mnt__bar span {
  display: block;
  height: 100%;
  background: var(--poliland-green, #355a2c);
  transform-origin: left;
  transition: transform 240ms var(--ease-out, ease-out);
}

@media (prefers-reduced-motion: reduce) {
  .mnt__bar span { transition: none; }
}
</style>
