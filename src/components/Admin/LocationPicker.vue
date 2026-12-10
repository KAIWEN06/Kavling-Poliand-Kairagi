<template>
  <div class="picker">
    <form class="search" role="search" @submit.prevent="runSearch">
      <ion-icon :icon="searchOutline" aria-hidden="true" />
      <input
        v-model="query"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        placeholder="Cari tempat atau alamat, mis. Politeknik Manado"
        aria-label="Cari lokasi"
        @input="onType"
      >
      <button type="submit" class="search-btn" :disabled="searching || query.trim().length < 3">{{ searching ? 'Mencari…' : 'Cari' }}</button>
    </form>

    <ul v-if="results.length" class="results" role="listbox" aria-label="Hasil pencarian">
      <li v-for="item in results" :key="item.place_id">
        <button type="button" role="option" class="result" @click="choose(item)">
          <ion-icon :icon="locationOutline" aria-hidden="true" />
          <span>{{ item.display_name }}</span>
        </button>
      </li>
    </ul>
    <p v-else-if="searchMessage" class="msg" role="status">{{ searchMessage }}</p>

    <div class="map-wrap">
      <GoogleMapFrame :lat="modelValue.lat" :lng="modelValue.lng" :zoom="modelValue.zoom" :satellite="satellite" title="Peta untuk menandai lokasi" />
      <!-- Iframe Google tidak meneruskan ketukan, jadi lapisan ini yang menghitung titiknya. Gulir halaman tetap jalan. -->
      <div class="map-tap" aria-hidden="true" @click="tapMap"></div>
    </div>

    <div class="map-tools">
      <button type="button" class="tool" aria-label="Perkecil" :disabled="modelValue.zoom <= 10" @click="zoomBy(-1)">−</button>
      <button type="button" class="tool" aria-label="Perbesar" :disabled="modelValue.zoom >= 20" @click="zoomBy(1)">+</button>
      <button type="button" class="tool" @click="satellite = !satellite">{{ satellite ? 'Peta jalan' : 'Satelit' }}</button>
      <button type="button" class="tool" :disabled="locating" @click="useMyLocation">{{ locating ? 'Mencari…' : 'Lokasi saya' }}</button>
    </div>

    <p class="hint">Ketuk peta untuk memindahkan pin ke titik kaveling.</p>
    <p v-if="addressLabel" class="selected"><ion-icon :icon="pinOutline" aria-hidden="true" /> {{ addressLabel }}</p>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { locationOutline, pinOutline, searchOutline } from 'ionicons/icons'
import { pointFromOffset } from '@/utils/locationSettings'
import GoogleMapFrame from '@/components/ui/GoogleMapFrame.vue'

interface Point { lat: number; lng: number; zoom: number }
interface Place { place_id: number; display_name: string; lat: string; lon: string }

const props = defineProps<{ modelValue: Point }>()
const emit = defineEmits<{ 'update:modelValue': [value: Point] }>()

const NOMINATIM = 'https://nominatim.openstreetmap.org'
const mapEl = ref<HTMLElement | null>(null)
const query = ref('')
const results = ref<Place[]>([])
const searching = ref(false)
const searchMessage = ref('')
const addressLabel = ref('')
const satellite = ref(true)
const locating = ref(false)

let typeTimer: number | undefined
let reverseTimer: number | undefined

function publish(lat: number, lng: number, zoom = props.modelValue.zoom) {
  emit('update:modelValue', { lat: Number(lat.toFixed(7)), lng: Number(lng.toFixed(7)), zoom })
}

function tapMap(event: MouseEvent) {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect()
  const point = pointFromOffset(props.modelValue, event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2)
  publish(point.lat, point.lng)
}

function zoomBy(step: number) {
  publish(props.modelValue.lat, props.modelValue.lng, Math.min(20, Math.max(10, props.modelValue.zoom + step)))
}

let reverseRequest = 0
let searchRequest = 0

async function reverse(lat: number, lng: number) {
  const request = ++reverseRequest
  try {
    const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&accept-language=id&lat=${lat}&lon=${lng}`)
    if (!res.ok) throw new Error()
    const data = await res.json()
    if (request === reverseRequest) addressLabel.value = data?.display_name ?? ''
  } catch {
    if (request === reverseRequest) addressLabel.value = ''
  }
}

async function runSearch() {
  const q = query.value.trim()
  if (q.length < 3) return
  const request = ++searchRequest
  searching.value = true
  searchMessage.value = ''
  results.value = []
  try {
    const res = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=6&countrycodes=id&accept-language=id&q=${encodeURIComponent(q)}`)
    if (!res.ok) throw new Error()
    const places = await res.json()
    if (request !== searchRequest) return
    results.value = places
    if (!results.value.length) searchMessage.value = 'Tempat tidak ditemukan. Coba kata kunci lain atau ketuk langsung di peta.'
  } catch {
    if (request !== searchRequest) return
    searchMessage.value = 'Pencarian gagal. Periksa koneksi internet, atau ketuk langsung di peta.'
  } finally {
    if (request === searchRequest) searching.value = false
  }
}

/** Cari otomatis setelah berhenti mengetik (jeda panjang agar sesuai batas layanan pencarian gratis). */
function onType() {
  window.clearTimeout(typeTimer)
  searchMessage.value = ''
  if (query.value.trim().length < 3) { results.value = []; return }
  typeTimer = window.setTimeout(runSearch, 900)
}

function choose(item: Place) {
  searchRequest++ // pencarian yang masih berjalan tidak boleh membuka daftar lagi
  searching.value = false
  results.value = []
  query.value = item.display_name.split(',').slice(0, 2).join(',')
  const lat = Number(item.lat)
  const lng = Number(item.lon)
  publish(lat, lng, Math.max(props.modelValue.zoom, 17))
}

function useMyLocation() {
  if (!navigator.geolocation) { searchMessage.value = 'Perangkat tidak mendukung penentuan lokasi.'; return }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => { locating.value = false; publish(pos.coords.latitude, pos.coords.longitude, 18) },
    () => { locating.value = false; searchMessage.value = 'Lokasi perangkat tidak bisa dibaca. Izinkan akses lokasi atau cari manual.' },
    { enableHighAccuracy: true, timeout: 10000 },
  )
}

watch(
  () => `${props.modelValue.lat},${props.modelValue.lng}`,
  () => {
    window.clearTimeout(reverseTimer)
    reverseTimer = window.setTimeout(() => void reverse(props.modelValue.lat, props.modelValue.lng), 500)
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.clearTimeout(typeTimer)
  window.clearTimeout(reverseTimer)
})
</script>

<style scoped>
.picker { display: grid; gap: 10px; }
.search { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); }
.search:focus-within { border-color: var(--poliland-green); outline: 3px solid color-mix(in srgb, var(--poliland-green) 25%, transparent); }
.search ion-icon { flex: none; color: var(--text-secondary); font-size: 1.125rem; }
.search input { flex: 1; min-width: 0; min-height: 40px; border: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.875rem; outline: none; }
.search-btn { flex: none; min-height: 40px; padding: 0 14px; border: 0; border-radius: 9px; background: var(--poliland-green); color: #fff; font: inherit; font-size: 0.8125rem; font-weight: 700; cursor: pointer; }
.search-btn:disabled { opacity: .5; cursor: not-allowed; }

.results { display: grid; grid-auto-rows: max-content; margin: 0; padding: 4px; list-style: none; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); max-height: 220px; overflow: auto; }
.result { display: flex; align-items: flex-start; gap: 8px; width: 100%; min-height: 44px; padding: 8px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.8125rem; line-height: 1.4; text-align: left; cursor: pointer; }
.result:active, .result:hover { background: var(--status-success-bg); }
.result ion-icon { flex: none; margin-top: 2px; color: var(--poliland-green); }
.msg { margin: 0; color: var(--text-secondary); font-size: 0.75rem; line-height: 1.5; }

.map-wrap { position: relative; height: 320px; overflow: hidden; border: 1px solid var(--border-default); border-radius: var(--radius-control); }
.map-tap { position: absolute; inset: 0; cursor: crosshair; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.map-tools { display: grid; grid-template-columns: 44px 44px 1fr 1fr; gap: 8px; }
.tool { min-height: 44px; padding: 0 8px; border: 1px solid var(--border-default); border-radius: 9px; background: var(--surface-primary); color: var(--text-primary); font: inherit; font-size: 0.8125rem; font-weight: 700; cursor: pointer; user-select: none; touch-action: manipulation; }
.tool:active { transform: scale(0.96); }
.tool:disabled { opacity: .5; }
.hint { margin: 0; color: var(--text-secondary); font-size: 0.75rem; line-height: 1.5; }
.selected { display: flex; align-items: flex-start; gap: 6px; margin: 0; padding: 10px 12px; border-radius: var(--radius-control); background: var(--status-success-bg); color: var(--poliland-green); font-size: 0.75rem; font-weight: 600; line-height: 1.5; }
.selected ion-icon { flex: none; margin-top: 2px; }
</style>
