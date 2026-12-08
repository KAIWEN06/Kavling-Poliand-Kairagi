<template>
  <div
    ref="root"
    class="siteplan-legend"
    @pointerdown.stop
    @pointermove.stop
    @pointerup.stop
    @click.stop
  >
    <button
      class="legend-toggle"
      :class="{ active: isOpen }"
      type="button"
      aria-label="Keterangan denah"
      title="Keterangan denah"
      :aria-expanded="isOpen"
      aria-controls="siteplan-legend-panel"
      @click="$emit('toggle')"
    >
      <ion-icon :icon="layersOutline" aria-hidden="true" />
    </button>

    <section
      id="siteplan-legend-panel"
      class="legend"
      :class="{ open: isOpen }"
      :aria-hidden="!isOpen"
      aria-labelledby="siteplan-legend-title"
    >
      <div class="legend-header">
        <h2 id="siteplan-legend-title" class="legend-title">Keterangan</h2>
        <button
          class="legend-close"
          type="button"
          aria-label="Tutup keterangan"
          @click="$emit('toggle')"
        >
          <ion-icon :icon="closeOutline" aria-hidden="true" />
        </button>
      </div>

      <ul class="legend-status">
        <li v-for="item in statuses" :key="item.status">
          <span class="legend-lot" :style="{ background: item.color }" aria-hidden="true"></span>
          <span class="legend-label">{{ item.label }}</span>
          <span class="legend-count">{{ lots.length ? item.count : '…' }}</span>
        </li>
      </ul>

      <ul class="legend-areas">
        <li><span class="legend-area road" aria-hidden="true"></span>Jalan</li>
        <li><span class="legend-area river" aria-hidden="true"></span>Sungai</li>
        <li><span class="legend-area park" aria-hidden="true"></span>Taman</li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { closeOutline, layersOutline } from 'ionicons/icons'

import type { LotRecord } from '../../services/lotService'
import { getLotStatusColor, normalizeLotStatus } from '../../utils/siteplan'

const props = withDefaults(defineProps<{
  isOpen: boolean
  lots?: unknown[]
}>(), {
  lots: () => []
})

const emit = defineEmits<{
  toggle: []
}>()

/* Warna diambil dari fungsi yang sama dengan petak di denah. */
const statuses = computed(() =>
  [
    { status: 'available', label: 'Tersedia' },
    { status: 'booking', label: 'Dipesan' },
    { status: 'sold', label: 'Terjual' }
  ].map((item) => ({
    ...item,
    color: getLotStatusColor({ status: item.status }),
    count: (props.lots as LotRecord[]).filter((lot) => normalizeLotStatus(lot.status) === item.status).length
  }))
)

/* Ketuk di luar atau Escape menutup panel. */
const root = ref<HTMLElement | null>(null)

function closeOnOutside(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) emit('toggle')
}

function closeOnEscape(event: KeyboardEvent) {
  if (event.key === 'Escape') emit('toggle')
}

function unlisten() {
  document.removeEventListener('pointerdown', closeOnOutside, true)
  document.removeEventListener('keydown', closeOnEscape)
}

watch(() => props.isOpen, (open) => {
  unlisten()
  if (!open) return
  document.addEventListener('pointerdown', closeOnOutside, true)
  document.addEventListener('keydown', closeOnEscape)
})

onBeforeUnmount(unlisten)
</script>

<style scoped>
/* Wadah tombol legenda */
.siteplan-legend {
  position: relative;
  left: auto;
  top: auto;
  width: 44px;
  height: 44px;
  z-index: 100;
  pointer-events: auto;
}

/* Tombol buka */
.legend-toggle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.96);
  color: var(--poliland-green, #355a2c);
  box-shadow: var(--shadow-md);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-base, 200ms) var(--ease-spring, cubic-bezier(0.34, 1.56, 0.64, 1));
}
.legend-toggle ion-icon { font-size: 1.375rem; }
.legend-toggle.active { border-color: var(--poliland-green, #355a2c); background: var(--poliland-green, #355a2c); color: #fff; }
.legend-toggle:active { transform: scale(0.94); }
.legend-toggle:focus-visible,
.legend-close:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }

/* Panel menempel di samping tombol supaya denah tetap terlihat */
.legend {
  position: absolute;
  right: calc(100% + 8px);
  bottom: -88px;
  width: min(232px, calc(100vw - 88px));
  box-sizing: border-box;
  padding: 4px 14px 14px;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: 16px;
  background: var(--surface-primary, #fff);
  box-shadow: var(--shadow-lg);
  opacity: 0;
  visibility: hidden;
  transform: scale(0.95);
  transform-origin: right center;
  transition: opacity 160ms var(--ease-out, ease), transform 160ms var(--ease-out, ease), visibility 160ms;
}
.legend.open { opacity: 1; visibility: visible; transform: none; }

.legend-header { display: flex; align-items: center; justify-content: space-between; }
.legend-title {
  margin: 0;
  color: var(--text-primary, #252525);
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 1.0625rem;
  font-weight: 650;
}
.legend-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-right: -12px;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--text-secondary, #5f5f66);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
.legend-close ion-icon { font-size: 1.25rem; }
.legend-close:active { background: var(--surface-sunken, #f0ede5); }

.legend ul { margin: 0; padding: 0; list-style: none; }
.legend-status li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 34px;
  color: var(--text-primary, #252525);
  font-size: 0.875rem;
  font-weight: 600;
}
.legend-count { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }

/* Contoh warna berbentuk petak, garis tepinya sama dengan di denah */
.legend-lot { width: 26px; height: 18px; flex-shrink: 0; border: 1px solid #6b6b6b; border-radius: 3px; }

.legend .legend-areas {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-default, #eae7e0);
}
.legend-areas li {
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--text-secondary, #5f5f66);
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
}

/* Potongan kecil tampilan asli denah: aspal, air, rumput berpalem */
.legend-area { display: block; height: 30px; border-radius: 8px; }
.road { background: url('../../assets/siteplan/asphalt_tile.webp') #2b2b2b; }
.river { background: linear-gradient(160deg, #c5d2a5 28%, #3a86ae 28% 50%, #12709a 50% 72%, #c5d2a5 72%); }
.park {
  background:
    radial-gradient(circle at 30% 45%, #8a9c3c 0 5px, transparent 6px),
    radial-gradient(circle at 68% 60%, #6f8a2c 0 6px, transparent 7px),
    #2f6410;
}

@media (prefers-reduced-motion: reduce) {
  .legend,
  .legend-toggle { transition: none; }
  .legend-toggle:active { transform: none; }
}
</style>
