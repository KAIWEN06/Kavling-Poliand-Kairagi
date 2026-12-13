<template>
  <MarketingPageLayout title="Laporan" tab-variant="head" @refresh="load()">
    <nav v-choice-group class="mk-tabs" role="tablist" aria-label="Jenis laporan">
      <button type="button" role="tab" :aria-selected="tab === 'money'" @click="tab = 'money'">Transaksi</button>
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
        :pending-count="Number(s.payments_pending_count)"
        :pending-amount="Number(s.payments_pending_amount)"
        :initial-flow="query.flow === 'out' ? 'out' : 'in'"
        @open-client="(id) => router.push(`/kepala-marketing/clients/${id}`)"
      />

      <HeadSales
        v-else-if="tab === 'sales'"
        :from="report.period.from"
        :to="report.period.to"
        :marketing-id="selectedMemberId"
        :team="report.team"
        @open-client="(id) => router.push(`/kepala-marketing/clients/${id}`)"
      />

      <!-- ASAL KONSUMEN -->
      <ConsumerOrigin
        v-else-if="tab === 'regions'"
        :regions="report.regions"
        :sources="report.region_sources"
        :member-name="selectedMemberName"
        :from="report.period.from"
        :to="report.period.to"
        :marketing-id="selectedMemberId"
      />

      <!-- PERFORMA MARKETING -->
      <HeadTeamRanking v-else :members="ranked" :from="report.period.from" :to="report.period.to" />
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import Reveal from '@/components/ui/Reveal.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useIonRouter } from '@ionic/vue'
import HeadMoney from '@/components/marketing/head/HeadMoney.vue'
import HeadSales from '@/components/marketing/head/HeadSales.vue'
import { useOwnRouteQuery } from '@/composables/useOwnRouteQuery'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import PeriodFilter from '@/components/marketing/shared/PeriodFilter.vue'
import HeadTeamRanking from '@/components/marketing/head/HeadTeamRanking.vue'
import ConsumerOrigin from '@/components/marketing/head/ConsumerOrigin.vue'
import { useMarketingReport } from '@/composables/useMarketingReport'
import { getTeamMembers, type TeamMember } from '@/services/marketing/marketingCrmService'

const query = useOwnRouteQuery()
type Tab = 'money' | 'sales' | 'regions' | 'performance'
const tabFromQuery = (): Tab =>
  (['sales', 'regions', 'performance'] as const).find((t) => t === query.value.tab) ?? 'money'
const router = useIonRouter()
const tab = ref<Tab>(tabFromQuery())
/* Uang dan Penjualan berbagi filter, jadi pilihan tidak hilang saat berpindah. */
const filterKind = computed(() => (tab.value === 'regions' || tab.value === 'performance' ? tab.value : 'report'))
watch(query, () => (tab.value = tabFromQuery()))
const { report, loading, error, load, s } = useMarketingReport()
const members = ref<TeamMember[]>([])

const selectedMemberId = ref<string | null>(null)
const selectedMemberName = computed(() => members.value.find((m) => m.id === selectedMemberId.value)?.full_name ?? '')
function onFilter(next: { from: string; to: string; marketingId: string | null }) {
  selectedMemberId.value = next.marketingId
  load(next)
}

const ranked = computed(() => (report.value?.team ?? []).filter((m) => m.role === 'marketing'))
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
