<template>
  <!--
    Satu canvas seukuran layar untuk semua yang bergerak. Biaya memorinya tetap
    pada zoom berapa pun, dan gambarnya vektor sehingga selalu tajam.
  -->
  <canvas
    v-if="!reduceMotion"
    ref="canvas"
    :class="['traffic', { 'is-dimmed': dimmed }]"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { MOVERS, poseAt, type Mover } from '../../utils/siteplanMovers'
import type { Camera } from '../../utils/siteplanCamera'

const props = defineProps<{ width: number; height: number; dimmed?: boolean }>()

/* Ruang gambar denah, dipaskan ke viewport dengan cara yang sama seperti SVG-nya. */
const MAP_WIDTH = 1252
const MAP_HEIGHT = 1257

/* Memudar di tepi lanskap. */
const FADE_FROM = 1500
const FADE_TO = 2000

/* Saat peta diam cukup 30 fps; saat digerakkan, sync() menggambar tiap frame. */
const IDLE_INTERVAL = 1000 / 31

const reduceMotion =
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

const canvas = ref<HTMLCanvasElement | null>(null)
let context: CanvasRenderingContext2D | null = null
let camera: Camera = { panX: 0, panY: 0, scale: 1, rotation: 0 }
let ratio = 1
let frame = 0
let drawnAt = 0

function box(x: number, y: number, width: number, height: number, radius: number, color: string) {
  context!.fillStyle = color
  context!.beginPath()
  if (typeof context!.roundRect === 'function') context!.roundRect(x, y, width, height, radius)
  else context!.rect(x, y, width, height)
  context!.fill()
}

function dot(x: number, y: number, radius: number, color: string) {
  context!.fillStyle = color
  context!.beginPath()
  context!.arc(x, y, radius, 0, Math.PI * 2)
  context!.fill()
}

/* Semua menghadap +x; satuan = satuan denah. */
const SPRITES: Record<Mover['kind'], (color: string, time: number) => void> = {
  car(color) {
    box(-7.2, -2.5, 16, 8, 2.5, 'rgba(0, 0, 0, 0.3)')
    box(-8, -4, 16, 8, 2.5, color)
    box(0.5, -3, 4, 6, 1, 'rgba(20, 30, 40, 0.75)')
    box(-6.25, -3, 2.75, 6, 0.8, 'rgba(20, 30, 40, 0.5)')
  },
  motor(color) {
    box(-3.6, 0, 9, 2.6, 1.3, 'rgba(0, 0, 0, 0.3)')
    box(-4.6, -0.8, 2.8, 1.6, 0.8, '#1a1a1a')
    box(2, -0.8, 2.8, 1.6, 0.8, '#1a1a1a')
    box(-2.8, -1.3, 5.8, 2.6, 1.3, color)
    box(1.5, -2.4, 0.8, 4.8, 0.3, '#2d2d2d')
    box(-1.8, -2, 2.6, 4, 1.2, '#2f3b46')
    dot(0, 0, 1.4, '#f2efe6')
  },
  walker(color, time) {
    const step = Math.sin(time * 9) * 1.2
    dot(0.9, 1.2, 2.2, 'rgba(0, 0, 0, 0.25)')
    box(step - 0.9, -1.7, 1.8, 1.1, 0.5, '#2d2d2d')
    box(-step - 0.9, 0.6, 1.8, 1.1, 0.5, '#2d2d2d')
    box(-1.2, -2.5, 2.4, 5, 1.2, color)
    dot(0.2, 0, 1.25, '#5a3d2b')
  }
}

function draw(now: number) {
  const element = canvas.value
  if (!element || !context) return
  drawnAt = now

  const { width, height } = element
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.clearRect(0, 0, width, height)

  /* Urutan sama dengan transform .map-world, lalu dipaskan seperti SVG-nya. */
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  context.translate(props.width / 2 + camera.panX, props.height / 2 + camera.panY)
  context.scale(camera.scale, camera.scale)
  context.rotate((camera.rotation * Math.PI) / 180)
  const fit = Math.min(props.width / MAP_WIDTH, props.height / MAP_HEIGHT)
  context.scale(fit, fit)
  context.translate(-MAP_WIDTH / 2, -MAP_HEIGHT / 2)

  const matrix = context.getTransform()
  const margin = 16 * camera.scale * fit * ratio
  const seconds = now / 1000

  for (const mover of MOVERS) {
    const { x, y, heading } = poseAt(mover, seconds)
    const fade = (FADE_TO - Math.hypot(x - MAP_WIDTH / 2, y - MAP_HEIGHT / 2)) / (FADE_TO - FADE_FROM)
    if (fade <= 0) continue

    /* Yang di luar layar tidak digambar. */
    const screenX = matrix.a * x + matrix.c * y + matrix.e
    const screenY = matrix.b * x + matrix.d * y + matrix.f
    if (screenX < -margin || screenY < -margin || screenX > width + margin || screenY > height + margin) continue

    context.setTransform(matrix)
    context.translate(x, y)
    context.rotate(heading)
    context.globalAlpha = Math.min(1, fade)
    SPRITES[mover.kind](mover.color, seconds + mover.phase)
  }
  context.globalAlpha = 1
}

function tick(now: number) {
  frame = requestAnimationFrame(tick)
  if (now - drawnAt >= IDLE_INTERVAL) draw(now)
}

function resize() {
  const element = canvas.value
  if (!element) return
  ratio = Math.min(window.devicePixelRatio || 1, 2)
  element.width = Math.round(props.width * ratio)
  element.height = Math.round(props.height * ratio)
  draw(performance.now())
}

/* Dipanggil SiteplanMap setiap kali transform peta ditulis, agar tidak tertinggal. */
function sync(next: Camera) {
  camera = next
  draw(performance.now())
}

defineExpose({ sync })

watch(() => [props.width, props.height], resize)

onMounted(() => {
  if (!canvas.value) return
  context = canvas.value.getContext('2d')
  if (!context) return
  resize()
  frame = requestAnimationFrame(tick)
})

onBeforeUnmount(() => cancelAnimationFrame(frame))
</script>

<style scoped>
.traffic {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  transition: opacity var(--dur-base) var(--ease-out);
}

/* Blok sedang dibuka: ikut redup seperti sekitarnya. */
.traffic.is-dimmed {
  opacity: 0.6;
}
</style>
