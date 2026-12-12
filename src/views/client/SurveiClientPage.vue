<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { IonContent, IonPage, onIonViewWillEnter } from '@ionic/vue'
import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import AppButton from '@/components/ui/AppButton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge, { type BadgeTone } from '@/components/ui/StatusBadge.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { formatSurveyWhen, surveyService, type ClientSurveyRequest, type SurveyStatus } from '@/services/surveyService'

const STATUS: Record<SurveyStatus, { tone: BadgeTone; label: string }> = {
  pending: { tone: 'warning', label: 'Menunggu konfirmasi' },
  confirmed: { tone: 'success', label: 'Dikonfirmasi' },
  rejected: { tone: 'danger', label: 'Ditolak' },
  cancelled: { tone: 'neutral', label: 'Dibatalkan' },
  completed: { tone: 'info', label: 'Selesai' },
}

const router = useRouter()
const requests = ref<ClientSurveyRequest[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')

async function load({ silent = false }: LoadOptions = {}) {
  if (!silent && state.value !== 'ready') state.value = 'loading'
  try {
    requests.value = await surveyService.getClientRequests()
    state.value = 'ready'
  } catch (error) {
    console.error('[Survei Klien] Gagal memuat pengajuan:', error)
    // Data yang sudah tampil dipertahankan.
    if (state.value !== 'ready') state.value = 'error'
  }
}

/* Yang masih berjalan di atas (jadwal terdekat dulu), sisanya riwayat terbaru dulu. */
const groups = computed(() => {
  const isActive = (r: ClientSurveyRequest) => r.status === 'pending' || r.status === 'confirmed'
  const active = requests.value
    .filter(isActive)
    .sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at))
  const past = requests.value.filter((r) => !isActive(r))
  return [
    { title: 'Berjalan', items: active },
    { title: 'Riwayat', items: past },
  ].filter((group) => group.items.length)
})

function lotLabel(request: ClientSurveyRequest) {
  const lot = Array.isArray(request.lots) ? request.lots[0] : request.lots
  return lot?.lot_number ?? `Kaveling #${request.lot_id}`
}

onIonViewWillEnter(() => void load({ silent: state.value === 'ready' }))
useRealtimeRefresh(['survey_requests'], () => load({ silent: true }))
</script>

<template>
  <ion-page class="pl-client">
    <AppHeader variant="client" title="PoliLand Kairagi" :show-back="false" />

    <ion-content :fullscreen="true">
      <AdminPageFill>
      <main class="srv">
        <PageHeader title="Survei saya" show-back back-fallback="/beranda-client" back-label="Beranda" />

        <div v-if="state === 'loading'" class="srv__skel" role="status" aria-label="Memuat pengajuan survei">
          <Skeleton v-for="n in 3" :key="n" height="76px" border-radius="12px" />
        </div>

        <StatusIllustration
          v-else-if="state === 'error'"
          variant="empty-data"
          title="Survei belum bisa dimuat"
          description="Periksa koneksi internet, lalu coba lagi."
          action-label="Coba lagi"
          :on-action="() => load()"
        />

        <StatusIllustration
          v-else-if="!requests.length"
          variant="empty-interest"
          title="Belum ada pengajuan"
          description="Pilih kaveling, lalu ajukan jadwal survei dari halamannya."
          action-label="Pilih kaveling"
          :on-action="() => router.push('/client/kavling')"
        />

        <template v-else>
          <section v-for="group in groups" :key="group.title" :aria-label="group.title">
            <h2 class="srv__group">{{ group.title }}</h2>
            <ul class="srv__list">
              <li v-for="request in group.items" :key="request.id">
                <button type="button" class="srv__row" @click="router.push(`/client/kavling/${request.lot_id}`)">
                  <span class="srv__top">
                    <strong>{{ lotLabel(request) }}</strong>
                    <StatusBadge size="sm" :tone="STATUS[request.status].tone" :label="STATUS[request.status].label" />
                  </span>
                  <span class="srv__when">{{ formatSurveyWhen(request.scheduled_at) }}</span>
                  <span v-if="(request.status === 'rejected' || request.status === 'cancelled') && request.rejection_reason" class="srv__reason">
                    Alasan: {{ request.rejection_reason }}
                  </span>
                </button>
              </li>
            </ul>
          </section>

          <AppButton fill="outline" @click="router.push('/client/kavling')">Ajukan survei lain</AppButton>
        </template>
      </main>
      </AdminPageFill>
    </ion-content>

    <MobileTabBar variant="client" />
  </ion-page>
</template>

<style scoped>
.srv {
  display: grid;
  align-content: start;
  gap: var(--space-4);
  width: min(100%, var(--tablet-max));
  margin-inline: auto;
  padding: 16px 20px 24px;
  color: var(--text-primary);
  font-family: var(--font-ui);
}

.srv__skel,
.srv__list {
  display: grid;
  gap: var(--space-2);
}

.srv__list { margin: 0; padding: 0; list-style: none; }

.srv__group {
  margin: 0 0 var(--space-2);
  font: 650 17px/1.3 var(--font-display);
}

.srv__row {
  display: grid;
  gap: 4px;
  width: 100%;
  min-height: 64px;
  padding: 12px 14px;
  border: 1px solid var(--border-default);
  border-radius: 12px;
  background: var(--surface-primary);
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-instant) var(--ease-out);
}
.srv__row:active { transform: scale(0.98); }
.srv__row:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 2px; }

.srv__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-2);
}
.srv__top strong { min-width: 0; font-size: var(--text-md); overflow-wrap: anywhere; }

.srv__when,
.srv__reason {
  color: var(--text-secondary);
  font-size: var(--text-sm);
  overflow-wrap: anywhere;
}

@media (prefers-reduced-motion: reduce) {
  .srv__row { transition: none; }
  .srv__row:active { transform: none; }
}
</style>
