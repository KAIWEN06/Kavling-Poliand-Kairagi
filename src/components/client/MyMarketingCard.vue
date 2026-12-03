<template>
  <section v-if="marketer" class="my-mk" aria-label="Pemasar Anda">
    <small>Pemasar Anda</small>
    <strong>{{ marketer.name || 'Tim pemasaran' }}</strong>
    <span v-if="marketer.linked_at">Terhubung sejak {{ formatDay(marketer.linked_at) }}</span>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { supabase } from '@/services/config/supabase'

const marketer = ref<{ name: string | null; linked_at: string | null } | null>(null)

function formatDay(value: string) {
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
}

async function load() {
  const { data, error } = await supabase.rpc('get_my_marketing')
  if (error) {
    // Kartu tambahan: bila gagal, data lama dipertahankan.
    console.error('Gagal memuat pemasar:', error)
    return
  }
  marketer.value = data
}

onMounted(load)
defineExpose({ refresh: load })
</script>

<style scoped>
.my-mk { display: grid; gap: 2px; min-width: 0; padding: var(--space-4); border: 1px solid var(--border-default); border-radius: var(--radius-lg); background: var(--surface-primary); overflow-wrap: anywhere; }
small, span { color: var(--text-secondary); font-size: var(--text-sm); }
strong { color: var(--text-primary); font-size: var(--text-md); }
</style>
