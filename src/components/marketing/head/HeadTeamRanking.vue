<template>
  <section class="mk-section">
    <p class="mk-muted">Diurutkan dari penjualan terbanyak.</p>

    <p v-if="!members.length" class="mk-card mk-muted">Belum ada anggota pemasaran.</p>

    <ol v-else class="rank-list">
      <li v-for="(m, index) in pager.items" :key="m.id">
        <ScrollReveal :delay="Math.min(index, 8) * 60">
          <article class="rank-card">
            <header>
              <h3><MarketingLink :id="m.id" :name="m.full_name" /></h3>
              <p>{{ m.last_activity_at ? `Aktif ${formatRelative(m.last_activity_at)}` : 'Belum ada aktivitas' }}</p>
            </header>

            <dl class="rank-main">
              <div><dt>Kaveling terjual</dt><dd>{{ m.units_sold }}</dd></div>
              <div><dt>Nilai penjualan</dt><dd>{{ formatRupiahShort(m.contract_value) }}</dd></div>
            </dl>

            <button type="button" class="rank-open" aria-haspopup="dialog" @click="openDetail(m)">Rincian penjualan dan komisi</button>
          </article>
        </ScrollReveal>
      </li>
    </ol>

    <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" />

    <AppModal v-model="detailOpen" :title="selected?.full_name ?? ''" :show-footer="false">
      <template v-if="selected">
        <dl class="detail-stats">
          <div><dt>Total klien</dt><dd><button type="button" aria-label="Lihat daftar klien pemasar ini" @click="openList()">{{ selected.total_clients }} ›</button></dd></div>
          <div><dt>Berminat</dt><dd><button type="button" aria-label="Lihat klien yang berminat" @click="openList('group:warm')">{{ selected.interested }} ›</button></dd></div>
          <div><dt>Konversi</dt><dd>{{ selected.conversion_rate }}%</dd></div>
        </dl>

        <p v-if="detailError" class="detail-note">Rincian belum dapat dimuat. <button type="button" class="detail-retry" @click="loadDetail">Coba lagi</button></p>
        <p v-else-if="!detailReady" class="detail-note">Memuat rincian…</p>
        <p v-else-if="!entries.length" class="detail-note">Tidak ada penjualan pada periode ini.</p>

        <template v-else>
          <p class="detail-total"><span>Total komisi</span><strong>{{ formatRupiah(totalCommission) }}</strong></p>

          <ul class="detail-list">
            <li v-for="entry in entryPager.items" :key="entry.id">
              <div class="detail-line"><strong>Kaveling {{ entry.lot }}</strong><span>{{ formatRupiah(entry.price) }}</span></div>
              <p class="detail-client">
                <button v-if="entry.customerId" type="button" :aria-label="`Lihat data klien ${entry.customer}`" @click="openClient(entry.customerId)">{{ entry.customer }} ›</button>
                <span v-else>{{ entry.customer }}</span>
                <span>Dipesan {{ formatDate(entry.date) }}</span>
              </p>
              <p v-if="!entry.counted">Tidak masuk hitungan kaveling terjual.</p>

              <ul v-if="entry.commissions.length" class="detail-commissions">
                <li v-for="c in entry.commissions" :key="c.id">
                  <div class="detail-line"><strong>{{ c.title }}</strong><span>{{ formatRupiah(c.amount) }}</span></div>
                  <p>{{ c.formula }}</p>
                  <StatusBadge :label="commissionStatusLabel(c.status)" :tone="commissionStatusTone(c.status)" />
                </li>
              </ul>
              <p v-else>Komisi belum dicatat.</p>
            </li>
          </ul>

          <AppPagination v-model:page="entryPager.page" :total-pages="entryPager.totalPages" :total="entryPager.total" :page-size="entryPager.pageSize" label="Halaman rincian penjualan" />
        </template>
      </template>
    </AppModal>
  </section>
</template>

<script setup lang="ts">
import MarketingLink from '@/components/ui/MarketingLink.vue'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppModal from '@/components/ui/AppModal.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import ScrollReveal from '@/components/ui/ScrollReveal.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { usePagination } from '@/composables/usePagination'
import { listCommissions, listTeamTransactions, type MarketingReport } from '@/services/marketing/marketingCrmService'
import { commissionStatusLabel, commissionStatusTone, formatDate, formatRelative, formatRupiah, formatRupiahShort } from '@/utils/marketingStatus'
import { memberSalesEntries } from '@/utils/teamSales'

type Member = MarketingReport['team'][number]

const props = defineProps<{ members: MarketingReport['team']; from: string; to: string }>()
const pager = usePagination(computed(() => props.members), { pageSize: 6 })

const commissions = ref<any[]>([])
const transactions = ref<any[]>([])
const detailReady = ref(false)
const detailError = ref(false)
const detailOpen = ref(false)
const selected = ref<Member | null>(null)

const entries = computed(() => (selected.value
  ? memberSalesEntries(selected.value.id, transactions.value, commissions.value, props.from, props.to)
  : []))
const totalCommission = computed(() => entries.value.flatMap((e) => e.commissions).reduce((sum, c) => sum + c.amount, 0))
const entryPager = usePagination(entries, { pageSize: 5, resetOn: selected })

async function loadDetail() {
  detailError.value = false
  try {
    ;[commissions.value, transactions.value] = await Promise.all([listCommissions(), listTeamTransactions()])
    detailReady.value = true
  } catch {
    if (!detailReady.value) detailError.value = true
  }
}

function openDetail(member: Member) {
  selected.value = member
  detailOpen.value = true
  void loadDetail()
}

/* Lembar ditutup saat pindah ke data klien, lalu dibuka lagi begitu pengguna kembali. */
const route = useRoute()
const router = useRouter()
const origin = route.path
let reopen = false

function visit(path: string) {
  reopen = true
  detailOpen.value = false
  void router.push(path)
}

const openClient = (id: number) => visit(`/kepala-marketing/clients/${id}`)
const openList = (crm = '') => visit(`/kepala-marketing/clients?marketing=${selected.value?.id}${crm ? `&crm=${crm}` : ''}`)

watch(() => route.path, (path) => {
  if (!reopen || path !== origin) return
  reopen = false
  detailOpen.value = true
})

/* Induk memuat ulang laporan saat data berubah; rincian yang sedang terbuka ikut disegarkan. */
watch(() => props.members, (members) => {
  if (!detailOpen.value) return
  selected.value = members.find((m) => m.id === selected.value?.id) ?? selected.value
  void loadDetail()
})
</script>

<style scoped>
.rank-list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-3); }
@media (min-width: 720px) { .rank-list { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; } }
.rank-list li { min-width: 0; }

.rank-card { display: grid; gap: var(--space-3); padding: var(--space-4); border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-primary); box-shadow: var(--shadow-sm); }
.rank-card header { min-width: 0; }
.rank-card h3 { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 650; overflow-wrap: anywhere; }
.rank-card header p { margin: 2px 0 0; color: var(--text-secondary); font-size: var(--text-xs); }
.rank-main { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); margin: 0; }
.rank-main div { display: grid; align-content: space-between; gap: 4px; min-width: 0; }
.rank-main dt { color: var(--text-secondary); font-size: var(--text-xs); line-height: 1.3; }
.rank-main dd { margin: 0; font-size: 1.125rem; font-weight: 800; font-variant-numeric: lining-nums tabular-nums; overflow-wrap: anywhere; }

.rank-open { min-height: 44px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); color: var(--poliland-green); font: inherit; font-size: var(--text-sm); font-weight: 700; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.rank-open:active { transform: scale(0.97); }

.detail-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin: 0; border: 1px solid var(--border-default); border-radius: var(--radius-md); }
.detail-stats div { display: flex; flex-direction: column-reverse; padding: 8px 10px; }
.detail-stats div + div { border-left: 1px solid var(--border-default); }
.detail-stats dt { color: var(--text-secondary); font-size: var(--text-xs); }
.detail-stats dd { margin: 0; font-weight: 800; font-variant-numeric: lining-nums tabular-nums; }

.detail-stats button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--poliland-green); font: inherit; text-decoration: underline; cursor: pointer; touch-action: manipulation; }
.detail-stats button:active { opacity: 0.6; }
.detail-note { margin: var(--space-4) 0 0; color: var(--text-secondary); font-size: var(--text-sm); }
.detail-retry { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; touch-action: manipulation; }
.detail-total { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: var(--space-2); margin: var(--space-4) 0 0; }
.detail-total span { color: var(--text-secondary); font-size: var(--text-sm); }
.detail-total strong { color: var(--poliland-green); font-family: var(--font-display); font-size: 1.5rem; font-variant-numeric: lining-nums tabular-nums; }

.detail-list, .detail-commissions { list-style: none; margin: 0; padding: 0; }
.detail-list > li { padding: var(--space-4) 0; border-bottom: 1px solid var(--border-default); }
.detail-list p { margin: 2px 0 0; color: var(--text-secondary); font-size: var(--text-xs); line-height: 1.5; overflow-wrap: anywhere; }
.detail-list .detail-client { display: flex; flex-wrap: wrap; align-items: center; column-gap: var(--space-3); }
.detail-client button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--poliland-green); font: inherit; font-size: var(--text-sm); font-weight: 700; text-align: left; text-decoration: underline; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.detail-client button:active { opacity: 0.6; }
.detail-line { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-3); font-size: var(--text-sm); }
.detail-line strong { min-width: 0; font-weight: 700; }
.detail-line span { flex: none; font-weight: 700; font-variant-numeric: lining-nums tabular-nums; }
.detail-commissions { margin-top: var(--space-2); padding: 0 12px; border-radius: var(--radius-md); background: var(--green-50); }
.detail-commissions li { padding: 10px 0; }
.detail-commissions li + li { border-top: 1px solid var(--border-default); }
.detail-commissions li > :last-child { margin-top: 6px; }
</style>
