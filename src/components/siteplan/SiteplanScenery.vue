<template>
  <svg
    class="scenery"
    viewBox="0 0 1252 1257"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    focusable="false"
  >
    <!-- Satu gambar diam; lihat utils/siteplanScenery.ts. -->
    <image
      v-if="source"
      :href="source"
      :x="SCENERY_BOX.x"
      :y="SCENERY_BOX.y"
      :width="SCENERY_BOX.size"
      :height="SCENERY_BOX.size"
    />
  </svg>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { SCENERY_BOX, buildSceneryMarkup } from '../../utils/siteplanScenery'

const source = ref('')
let frame = 0
let disposed = false

/*
 * Lanskap dijadikan bitmap sekali saja. Bila dibiarkan sebagai SVG, HP menggambar
 * ulang ribuan bentuknya setiap kali zoom berhenti dan peta berkedip.
 */
const BITMAP_SIZE = 3072

async function toBitmapUrl(vectorUrl: string): Promise<string> {
  const image = new Image()
  image.src = vectorUrl
  await image.decode()

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = BITMAP_SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas 2d tidak tersedia')
  context.drawImage(image, 0, 0, BITMAP_SIZE, BITMAP_SIZE)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9))
  /* Lepas memori canvas segera; penting di HP. */
  canvas.width = canvas.height = 0
  if (!blob) throw new Error('gagal membuat bitmap lanskap')
  return URL.createObjectURL(blob)
}

async function build() {
  const vectorUrl = URL.createObjectURL(
    new Blob([buildSceneryMarkup()], { type: 'image/svg+xml' })
  )

  /* Gagal membuat bitmap: tetap tampilkan versi SVG. */
  const url = await toBitmapUrl(vectorUrl).catch(() => vectorUrl)

  if (url !== vectorUrl) URL.revokeObjectURL(vectorUrl)
  if (disposed) URL.revokeObjectURL(url)
  else source.value = url
}

/* Dirakit setelah frame pertama, agar denah tampil lebih dulu. */
onMounted(() => {
  frame = requestAnimationFrame(() => {
    frame = requestAnimationFrame(build)
  })
})

onBeforeUnmount(() => {
  disposed = true
  cancelAnimationFrame(frame)
  if (source.value) URL.revokeObjectURL(source.value)
})
</script>

<style scoped>
.scenery {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  pointer-events: none;
  /* Lanskap sengaja meluber ke luar kotak gambar; .map-viewport yang memotong. */
  overflow: visible;
}
</style>
