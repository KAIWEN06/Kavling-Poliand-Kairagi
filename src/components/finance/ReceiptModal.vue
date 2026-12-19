<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import DocumentViewerModal from '@/components/ui/DocumentViewerModal.vue'
import { loadReceiptData, type ReceiptData } from '@/services/Finance/receiptService'
import { renderPdfFirstPage } from '@/utils/pdfPreview'
import { buildReceiptPdf, receiptFileName, receiptShareText } from '@/utils/receiptPdf'

/** Kuitansi PDF untuk satu pembayaran terkonfirmasi. Klien melihat, admin juga bisa membagikan. */
const props = defineProps<{ paymentId: number | null; shareToClient?: boolean }>()
const emit = defineEmits<{ close: [] }>()

const url = ref('')
const pdfUrl = ref('')
const data = ref<ReceiptData | null>(null)
const loading = ref(false)
const error = ref('')
let request = 0

function release() {
  if (url.value) URL.revokeObjectURL(url.value)
  if (pdfUrl.value) URL.revokeObjectURL(pdfUrl.value)
  url.value = ''
  pdfUrl.value = ''
}

async function load() {
  const id = props.paymentId
  release()
  data.value = null
  error.value = ''
  if (id == null) return
  const mine = ++request
  loading.value = true
  try {
    const receipt = await loadReceiptData(id)
    const pdf = await buildReceiptPdf(receipt)
    const preview = await renderPdfFirstPage(pdf)
    if (mine !== request) return
    data.value = receipt
    pdfUrl.value = URL.createObjectURL(pdf)
    url.value = URL.createObjectURL(preview)
  } catch (cause) {
    console.error('[ReceiptModal] Kuitansi gagal dibuat:', cause)
    if (mine === request) error.value = 'Kuitansi belum bisa dibuka. Periksa koneksi lalu coba lagi.'
  } finally {
    if (mine === request) loading.value = false
  }
}

watch(() => props.paymentId, load, { immediate: true })
onBeforeUnmount(release)

const fileName = computed(() => (data.value ? receiptFileName(data.value) : 'Kuitansi.pdf'))
const shareText = computed(() => (data.value ? receiptShareText(data.value) : ''))
</script>

<template>
  <DocumentViewerModal
    :open="paymentId !== null"
    :url="url"
    :file-url="pdfUrl"
    :whatsapp-phone="shareToClient && data ? data.buyerPhone : ''"
    :file-name="fileName"
    :subtitle="data ? data.buyerName : ''"
    :share-text="shareText || 'Kuitansi pembayaran'"
    :loading="loading"
    :error="error"
    mime-type="image/png"
    can-retry
    @close="emit('close')"
    @retry="load"
  />
</template>
