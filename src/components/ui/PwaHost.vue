<template>
  <!-- Tidak menggambar apa pun; hanya memunculkan toast saat versi baru web siap dipasang. -->
  <span v-show="false" aria-hidden="true" />
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { useToast } from '@/composables/useToast'
import { applyUpdate, pwaState } from '@/services/pwa/pwaService'

const toast = useToast()

watch(
  pwaState.updateReady,
  (ready) => {
    if (!ready) return
    toast.info('Versi baru PoliLand sudah siap.', {
      key: 'pwa-update',
      duration: 0,
      actionLabel: 'Perbarui',
      onTap: applyUpdate,
    })
  },
  { immediate: true },
)
</script>
