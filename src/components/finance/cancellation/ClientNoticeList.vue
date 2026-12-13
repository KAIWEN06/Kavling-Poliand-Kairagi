<script setup lang="ts">
import { ref, watch } from 'vue'
import NoticeLetterModal from './NoticeLetterModal.vue'
import { purchaseCancellationService, type ClientNotice } from '@/services/Finance/purchaseCancellationService'
import './cancellation.css'

const props = defineProps<{ transactionId: number; refreshKey: number }>()

const notices = ref<ClientNotice[]>([])
const viewing = ref<ClientNotice | null>(null)

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

async function load() {
  const id = props.transactionId
  try {
    const rows = await purchaseCancellationService.listClientNotices(id)
    if (id === props.transactionId) notices.value = rows
  } catch (cause) {
    console.warn('[Surat Peringatan] Belum dapat dimuat:', cause)
  }
}
watch(() => [props.transactionId, props.refreshKey], load, { immediate: true })

async function read(notice: ClientNotice) {
  viewing.value = notice
  if (notice.received_date) return
  try {
    notice.received_date = await purchaseCancellationService.openNotice(notice.id)
  } catch (cause) {
    console.warn('[Surat Peringatan] Tanda baca belum tersimpan:', cause)
  }
}
</script>

<template>
  <ul v-if="notices.length" class="pc-list" aria-label="Surat peringatan">
    <li v-for="notice in notices" :key="notice.id" class="pc-card">
      <div class="pc-card__top">
        <h3>Surat peringatan {{ notice.level }}</h3>
        <span :class="notice.received_date ? 'pc-muted' : 'pc-late'">{{ notice.received_date ? 'Dibaca' : 'Baru' }}</span>
      </div>
      <p class="pc-muted">{{ formatDate(notice.sent_date) }}</p>
      <button v-if="notice.body" type="button" class="pc-btn" @click="read(notice)">Baca surat</button>
      <p v-else class="pc-muted">Dikirim lewat {{ notice.delivery_method }}.</p>
    </li>
  </ul>
  <NoticeLetterModal :notice="viewing" @close="viewing = null" />
</template>
