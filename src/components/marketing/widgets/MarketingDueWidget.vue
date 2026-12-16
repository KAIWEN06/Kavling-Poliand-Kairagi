<template>
  <Reveal v-if="dueNotices.length" :order="1">
    <section class="block" aria-label="Tenggat pembayaran">
      <SectionHeader title="Tenggat pembayaran">
        <button type="button" class="link" @click="goTo('/marketing/pembayaran?tab=schedules')">Lihat jadwal</button>
      </SectionHeader>
      <ul class="rows">
        <li v-for="(n, index) in dueNotices" :key="index" class="due">
          <div class="due__top">
            <strong>{{ n.title }}</strong>
            <StatusBadge size="sm" :tone="severityTone(n.severity)" :label="severityLabel(n.severity)" />
          </div>
          <span class="due__body">{{ n.body }}</span>
          <CustomerLink :id="n.customer_id" :name="n.customer_name || 'Klien'" />
        </li>
      </ul>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import CustomerLink from '@/components/ui/CustomerLink.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatusBadge, { type BadgeTone } from '@/components/ui/StatusBadge.vue'
import { getMarketingNotifications, type MarketingNotification } from '@/services/marketing/marketingCrmService'
import { useMarketingDashboardContext } from './marketingDashboardContext'

const { refreshTick, goTo } = useMarketingDashboardContext()

// Tenggat hanya diambil di sini, jadi hanya jalan bila widget ini dirender untuk role yang diizinkan.
const dueNotices = ref<MarketingNotification[]>([])

function severityTone(severity: MarketingNotification['severity']): BadgeTone {
  if (severity === 'danger') return 'danger'
  if (severity === 'warning') return 'warning'
  if (severity === 'success') return 'success'
  return 'info'
}

function severityLabel(severity: MarketingNotification['severity']) {
  if (severity === 'danger') return 'Terlambat'
  if (severity === 'warning') return 'Segera'
  if (severity === 'success') return 'Lunas'
  return 'Info'
}

async function loadDueNotices() {
  try {
    const notifications = await getMarketingNotifications(40)
    dueNotices.value = notifications
      .filter((n) => n.kind === 'installment_overdue' || n.kind === 'installment_due_soon')
      .slice(0, 4)
  } catch (error) {
    console.error('[Beranda Marketing] Gagal memuat tenggat:', error)
  }
}

onMounted(() => void loadDueNotices())
watch(refreshTick, () => void loadDueNotices())
</script>

<style scoped src="./marketingWidgets.css"></style>
