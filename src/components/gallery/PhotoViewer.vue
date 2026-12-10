<template>
  <ion-modal :is-open="!!current" class="photo-viewer-modal" @didDismiss="emit('close')">
    <section v-if="current" class="viewer" aria-label="Penampil foto" @keydown.left="step(-1)" @keydown.right="step(1)">
      <header class="viewer-bar">
        <span class="viewer-count" aria-live="polite">{{ index + 1 }} / {{ photos.length }}</span>
        <div class="viewer-tools">
          <button type="button" class="viewer-btn" :aria-label="zoomed ? 'Kembalikan ukuran foto' : 'Perbesar foto'" :disabled="!ready" @click="toggleZoom(0, 0)">
            <ion-icon :icon="zoomed ? contractOutline : expandOutline" aria-hidden="true" />
          </button>
          <button type="button" class="viewer-btn" aria-label="Tutup" @click="emit('close')">
            <ion-icon :icon="closeOutline" aria-hidden="true" />
          </button>
        </div>
      </header>

      <div
        ref="stage"
        class="viewer-stage"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      >
        <ion-spinner v-if="!ready && !failed" name="crescent" class="viewer-state" />
        <p v-if="failed" class="viewer-state" role="alert">Foto tidak bisa dimuat.</p>
        <img
          v-show="!failed"
          :key="current.id"
          ref="image"
          class="viewer-img"
          :class="{ settle: !dragging }"
          :style="{ transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})` }"
          :src="current.image"
          :alt="current.title"
          draggable="false"
          @load="ready = true"
          @error="failed = true"
        />
      </div>

      <footer class="viewer-info">
        <div class="viewer-nav">
          <button v-if="photos.length > 1" type="button" class="viewer-btn" aria-label="Foto sebelumnya" @click="step(-1)">
            <ion-icon :icon="chevronBackOutline" aria-hidden="true" />
          </button>
          <div class="viewer-heading">
            <h2>{{ current.title }}</h2>
            <p>{{ [current.category, current.dateLabel].filter(Boolean).join(' · ') }}</p>
          </div>
          <button v-if="photos.length > 1" type="button" class="viewer-btn" aria-label="Foto berikutnya" @click="step(1)">
            <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </div>
        <p v-if="current.description" :key="current.id" class="viewer-desc">{{ current.description }}</p>
        <div v-if="$slots.actions" class="viewer-actions"><slot name="actions" /></div>
      </footer>
    </section>
  </ion-modal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { IonIcon, IonModal, IonSpinner } from '@ionic/vue'
import { chevronBackOutline, chevronForwardOutline, closeOutline, contractOutline, expandOutline } from 'ionicons/icons'

export interface ViewerPhoto {
  id: string
  title: string
  category: string
  description: string
  dateLabel: string
  image: string
}

const props = defineProps<{ photos: ViewerPhoto[]; modelValue: string | null }>()
const emit = defineEmits<{ (e: 'update:modelValue', id: string): void; (e: 'close'): void }>()

const ZOOM = 2.5
const MAX_SCALE = 4
const SWIPE_PX = 60
const TAP_SLOP = 8
const DOUBLE_TAP_MS = 300

/* Dilacak lewat id agar pembaruan realtime tidak menukar foto yang sedang dibuka. */
const index = computed(() => props.photos.findIndex((photo) => photo.id === props.modelValue))
const current = computed(() => props.photos[index.value] ?? null)

const stage = ref<HTMLElement | null>(null)
const image = ref<HTMLImageElement | null>(null)
const ready = ref(false)
const failed = ref(false)
const dragging = ref(false)
const scale = ref(1)
const x = ref(0)
const y = ref(0)
const zoomed = computed(() => scale.value > 1.01)

function step(delta: number) {
  const total = props.photos.length
  if (total < 2) return
  emit('update:modelValue', props.photos[(index.value + delta + total) % total].id)
}

function resetView() {
  scale.value = 1
  x.value = 0
  y.value = 0
}

watch(() => current.value?.image, () => {
  resetView()
  ready.value = false
  failed.value = false
  pointers.clear()
  // Tetangga dimuat lebih dulu supaya geser tidak menunggu.
  if (!current.value) return
  for (const delta of [-1, 1]) {
    const next = props.photos[(index.value + delta + props.photos.length) % props.photos.length]
    if (next) new Image().src = next.image
  }
})

/** Menahan geseran agar foto yang diperbesar tidak lepas dari bingkai. */
function clamp() {
  const box = stage.value
  const img = image.value
  if (!box || !img?.naturalWidth) return
  const fit = Math.min(box.clientWidth / img.naturalWidth, box.clientHeight / img.naturalHeight)
  const maxX = Math.max(0, (img.naturalWidth * fit * scale.value - box.clientWidth) / 2)
  const maxY = Math.max(0, (img.naturalHeight * fit * scale.value - box.clientHeight) / 2)
  x.value = Math.min(maxX, Math.max(-maxX, x.value))
  y.value = Math.min(maxY, Math.max(-maxY, y.value))
}

/** px/py dihitung dari tengah bingkai, jadi titik di bawah jari tetap di tempat. */
function zoomAt(target: number, px: number, py: number) {
  const next = Math.min(MAX_SCALE, Math.max(1, target))
  const ratio = next / scale.value
  x.value = px - (px - x.value) * ratio
  y.value = py - (py - y.value) * ratio
  scale.value = next
  clamp()
}

function toggleZoom(px: number, py: number) {
  if (zoomed.value) resetView()
  else zoomAt(ZOOM, px, py)
}

type Point = { x: number; y: number }
const pointers = new Map<number, Point>()
let start: Point = { x: 0, y: 0 }
let last: Point = { x: 0, y: 0 }
let pinch = 0
let moved = false
let lastTap = 0

function local(event: PointerEvent): Point {
  const box = stage.value!.getBoundingClientRect()
  return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 }
}

function onDown(event: PointerEvent) {
  if (!ready.value) return
  stage.value?.setPointerCapture(event.pointerId)
  const point = local(event)
  pointers.set(event.pointerId, point)
  dragging.value = true
  if (pointers.size === 1) {
    start = last = point
    moved = false
  } else {
    const [a, b] = [...pointers.values()]
    pinch = Math.hypot(a.x - b.x, a.y - b.y)
    moved = true
  }
}

function onMove(event: PointerEvent) {
  if (!pointers.has(event.pointerId)) return
  const point = local(event)
  pointers.set(event.pointerId, point)

  if (pointers.size > 1) {
    const [a, b] = [...pointers.values()]
    const distance = Math.hypot(a.x - b.x, a.y - b.y)
    if (pinch) zoomAt(scale.value * (distance / pinch), (a.x + b.x) / 2, (a.y + b.y) / 2)
    pinch = distance
    return
  }

  if (Math.hypot(point.x - start.x, point.y - start.y) > TAP_SLOP) moved = true
  if (zoomed.value) {
    x.value += point.x - last.x
    y.value += point.y - last.y
    clamp()
  } else if (props.photos.length > 1) {
    x.value = point.x - start.x
  }
  last = point
}

function onUp(event: PointerEvent) {
  if (!pointers.has(event.pointerId)) return
  const point = local(event)
  pointers.delete(event.pointerId)

  if (pointers.size) {
    // Dari cubit kembali ke satu jari tanpa lompatan atau geser foto.
    start = last = [...pointers.values()][0]
    pinch = 0
    return
  }
  dragging.value = false

  if (!zoomed.value) {
    const dx = x.value
    resetView()
    if (event.type === 'pointerup' && Math.abs(dx) > SWIPE_PX) {
      step(dx < 0 ? 1 : -1)
      return
    }
  }
  if (moved || event.type === 'pointercancel') return

  const now = performance.now()
  if (now - lastTap < DOUBLE_TAP_MS) {
    lastTap = 0
    toggleZoom(point.x, point.y)
  } else {
    lastTap = now
  }
}
</script>

<style scoped>
.photo-viewer-modal {
  --width: 100%;
  --height: 100%;
  --border-radius: 0;
  --background: #14170f;
}

.viewer {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #14170f;
  color: #f4f1e8;
  -webkit-tap-highlight-color: transparent;
}

.viewer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: calc(var(--safe-top) + 8px) 12px 8px 20px;
}
.viewer-count { font-size: 0.875rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.viewer-tools { display: flex; gap: 8px; }

.viewer-btn {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: rgba(244, 241, 232, 0.12);
  color: #f4f1e8;
  cursor: pointer;
  touch-action: manipulation;
  transition: transform var(--dur-fast) var(--ease-out);
}
.viewer-btn ion-icon { font-size: 1.375rem; }
.viewer-btn:active:not(:disabled) { transform: scale(0.93); }
.viewer-btn:disabled { opacity: 0.4; }
.viewer-btn:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }

.viewer-stage {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.viewer-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  pointer-events: none;
}
.viewer-img.settle { transition: transform var(--dur-base) var(--ease-out); }
.viewer-state { position: absolute; top: 50%; left: 50%; translate: -50% -50%; margin: 0; white-space: nowrap; color: #f4f1e8; }

.viewer-info { padding: 12px 12px calc(var(--safe-bottom) + 14px); }
.viewer-nav { display: flex; align-items: center; gap: 10px; }
.viewer-heading { flex: 1; min-width: 0; text-align: center; }
.viewer-heading h2 { margin: 0; color: #f4f1e8; font-size: 0.9375rem; font-weight: 700; line-height: 1.35; }
.viewer-heading p { margin: 3px 0 0; color: #c9c7bd; font-size: 0.75rem; }
.viewer-desc {
  max-width: 62ch;
  max-height: 22dvh;
  margin: 10px auto 0;
  padding: 0 8px;
  overflow-y: auto;
  color: #e4e1d6;
  font-size: 0.875rem;
  line-height: 1.65;
  white-space: pre-line;
}
.viewer-actions { display: flex; justify-content: center; gap: 12px; margin-top: 12px; }

@media (prefers-reduced-motion: reduce) {
  .viewer-img.settle,
  .viewer-btn { transition: none; }
}
</style>
