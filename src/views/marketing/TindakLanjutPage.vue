<template>
  <MarketingPageLayout title="Riwayat tindak lanjut" footer show-back back-route="/beranda-marketing" @refresh="refresh">
    <AppNotice v-if="loadError" tone="error">
      {{ loadError }}
    </AppNotice>

    <SkeletonCardList v-if="loading" :count="3" :lines="2" label="Memuat riwayat" />

    <section v-else-if="!followups.length && !loadError" class="mk-card">
      <EmptyState kind="clients" compact title="Belum ada riwayat" description="Buka detail klien, lalu ketuk Tindak lanjut.">
        <AppButton size="small" @click="ionRouter.push('/marketing/clients')">Pilih klien</AppButton>
      </EmptyState>
    </section>

    <div v-else-if="followups.length" class="followup-days">
      <section v-for="day in days" :key="day.date">
        <h2 class="followup-date">{{ formatDate(day.date) }}</h2>
        <ul class="followup-list">
          <li v-for="item in day.items" :key="item.id">
            <button type="button" class="followup-item" @click="openClient(item.customer_id)">
              <strong class="followup-item__name">{{ item.customers?.full_name || 'Klien' }}</strong>
              <StatusBadge class="followup-item__status" size="sm" :label="followupLabel(item.status)" :tone="statusTone(item.status)" />
              <span class="followup-item__method">{{ followupLabel(item.method) }}</span>
              <span v-if="item.notes" class="followup-item__notes">{{ item.notes }}</span>
              <ion-icon class="followup-item__chevron" :icon="chevronForwardOutline" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
    </div>
    <AppPagination v-if="!loading" v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman riwayat tindak lanjut" />
  </MarketingPageLayout>
</template>

<script setup>
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import AppNotice from '@/components/ui/AppNotice.vue'
import SkeletonCardList from '@/components/ui/skeletons/SkeletonCardList.vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { followupLabel, formatDate } from '@/utils/marketingStatus'
import AppPagination from '@/components/ui/AppPagination.vue'
import { usePagination } from '@/composables/usePagination'
import { computed, onMounted, ref } from 'vue'
import { IonIcon, onIonViewWillEnter, useIonRouter } from '@ionic/vue'
import { chevronForwardOutline } from 'ionicons/icons'
import {
  getCurrentMarketingUser,
  getMarketingFollowups,
} from '@/services/marketing/customerFollowupService'

const ionRouter = useIonRouter()
const loadError = ref('')
const loading = ref(true)
const followups = ref([])
/* Urut menurut tanggal tindak lanjut (terbaru dulu) supaya satu tanggal hanya punya satu judul. */
const sorted = computed(() => [...followups.value].sort((x, y) => String(y.followup_date).localeCompare(String(x.followup_date))))
const pager = usePagination(sorted, { pageSize: 10 })
const days = computed(() => {
  const groups = []
  for (const item of pager.items) {
    const last = groups[groups.length - 1]
    if (last?.date === item.followup_date) last.items.push(item)
    else groups.push({ date: item.followup_date, items: [item] })
  }
  return groups
})
let userId = null

function statusTone(status) {
  if (status === 'Selesai') return 'success'
  if (status === 'Tidak Tertarik') return 'danger'
  if (status === 'Tertarik') return 'gold'
  if (status === 'Negosiasi' || status === 'Menunggu') return 'warning'
  return 'info'
}

function openClient(id) {
  ionRouter.push(`/marketing/clients/${id}`)
}

async function refresh({ silent = false } = {}) {
  if (!userId) return
  if (!silent) loadError.value = ''

  try {
    followups.value = await getMarketingFollowups(userId)
  } catch (error) {
    console.error(error)
    if (!silent) loadError.value = 'Data gagal dimuat. Tarik ke bawah untuk mencoba lagi.'
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  try {
    const session = await getCurrentMarketingUser()

    if (session.profile.role !== 'marketing') {
      loadError.value = 'Halaman ini khusus akun pemasar.'
      loading.value = false
      return
    }

    userId = session.user.id
    await refresh()
  } catch (error) {
    console.error(error)
    loading.value = false
    loadError.value = 'Akun tidak dapat diverifikasi. Masuk ulang.'
  }
})

/* Muat ulang saat kembali dari detail klien. */
onIonViewWillEnter(() => void refresh({ silent: true }))

useRealtimeRefresh(['customers', 'customer_followups'], () => refresh({ silent: true }))
</script>

<style scoped>
.followup-days { display: grid; gap: 20px; }
.followup-date { margin: 0; padding-bottom: 8px; border-bottom: 1px solid var(--border-default); color: var(--text-secondary); font: 700 0.75rem/1.3 var(--font-ui); }
.followup-list { display: grid; margin: 0; padding: 0; list-style: none; }
.followup-list li + li { border-top: 1px solid var(--border-default); }
.followup-item {
  display: grid; width: 100%; min-height: 44px; grid-template-columns: minmax(0, 1fr) auto 16px; align-items: center; gap: 4px 8px; padding: 12px 0;
  grid-template-areas: 'name status chevron' 'method method chevron' 'notes notes chevron';
  border: 0; background: transparent; color: var(--text-primary); font: inherit; text-align: left;
  cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none;
}
.followup-item:active { transform: scale(0.98); }
.followup-item:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.followup-item__name { grid-area: name; overflow-wrap: anywhere; font-size: 0.9375rem; }
.followup-item__status { grid-area: status; justify-self: end; }
.followup-item__method { grid-area: method; color: var(--text-secondary); font-size: 0.8125rem; }
.followup-item__notes { grid-area: notes; display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow-wrap: anywhere; font-size: var(--text-sm); line-height: 1.5; }
.followup-item__chevron { grid-area: chevron; color: var(--text-secondary); font-size: 1rem; }
</style>
