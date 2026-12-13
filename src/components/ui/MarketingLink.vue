<script setup lang="ts">
// Nama pemasar yang bisa diketuk menuju data dirinya. Panel tanpa izin (Pemasar, Client)
// dan baris tanpa ID menampilkan teks biasa.
import { computed } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ id?: string | null; name: string }>()
const router = useRouter()

const base = computed(() => {
  const path = router.currentRoute.value.path
  if (path.startsWith('/kepala-marketing')) return '/kepala-marketing/tim'
  return path.startsWith('/admin') || path.startsWith('/owner') ? '/admin/pemasar' : ''
})
</script>

<template>
  <button v-if="id && base" type="button" class="marketing-link" :aria-label="`Lihat data diri ${name}`" @click.stop="router.push(`${base}/${id}`)">{{ name }}<span aria-hidden="true"> ›</span></button>
  <span v-else>{{ name }}</span>
</template>

<style scoped>
.marketing-link { min-height: 44px; max-width: 100%; padding: 0; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 700; text-align: left; text-decoration: underline; overflow-wrap: anywhere; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.marketing-link:active { opacity: 0.6; }
.marketing-link:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
</style>
