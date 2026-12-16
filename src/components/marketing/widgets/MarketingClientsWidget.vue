<template>
  <Reveal :order="2">
    <section class="block" aria-label="Klien">
      <SectionHeader title="Klien">
        <button type="button" class="link" @click="goTo('/marketing/clients')">Lihat semua</button>
      </SectionHeader>

      <AppNotice v-if="reportError" tone="error">
        {{ reportError }}
      </AppNotice>

      <div v-if="reportLoading && !report" role="status" aria-label="Memuat ringkasan klien">
        <Skeleton height="148px" border-radius="12px" />
      </div>

      <template v-else>
        <div class="funnel" role="img" :aria-label="funnelDescription">
          <span
            v-for="stage in pipelineStages"
            v-show="stage.value > 0"
            :key="stage.key"
            class="funnel__seg"
            :class="`funnel__seg--${stage.key}`"
            :style="{ flexGrow: stage.value }"
          ></span>
        </div>

        <div class="stat-grid">
          <button v-for="item in clientStats" :key="item.label" type="button" class="stat" @click="goTo(item.path)">
            <strong>{{ item.value }}</strong>
            <span>{{ item.label }}</span>
          </button>
        </div>
      </template>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { periodRange } from '@/utils/marketingStatus'
import { useMarketingDashboardContext } from './marketingDashboardContext'

const { s, crm, report, reportLoading, reportError, goTo } = useMarketingDashboardContext()

/* Turunan tampilan dari data laporan. */
const pipelineStages = computed(() => [
  { key: 'new', label: 'Belum dihubungi', value: crm('Baru') + crm('Belum Dihubungi') },
  { key: 'followup', label: 'Sudah dihubungi', value: crm('Sudah Dihubungi') + crm('Follow-up') },
  { key: 'interest', label: 'Berminat', value: crm('Berminat') + crm('Survey Lokasi') + crm('Negosiasi') },
  { key: 'submit', label: 'Pengajuan', value: crm('Pengajuan') },
  { key: 'won', label: 'Berhasil', value: crm('Berhasil') },
])

const funnelDescription = computed(() =>
  `Sebaran klien: ${pipelineStages.value.map((stage) => `${stage.label} ${stage.value}`).join(', ')}.`,
)

// Rentang tautan diambil dari laporan yang tampil, jadi isi daftar sama dengan angkanya.
const newClientsPath = computed(() => {
  const { from, to } = report.value?.period ?? periodRange('month')
  return `/marketing/clients?from=${from}&to=${to}`
})

const clientStats = computed(() => [
  { label: 'Total', value: s.value.total_clients ?? '–', path: '/marketing/clients' },
  { label: 'Baru bulan ini', value: s.value.new_clients ?? '–', path: newClientsPath.value },
  { label: 'Belum dihubungi', value: crm('Baru') + crm('Belum Dihubungi'), path: '/marketing/clients?crm=group:uncontacted' },
  { label: 'Sudah dihubungi', value: crm('Sudah Dihubungi') + crm('Follow-up'), path: '/marketing/clients?crm=group:followup' },
  { label: 'Berminat', value: crm('Berminat') + crm('Survey Lokasi') + crm('Negosiasi'), path: '/marketing/clients?crm=group:interested' },
  { label: 'Pengajuan', value: crm('Pengajuan'), path: '/marketing/clients?crm=Pengajuan' },
  { label: 'Berhasil', value: crm('Berhasil'), path: '/marketing/clients?crm=Berhasil' },
// Laporan gagal dimuat: tampilkan "–", bukan 0 yang terlihat seperti data asli.
].map((item) => (report.value ? item : { ...item, value: '–' })))
</script>

<style scoped src="./marketingWidgets.css"></style>
