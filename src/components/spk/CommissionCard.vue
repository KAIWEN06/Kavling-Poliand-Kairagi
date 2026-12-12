<template>
  <article class="commission-card">
    <h3>{{ isBooking ? 'Komisi tanda jadi' : 'Komisi penjualan' }}</h3>
    <dl class="info-grid">
      <div><dt>Nama pemasar</dt><dd>{{ commission.profiles?.full_name || '-' }}</dd></div>
      <div><dt>Dasar hitung</dt><dd>{{ formatRupiah(commission.base_amount) }}</dd></div>
      <div><dt>Persen</dt><dd>{{ commission.commission_rate != null ? `${Number(commission.commission_rate)}%` : '-' }}</dd></div>
      <div><dt>Nilai komisi</dt><dd>{{ formatRupiah(commission.commission_amount) }}</dd></div>
      <div><dt>Status</dt><dd><StatusBadge :label="commissionStatusLabel(commission.status)" :tone="commissionStatusTone(commission.status)" /></dd></div>
      <div v-if="commission.status === 'Paid'"><dt>Dibayar pada</dt><dd>{{ formatDate(commission.paid_at) }}</dd></div>
      <div v-else><dt>Jadwal cair</dt><dd>{{ commission.release_date ? formatDate(commission.release_date) : '-' }}</dd></div>
      <div v-if="commission.bank_reference"><dt>Referensi</dt><dd>{{ commission.bank_reference }}</dd></div>
      <div v-if="commission.payout_note"><dt>Catatan</dt><dd>{{ commission.payout_note }}</dd></div>
    </dl>
    <p v-if="commission.status === 'Pending'" class="commission-rule">{{ rule }}</p>
    <div v-if="commission.status === 'Eligible' || commission.status === 'Processing'" class="commission-pay">
      <div class="commission-date"><span>Tanggal bayar</span><DateField v-model="paidDate" :min="commission.release_date || undefined" :max="todayWita()" aria-label="Tanggal bayar komisi" /></div>
      <label class="commission-proof">
        <span>{{ proof ? proof.name : 'Pilih bukti bayar (JPG, PNG, WEBP, PDF, maks. 5 MB)' }}</span>
        <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" aria-label="Bukti bayar komisi" @change="onProof" />
      </label>
      <input v-model="reference" class="commission-text" type="text" maxlength="60" placeholder="Nomor referensi (opsional)" aria-label="Nomor referensi" />
      <textarea v-model="note" class="commission-text" maxlength="300" rows="2" placeholder="Catatan untuk pemasar (opsional)" aria-label="Catatan pembayaran komisi"></textarea>
      <AppButton size="small" :loading="paying" :disabled="!proof || !paidDate" @click="pay">Tandai sudah dibayar</AppButton>
    </div>
    <AppButton v-else-if="commission.status === 'Paid' && commission.proof_path" size="small" variant="secondary" @click="openProof">Lihat bukti</AppButton>
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
    <DocumentViewerModal
      :open="viewing"
      :url="viewUrl"
      :file-name="`Bukti-komisi-${commission.id}.${commission.proof_path?.split('.').pop() ?? 'jpg'}`"
      :subtitle="`${commission.profiles?.full_name ?? 'Pemasar'}, ${formatRupiah(commission.commission_amount)}`"
      :loading="viewLoading"
      :error="viewError"
      can-retry
      @close="viewing = false"
      @retry="openProof"
    />
  </article>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import DateField from '@/components/ui/DateField.vue'
import DocumentViewerModal from '@/components/ui/DocumentViewerModal.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { getCommissionProofUrl, payMarketingCommission, todayWita, validateCommissionProof } from '@/services/Admin/spkReviewService'
import { commissionStatusLabel, commissionStatusTone, formatDate, formatRupiah } from '@/utils/marketingStatus'

const props = defineProps<{ commission: any; cash: boolean }>()
const emit = defineEmits<{ paid: []; dirty: [value: boolean] }>()

const isBooking = computed(() => props.commission.commission_type === 'Booking Fee')
const rule = computed(() => {
  if (isBooking.value) return 'Bisa dibayar setelah tanda jadi terkonfirmasi.'
  if (props.cash) return 'Cair 7 hari setelah tanggal tanda tangan AJB.'
  return `Cair 7 hari setelah pembayaran di luar tanda jadi mencapai ${Number(props.commission.release_threshold_percent ?? 50)}% dari total harga.`
})

const paidDate = ref(todayWita())
const proof = ref<File | null>(null)
const reference = ref('')
const note = ref('')
const paying = ref(false)
const error = ref('')

watch(() => Boolean(paying.value || proof.value || reference.value || note.value), (value) => emit('dirty', value))

function onProof(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  error.value = file ? validateCommissionProof(file) : ''
  proof.value = error.value ? null : file
  if (!proof.value) input.value = ''
}

const viewing = ref(false)
const viewUrl = ref('')
const viewLoading = ref(false)
const viewError = ref('')
async function openProof() {
  viewing.value = true
  viewUrl.value = ''
  viewError.value = ''
  viewLoading.value = true
  try {
    viewUrl.value = await getCommissionProofUrl(props.commission.proof_path)
  } catch {
    viewError.value = 'Bukti belum bisa dibuka. Coba lagi.'
  } finally {
    viewLoading.value = false
  }
}

async function pay() {
  if (!proof.value || paying.value) return
  paying.value = true
  error.value = ''
  try {
    await payMarketingCommission(Number(props.commission.id), proof.value, {
      paidDate: paidDate.value, bankReference: reference.value, note: note.value,
    })
    proof.value = null
    reference.value = ''
    note.value = ''
    emit('paid')
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Komisi gagal dicairkan.'
  } finally {
    paying.value = false
  }
}
</script>

<style scoped>
.commission-card + .commission-card { margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--border-default); }
.commission-card h3 { margin: 0 0 10px; font-size: 0.9375rem; }
.info-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin: 0; }
.info-grid dt { color: var(--text-secondary); font-size: 0.75rem; }
.info-grid dd { margin: 2px 0 0; font-size: 0.875rem; font-weight: 600; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
.commission-rule { margin: 10px 0 0; color: var(--text-secondary); font-size: 0.8125rem; line-height: 1.5; }
.commission-pay { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
.commission-date { display: grid; flex: 1 1 100%; gap: 6px; color: var(--text-secondary); font-size: 0.8125rem; }
.commission-proof { display: flex; align-items: center; flex: 1 1 100%; min-height: 44px; padding: 0 12px; border: 1px dashed var(--border-default); border-radius: var(--radius-control); color: var(--text-secondary); font-size: 0.8125rem; cursor: pointer; overflow: hidden; touch-action: manipulation; }
.commission-proof span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.commission-proof input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.commission-proof:focus-within { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.commission-text { flex: 1 1 100%; min-height: 44px; padding: 10px 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); font: inherit; font-size: 1rem; line-height: 1.5; resize: vertical; }
.commission-card > .app-button, .commission-card > button { margin-top: 12px; }
</style>
