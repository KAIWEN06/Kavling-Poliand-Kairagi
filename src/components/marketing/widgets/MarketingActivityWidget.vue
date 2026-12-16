<template>
  <Reveal :order="3">
    <section class="block" aria-label="Aktivitas terbaru">
      <SectionHeader title="Aktivitas terbaru">
        <button type="button" class="link" @click="goTo('/marketing/tindak-lanjut')">Lihat semua</button>
      </SectionHeader>

      <div v-if="!activitiesLoaded" class="skel-list" role="status" aria-label="Memuat aktivitas">
        <Skeleton v-for="n in 3" :key="n" height="64px" border-radius="12px" />
      </div>

      <ul v-else-if="activities.length" class="rows">
        <li v-for="activity in activities" :key="activity.id" class="activity">
          <span class="activity__avatar" aria-hidden="true">{{ activity.initials }}</span>
          <span class="activity__copy">
            <span class="activity__top">
              <strong>{{ activity.name }}</strong>
              <time class="t-num">{{ activity.time }}</time>
            </span>
            <small>{{ activity.description }}</small>
            <StatusBadge class="activity__badge" size="sm" :tone="activityTone(activity.statusType)" :label="activity.status" />
          </span>
        </li>
      </ul>

      <EmptyState
        v-else
        kind="clients"
        compact
        title="Belum ada aktivitas"
        description="Klien baru dan tindak lanjut muncul di sini."
      >
        <AppButton size="small" @click="goTo('/marketing/clients/new')">Tambah klien</AppButton>
      </EmptyState>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge, { type BadgeTone } from '@/components/ui/StatusBadge.vue'
import { getMarketingActivity } from '@/services/marketing/marketingCrmService'
import { formatRelative, initials } from '@/utils/marketingStatus'
import { useMarketingDashboardContext } from './marketingDashboardContext'

const { refreshTick, goTo } = useMarketingDashboardContext()

// Aktivitas hanya diambil di sini, jadi hanya jalan bila widget ini dirender untuk role yang diizinkan.
const activities = ref<Array<{
  id: number
  initials: string
  name: string
  description: string
  status: string
  statusType: string
  time: string
}>>([])
const activitiesLoaded = ref(false)

const KIND_LABEL: Record<string, { status: string; type: string }> = {
  crm: { status: 'Progres', type: 'prospect' },
  followup: { status: 'Follow-up', type: 'followup' },
  note: { status: 'Catatan', type: 'prospect' },
  spk: { status: 'SPK', type: 'booking' },
  link: { status: 'Terhubung', type: 'prospect' },
}

function activityTone(type: string): BadgeTone {
  if (type === 'followup') return 'warning'
  if (type === 'booking') return 'gold'
  return 'info'
}

async function loadActivities() {
  try {
    const items = await getMarketingActivity(null, 5)
    activities.value = items.map((item, index) => ({
      id: index + 1,
      initials: initials(item.customer_name),
      name: item.customer_name || 'Klien',
      description: item.title,
      status: KIND_LABEL[item.kind]?.status ?? 'Aktivitas',
      statusType: KIND_LABEL[item.kind]?.type ?? 'prospect',
      time: formatRelative(item.occurred_at),
    }))
  } catch (error) {
    console.error('[Beranda Marketing] Gagal memuat aktivitas:', error)
  } finally {
    activitiesLoaded.value = true
  }
}

onMounted(() => void loadActivities())
watch(refreshTick, () => void loadActivities())
</script>

<style scoped src="./marketingWidgets.css"></style>
