<template>
  <MarketingPageLayout title="Tim pemasar" tab-variant="head" show-back back-route="/kepala-marketing/lainnya" @refresh="load()">
    <label class="mk-field">
      <span>Cari pemasar</span>
      <input v-model="query" type="search" class="mk-input" placeholder="Nama, telepon, atau email" />
    </label>

    <SkeletonCardList v-if="loading" :count="4" :lines="2" label="Memuat tim" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Data tim gagal dimuat" :on-action="() => load()" />
    <StatusIllustration v-else-if="!shown.length" variant="empty-people" size="sm" title="Pemasar tidak ditemukan" description="Akun pemasar dibuat oleh Admin." />
    <ul v-else class="team-list">
      <li v-for="m in shown" :key="m.id">
        <button type="button" class="team-row" @click="router.push(`/kepala-marketing/tim/${m.id}`)">
          <span class="team-avatar" aria-hidden="true">
            <img v-if="m.photo_url" :src="m.photo_url" alt="" />
            <template v-else>{{ (m.full_name || '?').charAt(0).toUpperCase() }}</template>
          </span>
          <span class="team-text">
            <b>{{ m.full_name || 'Tanpa nama' }}</b>
            <small>{{ m.whatsapp_phone || m.phone || m.email || 'Kontak belum diisi' }}</small>
            <small v-if="!m.is_active">Nonaktif</small>
          </span>
          <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
        </button>
      </li>
    </ul>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { IonIcon, onIonViewWillEnter, useIonRouter } from '@ionic/vue'
import { chevronForwardOutline } from 'ionicons/icons'
import '@/styles/marketing-module.css'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import SkeletonCardList from '@/components/ui/skeletons/SkeletonCardList.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { getMarketingDirectory, type MarketingContact } from '@/services/marketingDirectoryService'

const router = useIonRouter()
const members = ref<MarketingContact[]>([])
const query = ref('')
const loading = ref(true)
const error = ref('')

const shown = computed(() => {
  const keyword = query.value.trim().toLowerCase()
  return members.value.filter((m) => [m.full_name, m.phone, m.whatsapp_phone, m.email].join(' ').toLowerCase().includes(keyword))
})

async function load() {
  error.value = ''
  try {
    members.value = await getMarketingDirectory()
  } catch (cause) {
    error.value = (cause as Error).message
  } finally {
    loading.value = false
  }
}

/* Halaman tetap hidup di tumpukan Ionic: muat ulang setiap dibuka. */
onIonViewWillEnter(load)
</script>

<style scoped>
.team-list { display: grid; margin: 0; padding: 0; list-style: none; }
.team-list li + li { border-top: 1px solid var(--border-default); }
.team-row { display: flex; width: 100%; min-height: 64px; align-items: center; gap: 12px; padding: 10px 0; border: 0; background: none; color: var(--text-primary); font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.team-row:active { opacity: 0.6; }
.team-row:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.team-avatar { display: grid; flex: 0 0 44px; height: 44px; place-items: center; overflow: hidden; border-radius: 50%; background: var(--green-50); color: var(--poliland-green); font-weight: 700; }
.team-avatar img { width: 100%; height: 100%; object-fit: cover; }
.team-text { display: grid; flex: 1; min-width: 0; gap: 2px; overflow-wrap: anywhere; }
.team-text small { color: var(--text-secondary); font-size: 0.8125rem; }
</style>
