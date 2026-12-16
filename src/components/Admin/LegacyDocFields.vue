<template>
  <div class="docs">
    <div v-for="item in items" :key="item.type" class="mk-field doc">
      <span>{{ item.label }} <em>(opsional)</em></span>
      <FileInput :accept="accept" :selected="!!modelValue[item.type]" :aria-label="`Berkas ${item.label}`" @change="pick($event, item.type)" />
      <small v-if="modelValue[item.type]">{{ modelValue[item.type]!.name }}</small>
      <small v-else>{{ item.hint }}</small>
    </div>
    <p v-if="error" class="err" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import FileInput from '@/components/ui/FileInput.vue'
import type { LegacyDocFiles, LegacyDocType } from '@/services/Admin/legacySaleService'

const props = defineProps<{ modelValue: LegacyDocFiles }>()
const emit = defineEmits<{ 'update:modelValue': [value: LegacyDocFiles] }>()

const accept = 'image/jpeg,image/png,image/webp,application/pdf'
const items: Array<{ type: LegacyDocType; label: string; hint: string }> = [
  { type: 'KTP', label: 'KTP pembeli', hint: 'Foto atau PDF, maks. 5 MB.' },
  { type: 'KK', label: 'Kartu keluarga', hint: 'Foto atau PDF, maks. 5 MB.' },
  { type: 'NPWP', label: 'NPWP', hint: 'Foto atau PDF, maks. 5 MB.' },
]
const error = ref('')

function pick(event: Event, type: LegacyDocType) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  error.value = ''
  if (file && (!accept.split(',').includes(file.type) || file.size > 5 * 1024 * 1024)) {
    error.value = 'Pilih JPG, PNG, WEBP, atau PDF berukuran maksimal 5 MB.'
    input.value = ''
    return
  }
  emit('update:modelValue', { ...props.modelValue, [type]: file })
}
</script>

<style scoped>
.docs { display: grid; gap: 12px; min-width: 0; }
.doc small { color: var(--text-secondary); font-size: 0.75rem; overflow-wrap: anywhere; }
.err { margin: 0; color: #a32d2d; font-size: 0.8125rem; }
</style>
