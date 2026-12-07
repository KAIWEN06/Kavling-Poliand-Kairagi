<template>
  <!-- `:key` membuat iframe baru saat titik berubah, supaya tombol kembali tidak mundur di riwayat peta. -->
  <iframe
    :key="src"
    :src="src"
    :title="title"
    class="google-map"
    loading="lazy"
    referrerpolicy="no-referrer-when-downgrade"
    allowfullscreen
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { mapEmbedUrl } from '@/utils/locationSettings'

/** Peta sematan resmi Google: citra satelitnya sama dengan yang tampil di aplikasi Google Maps. */
const props = withDefaults(
  defineProps<{ lat: number; lng: number; zoom: number; title: string; satellite?: boolean }>(),
  { satellite: true },
)
const src = computed(() => mapEmbedUrl(props, props.satellite))
</script>

<style scoped>
.google-map { display: block; width: 100%; height: 100%; border: 0; background: var(--surface-sunken, #f0ede5); }
</style>
