<template>
  <MarketingPageLayout title="Laporan" tab-variant="head" @refresh="load()">
    <nav class="mk-tabs" role="tablist" aria-label="Jenis laporan">
      <button type="button" role="tab" :aria-selected="tab === 'money'" @click="tab = 'money'">Uang</button>
      <button type="button" role="tab" :aria-selected="tab === 'sales'" @click="tab = 'sales'">Penjualan</button>
      <button type="button" role="tab" :aria-selected="tab === 'regions'" @click="tab = 'regions'">Wilayah</button>
      <button type="button" role="tab" :aria-selected="tab === 'performance'" @click="tab = 'performance'">Pemasar</button>
    </nav>

    <Reveal :order="1">
      <!-- Wilayah mencakup seluruh perusahaan; peringkat pemasar tidak disaring per orang. -->
      <PeriodFilter
        :key="filterKind"
        :members="tab === 'performance' ? [] : members"
        :initial="tab === 'regions' ? 'all' : 'month'"
        :with-all="tab === 'regions'"
        :all-label="tab === 'regions' ? 'Semua konsumen' : 'Semua pemasar'"
        @change="onFilter"
      />
    </Reveal>

    <StatusIllustration v-if="loading && !report" variant="processing" title="Memuat laporan" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Laporan belum dapat dimuat" :on-action="() => load()" />

    <template v-else-if="report">
      <HeadMoney
        v-if="tab === 'money'"
        :from="report.period.from"
        :to="report.period.to"
        :marketing-id="selectedMemberId"
        :team="report.team"
        :trend="cashTrend"
        :bucket="report.period.bucket"
        :pending-count="Number(s.payments_pending_count)"
        :pending-amount="Number(s.payments_pending_amount)"
        :initial-flow="query.flow === 'out' ? 'out' : 'in'"
        @open-client="(id) => router.push(`/kepala-marketing/clients/${id}`)"
      />

      <!-- STATISTIK PENJUALAN -->
      <template v-else-if="tab === 'sales'">
        <section class="mk-section">
          <SectionHeader title="Nilai penjualan" />
          <div class="mk-grid">
            <StatCard label="Total nilai kontrak" :value="formatRupiahShort(s.contract_value)" accent />
            <StatCard label="Kaveling terjual" :value="s.units_sold" :hint="`${s.units_booked} dipesan · ${s.units_paid_off} lunas`" />
            <StatCard label="Kontrak tunai" :value="formatRupiahShort(s.cash_contract_value)" :hint="`${s.cash_units} kaveling`" />
            <StatCard label="Kontrak cicilan" :value="formatRupiahShort(s.installment_contract_value)" :hint="`${s.installment_units} kaveling`" />
          </div>
          <p class="mk-muted">Nilai kontrak adalah harga kaveling yang dipesan, belum tentu sudah dibayar.</p>
        </section>

        <section class="mk-section">
          <SectionHeader title="Prospek dan SPK" />
          <div class="mk-grid">
            <StatCard label="Semua klien tim" :value="s.total_clients" />
            <StatCard label="Klien baru" :value="s.new_clients" />
            <StatCard label="SPK diajukan" :value="s.spk_submitted" />
            <StatCard label="SPK terkonfirmasi" :value="s.spk_approved" />
          </div>
        </section>

        <section class="mk-charts">
          <BarChart title="Nilai kontrak per periode" orientation="vertical" :items="trend('contract_value')" :formatter="formatRupiahShort" label-header="Periode" value-header="Nilai kontrak" />
          <BarChart title="Kaveling terjual per periode" orientation="vertical" :items="trend('units_sold')" label-header="Periode" value-header="Kaveling" />
          <BarChart title="SPK terkonfirmasi per periode" orientation="vertical" :items="trend('spk_approved')" label-header="Periode" value-header="SPK" />
          <BarChart title="Nilai kontrak per pemasar" :items="teamBars('contract_value')" :formatter="formatRupiahShort" label-header="Pemasar" value-header="Nilai kontrak" />
        </section>
      </template>

      <!-- ASAL KONSUMEN -->
      <ConsumerOrigin
        v-else-if="tab === 'regions'"
        :regions="report.regions"
        :sources="report.region_sources"
        :member-name="selectedMemberName"
      />

      <!-- PERFORMA MARKETING -->
      <HeadTeamRanking v-else :members="ranked" />
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import Reveal from '@/components/ui/Reveal.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useIonRouter } from '@ionic/vue'
import HeadMoney from '@/components/marketing/head/HeadMoney.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useOwnRouteQuery } from '@/composables/useOwnRouteQuery'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import PeriodFilter from '@/components/marketing/shared/PeriodFilter.vue'
import StatCard from '@/components/ui/StatCard.vue'
import BarChart from '@/components/marketing/shared/BarChart.vue'
import HeadTeamRanking from '@/components/marketing/head/HeadTeamRanking.vue'
import ConsumerOrigin from '@/components/marketing/head/ConsumerOrigin.vue'
import { bucketLabel, useMarketingReport } from '@/composables/useMarketingReport'
import { useReportDetails } from '@/composables/useReportDetails'
import { getTeamMembers, type TeamMember } from '@/services/marketing/marketingCrmService'
import { formatRupiahShort } from '@/utils/marketingStatus'

const query = useOwnRouteQuery()
type Tab = 'money' | 'sales' | 'regions' | 'performance'
const tabFromQuery = (): Tab =>
  (['sales', 'regions', 'performance'] as const).find((t) => t === query.value.tab) ?? 'money'
const router = useIonRouter()
const tab = ref<Tab>(tabFromQuery())
/* Uang dan Penjualan berbagi filter, jadi pilihan tidak hilang saat berpindah. */
const filterKind = computed(() => (tab.value === 'regions' || tab.value === 'performance' ? tab.value : 'report'))
watch(query, () => (tab.value = tabFromQuery()))
const { report, loading, error, load, s, range } = useMarketingReport()
const members = ref<TeamMember[]>([])

const selectedMemberId = ref<string | null>(null)
const selectedMemberName = computed(() => members.value.find((m) => m.id === selectedMemberId.value)?.full_name ?? '')
function onFilter(next: { from: string; to: string; marketingId: string | null }) {
  selectedMemberId.value = next.marketingId
  load(next)
}

const cashTrend = computed(() => {
  const r = report.value
  return r ? r.trend.map((t) => ({ label: bucketLabel(t.bucket, r.period.bucket), value: Number(t.cash_in), bucket: t.bucket })) : []
})
const { trend, memberDetails } = useReportDetails(report, () => range.value.marketingId)
const ranked = computed(() => (report.value?.team ?? []).filter((m) => m.role === 'marketing'))
function teamBars(key: 'contract_value') {
  return ranked.value.map((m) => ({ label: m.full_name, value: Number(m[key]), details: memberDetails(m.id) })).sort((a, b) => b.value - a.value)
}
onMounted(async () => {
  try {
    members.value = (await getTeamMembers()).filter((m) => m.role === 'marketing')
  } catch { /* filter Marketing opsional */ }
})

useRealtimeRefresh(
  ['customers', 'customer_followups', 'customer_crm_status_history', 'lot_transactions', 'spk_requests', 'payments', 'installment_schedules', 'marketing_commissions', 'survey_requests'],
  () => load(undefined, { silent: true }),
)

</script>

<style scoped>
.mk-charts { display: grid; gap: 12px; }
@media (min-width: 720px) { .mk-charts { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
</style>
