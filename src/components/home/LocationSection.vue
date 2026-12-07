<template>
  <div v-if="settings || isAdmin" class="location-card">
    <div v-if="isAdmin" class="location-admin">
      <AdminEditButton label="Ubah lokasi" @click="editOpen = true" />
    </div>
    <p v-if="!settings" class="location-empty">Lokasi belum diatur. Tekan “Ubah lokasi” untuk menambahkan titik peta.</p>
    <template v-else>
    <div class="location-map">
      <div class="map-container">
        <GoogleMapFrame :lat="settings.lat" :lng="settings.lng" :zoom="settings.zoom" :satellite="satellite" title="Peta lokasi kaveling PoliLand Kairagi" />
      </div>
      <!-- Di luar peta, agar tidak menutupi kartu dan kontrol bawaan Google. -->
      <div class="map-actions">
        <button type="button" class="map-btn" @click="satellite = !satellite">{{ satellite ? 'Peta jalan' : 'Satelit' }}</button>
        <a :href="openUrl" target="_blank" rel="noopener noreferrer" class="map-btn">
          <ion-icon :icon="locationOutline" class="map-btn-icon" aria-hidden="true" /> Buka Maps
        </a>
      </div>
    </div>

    <!-- Daftar Tempat Terdekat Sesuai Referensi -->
    <div class="location-info">
      <div v-for="(item, idx) in nearbyPlaces" :key="idx">
        <span class="place-icon"><ion-icon :icon="item.icon" aria-hidden="true" /></span>
        <span class="place-name">{{ item.name }}</span>
        <small>{{ item.time }}</small>
      </div>
    </div>
    </template>

    <CmsPanelModal v-model="editOpen" title="Ubah lokasi" panel="location" @saved="load" />
  </div>
  <!-- Dipakai bila titik peta belum diatur dan pengunjung bukan Admin. -->
  <slot v-else name="empty" />
</template>

<script setup lang="ts">
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { computed, onMounted, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { locationOutline } from 'ionicons/icons'
import { contactsService } from '@/services/contactService'
import { resolvePlaceIcon } from '@/utils/cmsIcons'
import { mapOpenUrl, type LocationSettings } from '@/utils/locationSettings'
import GoogleMapFrame from '@/components/ui/GoogleMapFrame.vue'
import { useCmsAdmin } from '@/composables/useCmsAdmin'
import AdminEditButton from '@/components/Admin/AdminEditButton.vue'
import CmsPanelModal from '@/components/Admin/CmsPanelModal.vue'

/** Koordinat peta dan daftar tempat terdekat dikelola Admin (tab Lokasi). Kosong sampai Admin mengisinya. */
/** `mapsHref`: tautan Maps yang diisi Admin di halaman Kontak; bila kosong, dibuat dari koordinat. */
const props = defineProps<{ mapsHref?: string }>()
const settings = ref<LocationSettings | null>(null)
const editOpen = ref(false)
const { isAdmin } = useCmsAdmin()
const satellite = ref(true)
const openUrl = computed(() => props.mapsHref || (settings.value ? mapOpenUrl(settings.value) : '#'))
const nearbyPlaces = computed(() => (settings.value?.places ?? []).map((place) => ({ ...place, icon: resolvePlaceIcon(place.icon) })))

async function load() {
  try { settings.value = await contactsService.getLocationSettings() } catch (error) { console.error('Gagal mengambil lokasi:', error) }
}
onMounted(load)

useRealtimeRefresh(['contacts'], load)

</script>

<style scoped>
.location-card {
  overflow: hidden;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: var(--radius-panel, 20px);
  background: var(--surface-primary, #fff);
  box-shadow: var(--shadow-sm);
}
.location-admin { display: flex; justify-content: flex-end; padding: 10px 12px 0; }
.location-empty { margin: 0; padding: 18px 16px; color: var(--text-secondary, #5f5f66); font-size: 0.875rem; line-height: 1.55; }
.location-map { padding: 12px; }
.map-container { height: 280px; overflow: hidden; border: 1px solid var(--border-default, #eae7e0); border-radius: 16px; }
.map-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }

.map-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: 12px;
  background: var(--surface-primary, #fff);
  color: var(--text-primary, #252525);
  font: 700 13px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif);
  text-decoration: none;
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-base) var(--ease-spring);
}
.map-btn:active { transform: scale(0.96); }
.map-btn:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }
.map-btn-icon { color: var(--poliland-green, #355a2c); font-size: 1rem; }

.location-info { padding: 4px 16px 14px; }
.location-info > div { display: flex; align-items: center; gap: 12px; min-height: 52px; border-bottom: 1px solid var(--border-default, #eae7e0); }
.location-info > div:last-child { border-bottom: 0; }
.place-icon { display: grid; place-items: center; flex: 0 0 36px; width: 36px; height: 36px; border-radius: 11px; background: var(--green-100, #e8eee4); color: var(--poliland-green, #355a2c); font-size: 1.125rem; }
.place-name { flex: 1; color: var(--text-primary, #252525); font-size: 0.9375rem; font-weight: 600; line-height: 1.35; }
.location-info small { color: var(--text-secondary, #5f5f66); font-size: 0.8125rem; font-weight: 600; white-space: nowrap; }

@media (prefers-reduced-motion: reduce) {
  .map-btn:active { transform: none; }
}
</style>
