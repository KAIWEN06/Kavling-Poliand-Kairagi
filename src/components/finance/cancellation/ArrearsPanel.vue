<script setup lang="ts">
import CustomerLink from '@/components/ui/CustomerLink.vue'
import DateField from '@/components/ui/DateField.vue'
import { computed, onMounted, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { logoWhatsapp } from 'ionicons/icons'
import AppModal from '@/components/ui/AppModal.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import DirectCancelModal from './DirectCancelModal.vue'
import NoticeLetterModal from './NoticeLetterModal.vue'
import { noticeWhatsappText } from '@/utils/noticeLetter'
import { buildWhatsappLink } from '@/utils/marketingStatus'
import { useToast } from '@/composables/useToast'
import { usePagination } from '@/composables/usePagination'
import { currentMakassarDay } from '@/utils/financialCashflow'
import { formatRupiah } from '@/utils/installmentFormat'
import {
  purchaseCancellationService,
  type ArrearsItem,
  type CancellableTransaction,
  type ClientNotice,
} from '@/services/Finance/purchaseCancellationService'
import './cancellation.css'

const toast = useToast()
const items = ref<ArrearsItem[]>([])
const loading = ref(true)
const loadError = ref('')

const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    items.value = await purchaseCancellationService.listArrears()
  } catch (cause: any) {
    loadError.value = cause?.message || 'Daftar tunggakan belum dapat dimuat.'
  } finally {
    loading.value = false
  }
}
onMounted(load)

const search = ref('')
const filtered = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return items.value
  return items.value.filter((item) =>
    [item.customer_name, item.lot_number, item.customer_phone].some((value) => String(value ?? '').toLowerCase().includes(term)))
})
const pager = usePagination(filtered, { pageSize: 5, resetOn: search })

const addDays = (value: string, days: number) => {
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// Jadwal surat mengikuti issue_due_default_notices: hari ke-30, 60, 75, dengan jeda 30 lalu 15 hari.
function holdNote(item: ArrearsItem) {
  if (item.hold_reason !== 'Surat peringatan belum lengkap.') return item.hold_reason
  const level = item.notices.length + 1
  let earliest = addDays(item.oldest_due_date, [30, 60, 75][level - 1])
  const previous = item.notices.find((notice) => notice.level === level - 1)
  if (previous) {
    const afterPrevious = addDays(previous.sent_date, level === 2 ? 30 : 15)
    if (afterPrevious > earliest) earliest = afterPrevious
  }
  return earliest > currentMakassarDay() ? `SP${level} dikirim paling cepat ${formatDate(earliest)}.` : `SP${level} menunggu pengiriman.`
}

const noticeStatus = (notice: ClientNotice) => {
  if (!notice.received_date) return 'Belum dibuka'
  return `${notice.read_date === null ? 'Dianggap diterima' : 'Diterima'} ${formatDate(notice.received_date)}`
}

const form = ref<ArrearsItem | null>(null)
const untilDate = ref('')
const extensionReason = ref('')
const saving = ref(false)
const formError = ref('')

function openExtension(item: ArrearsItem) {
  untilDate.value = ''
  extensionReason.value = ''
  formError.value = ''
  form.value = item
}

const formReady = computed(() => Boolean(untilDate.value) && extensionReason.value.trim().length >= 3)

async function saveForm() {
  const current = form.value
  if (!current || !formReady.value || saving.value) return
  saving.value = true
  formError.value = ''
  try {
    await purchaseCancellationService.grantExtension(
      current.transaction_id, untilDate.value, extensionReason.value.trim())
    toast.success(`Perpanjangan sampai ${formatDate(untilDate.value)} tercatat.`)
    form.value = null
    await load()
  } catch (cause: any) {
    formError.value = cause?.message || 'Data belum tersimpan.'
  } finally {
    saving.value = false
  }
}

const viewing = ref<ClientNotice | null>(null)
const defaultOpen = ref(false)
const defaultTarget = ref<CancellableTransaction | null>(null)
function openDefault(item: ArrearsItem) {
  defaultTarget.value = {
    id: item.transaction_id,
    customer_name: item.customer_name ?? 'Pembeli',
    lot_number: item.lot_number ?? '-',
  }
  defaultOpen.value = true
}
</script>

<template>
  <div class="pc-stack">
    <details class="arr-rules">
      <summary>Aturan surat peringatan</summary>
      <p class="pc-muted">Surat peringatan terkirim otomatis ke aplikasi klien mulai hari ke-30, 60, dan 75, dengan jeda minimal 30 hari dari SP1 ke SP2 dan 15 hari dari SP2 ke SP3. Wanprestasi bisa ditetapkan paling cepat hari ke-90, setelah tenggang 14 hari sejak surat ketiga diterima. Surat yang tidak dibuka dianggap diterima setelah 7 hari.</p>
    </details>

    <SkeletonRowList v-if="loading" :rows="2" :fields="3" :badges="[3]" label="Memuat tunggakan" />
    <template v-else-if="loadError">
      <AppNotice tone="error" :message="loadError" />
      <button type="button" class="pc-btn" @click="load">Coba lagi</button>
    </template>
    <StatusIllustration v-else-if="!items.length" variant="success" size="sm" title="Tidak ada cicilan yang menunggak" />

    <template v-else>
      <label v-if="items.length > pager.pageSize" class="pc-field">
        Cari pembeli
        <input v-model="search" type="search" placeholder="Nama, kaveling, atau nomor HP" />
      </label>
      <p v-if="!filtered.length" class="pc-muted" role="status">Tidak ada yang cocok. Coba nama atau nomor kaveling lain.</p>

      <ul v-else class="pc-list arr-list">
        <li v-for="item in pager.items" :key="item.transaction_id" class="pc-card">
          <div class="arr-head">
            <div>
              <h3><CustomerLink :id="item.customer_id" :name="item.customer_name || 'Pembeli'" /></h3>
              <p class="pc-muted">Kaveling {{ item.lot_number }} · {{ item.customer_phone || 'Nomor kontak tidak tersedia' }}</p>
            </div>
            <span class="arr-days" :class="{ 'arr-days--late': item.days_overdue >= 90 }">Hari ke-{{ item.days_overdue }}</span>
          </div>

          <div class="arr-amount">
            <strong>{{ formatRupiah(item.overdue_amount) }}</strong>
            <p class="pc-muted">{{ item.overdue_count }} cicilan, tertua jatuh tempo {{ formatDate(item.oldest_due_date) }}</p>
          </div>

          <ul v-if="item.notices.length" class="arr-notices" aria-label="Surat peringatan">
            <li v-for="notice in item.notices" :key="notice.level">
              <div class="arr-notice__text">
                <strong>SP{{ notice.level }} dikirim {{ formatDate(notice.sent_date) }}</strong>
                <span class="pc-muted">{{ noticeStatus(notice) }}</span>
              </div>
              <div v-if="notice.body" class="arr-notice__actions">
                <button type="button" class="pc-btn" :aria-label="`Lihat SP${notice.level}`" @click="viewing = notice">Lihat</button>
                <a v-if="buildWhatsappLink(item.customer_phone)" class="pc-btn" :aria-label="`Kirim SP${notice.level} ke WhatsApp`" :href="buildWhatsappLink(item.customer_phone, noticeWhatsappText(notice))!" target="_blank" rel="noopener">
                  <ion-icon :icon="logoWhatsapp" aria-hidden="true" />Kirim
                </a>
              </div>
            </li>
          </ul>

          <p v-if="item.hold_reason" class="arr-hold">{{ holdNote(item) }}</p>

          <div class="pc-actions">
            <button type="button" class="pc-btn" @click="openExtension(item)">Beri perpanjangan</button>
            <button v-if="item.eligible" type="button" class="pc-btn pc-btn--danger" @click="openDefault(item)">Tetapkan wanprestasi</button>
          </div>
        </li>
      </ul>

      <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" scroll-to=".arr-list" label="Halaman tunggakan" />
    </template>

    <AppModal
      :model-value="form !== null"
      guard-unsaved
      title="Beri perpanjangan"
      confirm-text="Simpan"
      :loading="saving"
      :confirm-disabled="!formReady"
      @update:model-value="!$event && (form = null)"
      @confirm="saveForm"
    >
      <div v-if="form" class="pc-stack">
        <label class="pc-field">Berlaku sampai<DateField v-model="untilDate" :min="currentMakassarDay()" /></label>
        <label class="pc-field">Alasan<textarea v-model="extensionReason" rows="3" maxlength="1000" /></label>
        <AppNotice v-if="formError" tone="error" :message="formError" />
      </div>
    </AppModal>

    <NoticeLetterModal :notice="viewing" @close="viewing = null" />
    <DirectCancelModal v-model="defaultOpen" source="Default" :preset="defaultTarget" @done="load" />
  </div>
</template>

<style scoped>
.arr-rules summary { display: flex; align-items: center; min-height: 44px; font-weight: var(--font-weight-bold); cursor: pointer; }
.arr-rules summary::before { content: '›'; width: 16px; font-size: 1.125rem; }
.arr-rules[open] summary::before { transform: rotate(90deg); transform-origin: 30% 50%; }
.arr-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.arr-head > div { min-width: 0; }
.arr-days { flex: 0 0 auto; padding: 3px 10px; border: 1px solid var(--border-default); border-radius: 999px; font-weight: var(--font-weight-bold); font-variant-numeric: tabular-nums; }
.arr-days--late { border-color: var(--danger-text); color: var(--danger-text); }
.arr-amount strong { display: block; font-size: 1.375rem; line-height: 1.3; font-variant-numeric: tabular-nums; }
.arr-notices { margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--border-default); }
.arr-notices li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 10px 0; border-bottom: 1px solid var(--border-default); }
.arr-notice__text { display: grid; }
.arr-notice__actions { display: flex; gap: 8px; }
.arr-notice__actions .pc-btn { min-height: 44px; gap: 6px; padding: 0 14px; }
.arr-notice__actions ion-icon { font-size: 1.125rem; }
.arr-hold { padding: 8px 12px; border-radius: var(--radius-control); background: var(--surface-muted); }
</style>
