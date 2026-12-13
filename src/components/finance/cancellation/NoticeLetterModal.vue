<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import DocumentViewerModal from '@/components/ui/DocumentViewerModal.vue'
import type { ClientNotice } from '@/services/Finance/purchaseCancellationService'
import { buildNoticeLetter } from '@/utils/noticeLetter'

const props = defineProps<{ notice: ClientNotice | null }>()
const emit = defineEmits<{ close: [] }>()

const url = ref('')
const loading = ref(false)
const error = ref('')

function release() {
  if (url.value) URL.revokeObjectURL(url.value)
  url.value = ''
}
async function load() {
  const notice = props.notice
  if (!notice) return
  release()
  error.value = ''
  loading.value = true
  try {
    const blob = await buildNoticeLetter(notice)
    if (props.notice?.id === notice.id) url.value = URL.createObjectURL(blob)
  } catch {
    error.value = 'Surat belum bisa dibuka. Periksa koneksi lalu coba lagi.'
  } finally {
    loading.value = false
  }
}
watch(() => props.notice?.id, load, { immediate: true })
onBeforeUnmount(release)
</script>

<template>
  <DocumentViewerModal
    :open="notice !== null"
    :url="url"
    :file-name="notice ? `Surat-Peringatan-${notice.level}.pdf` : ''"
    :loading="loading"
    :error="error"
    can-retry
    @close="emit('close')"
    @retry="load"
  />
</template>
