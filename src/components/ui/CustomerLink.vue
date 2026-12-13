<script setup lang="ts">
// Nama klien yang bisa diketuk menuju datanya, sesuai panel yang sedang dibuka.
// Tanpa ID, nama tampil sebagai teks biasa.
import { useRouter } from 'vue-router'

const props = defineProps<{ id?: number | null; name: string }>()
const router = useRouter()

function open() {
  const path = router.currentRoute.value.path
  const base = path.startsWith('/owner') ? '/owner/data/pembeli'
    : path.startsWith('/admin') ? '/admin/pembeli'
      : path.startsWith('/kepala-marketing') ? '/kepala-marketing/clients'
        : '/marketing/clients'
  void router.push(`${base}/${props.id}`)
}
</script>

<template>
  <button v-if="id" type="button" class="customer-link" :aria-label="`Lihat data ${name}`" @click.stop="open">{{ name }}<span aria-hidden="true"> ›</span></button>
  <span v-else>{{ name }}</span>
</template>

<style scoped>
.customer-link { min-height: 44px; max-width: 100%; padding: 0; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 700; text-align: left; text-decoration: underline; overflow-wrap: anywhere; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.customer-link:active { opacity: 0.6; }
.customer-link:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
</style>
