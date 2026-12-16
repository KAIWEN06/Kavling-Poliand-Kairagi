<template>
  <AppNotice v-if="loadError" tone="warning" :message="loadError" action-label="Muat ulang" @action="load" />
  <section v-else-if="sales.length" class="add-legacy">
    <h2>Lengkapi penjualan lama</h2>
    <p>Tambah tanda jadi, uang muka, cicilan, denda, atau komisi pada penjualan yang sudah tersimpan.</p>

    <div class="mk-field">
      <span>Penjualan</span>
      <SearchSelect
        :model-value="txId"
        :options="sales.map((sale) => ({ value: sale.transaction_id, label: sale.label }))"
        title="Pilih penjualan" search-placeholder="Cari kaveling atau pembeli"
        @update:model-value="pick($event as number | null)"
      />
    </div>

    <template v-if="sale">
      <p>Sudah tercatat: {{ recorded }}.</p>

      <fieldset v-for="(row, index) in payments" :key="`p${index}`">
        <legend>Pembayaran {{ index + 1 }}</legend>
        <div class="grid">
          <label class="mk-field"><span>Jenis</span>
            <AppSelect v-model="row.category" class="mk-input">
              <option v-for="item in categoryOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
            </AppSelect>
          </label>
          <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="row.date" :max="today" /></label>
          <label class="mk-field"><span>Nominal</span><MoneyField v-model="row.amount" /></label>
          <label class="mk-field"><span>Metode</span>
            <AppSelect v-model="row.method" class="mk-input"><option>Transfer Bank</option><option>Tunai</option></AppSelect>
          </label>
        </div>
        <div class="mk-field">
          <span>Bukti (foto atau PDF, maks. 5 MB)</span>
          <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti pembayaran" @change="pickFile($event, row)" />
          <small v-if="row.file">{{ row.file.name }}</small>
        </div>
        <label v-if="!row.file" class="mk-field"><span>Alasan tidak ada bukti</span><input v-model="row.no_proof_reason" class="mk-input" /></label>
        <button type="button" class="mk-link danger" @click="payments.splice(index, 1)">Hapus pembayaran</button>
      </fieldset>
      <button type="button" class="mk-btn mk-btn--ghost" @click="addPayment">Tambah pembayaran</button>

      <template v-if="sale.payment_type === 'Installment'">
        <fieldset v-for="(row, index) in penalties" :key="`d${index}`">
          <legend>Denda {{ index + 1 }}</legend>
          <div class="grid">
            <label class="mk-field"><span>Cicilan ke</span><input v-model.number="row.installment_number" class="mk-input" type="number" inputmode="numeric" min="1" /></label>
            <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="row.paid_date" :max="today" /></label>
            <label class="mk-field"><span>Nominal</span><MoneyField v-model="row.amount" /></label>
          </div>
          <button type="button" class="mk-link danger" @click="penalties.splice(index, 1)">Hapus denda</button>
        </fieldset>
        <button type="button" class="mk-btn mk-btn--ghost" @click="penalties.push({ installment_number: null, paid_date: '', amount: null })">Tambah denda</button>
      </template>

      <fieldset v-for="(row, index) in commissions" :key="`c${index}`">
        <legend>Komisi {{ index + 1 }}</legend>
        <div class="grid">
          <label class="mk-field"><span>Jenis</span>
            <AppSelect v-model="row.type" class="mk-input">
              <option v-if="!sale.commissions.includes('Booking Fee')" value="Booking Fee">Tanda jadi</option>
              <option v-if="!sale.commissions.includes('Sales')" value="Sales">Penjualan</option>
            </AppSelect>
          </label>
          <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="row.paid_date" :max="today" /></label>
          <label class="mk-field"><span>Nominal</span><MoneyField v-model="row.amount" /></label>
          <label class="mk-field"><span>Catatan</span><input v-model="row.note" class="mk-input" /></label>
        </div>
        <div class="mk-field">
          <span>Bukti transfer <em>(opsional)</em></span>
          <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti transfer komisi" @change="pickFile($event, row)" />
          <small v-if="row.file">{{ row.file.name }}</small>
        </div>
        <button type="button" class="mk-link danger" @click="commissions.splice(index, 1)">Hapus komisi</button>
      </fieldset>
      <button v-if="commissionTypesLeft.length > commissions.length" type="button" class="mk-btn mk-btn--ghost" @click="addCommission">Tambah komisi</button>

      <AppNotice v-if="error" tone="error" :message="error" />
      <AppButton :disabled="saving || (!payments.length && !commissions.length && !penalties.length)" @click="submit">{{ saving ? 'Menyimpan…' : 'Simpan tambahan' }}</AppButton>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import DateField from '@/components/ui/DateField.vue'
import FileInput from '@/components/ui/FileInput.vue'
import MoneyField from '@/components/ui/MoneyField.vue'
import SearchSelect from '@/components/ui/SearchSelect.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { addLegacyEntries, listLegacySales, type LegacyEntryCommission, type LegacyEntryPayment, type LegacyEntryPenalty, type LegacySaleSummary } from '@/services/Admin/legacySaleService'

const accept = 'image/jpeg,image/png,image/webp,application/pdf'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date())
const labels: Record<string, string> = {
  'Booking': 'Tanda jadi', 'Down Payment': 'Uang muka', 'Installment': 'Cicilan', 'Cash Purchase': 'Pembelian tunai',
  'Booking Fee': 'komisi tanda jadi', 'Sales': 'komisi penjualan',
}

const { confirm } = useConfirm()
const toast = useToast()
const sales = ref<LegacySaleSummary[]>([])
const loadError = ref('')
const txId = ref<number | null>(null)
const payments = ref<LegacyEntryPayment[]>([])
const commissions = ref<LegacyEntryCommission[]>([])
const penalties = ref<LegacyEntryPenalty[]>([])
const saving = ref(false)
const error = ref('')

const sale = computed(() => sales.value.find((item) => item.transaction_id === txId.value) ?? null)
const recorded = computed(() => {
  if (!sale.value) return ''
  const items = [...new Set([...sale.value.categories, ...sale.value.commissions])].map((key) => labels[key] ?? key)
  return items.length ? items.join(', ') : 'belum ada'
})
const categoryOptions = computed(() => {
  const installment = sale.value?.payment_type === 'Installment'
  return [
    { value: 'Booking', label: 'Tanda jadi' },
    ...(installment
      ? [{ value: 'Down Payment', label: 'Uang muka' }, { value: 'Installment', label: 'Cicilan' }]
      : [{ value: 'Cash Purchase', label: 'Pembelian tunai' }]),
  ].filter((item) => !(['Booking', 'Down Payment'].includes(item.value) && sale.value?.categories.includes(item.value)))
})
const commissionTypesLeft = computed(() =>
  ['Booking Fee', 'Sales'].filter((type) => !sale.value?.commissions.includes(type)))

async function load() {
  loadError.value = ''
  try {
    sales.value = await listLegacySales()
  } catch (cause) {
    loadError.value = `Daftar penjualan lama belum dapat dimuat. ${cause instanceof Error ? cause.message : ''}`
  }
}
onMounted(load)

function pick(id: number | null) {
  txId.value = id
  payments.value = []
  commissions.value = []
  penalties.value = []
  error.value = ''
}
function addPayment() {
  payments.value.push({ date: '', category: categoryOptions.value[0]?.value ?? 'Installment', amount: null, method: 'Transfer Bank', no_proof_reason: '', file: null })
}
function addCommission() {
  const used = commissions.value.map((row) => row.type)
  commissions.value.push({ type: commissionTypesLeft.value.find((type) => !used.includes(type)) ?? 'Booking Fee', paid_date: '', amount: null, note: '', file: null })
}
function pickFile(event: Event, row: { file: File | null }) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  error.value = ''
  if (file && (!accept.split(',').includes(file.type) || file.size > 5 * 1024 * 1024)) {
    error.value = 'Bukti harus JPG, PNG, WEBP, atau PDF dan maksimal 5 MB.'
    input.value = ''
    return
  }
  row.file = file
}
function validate(): string {
  for (const row of payments.value) {
    if (!row.date) return 'Isi tanggal bayar setiap pembayaran.'
    if (!row.amount || row.amount <= 0) return 'Isi nominal setiap pembayaran.'
    if (!row.file && !row.no_proof_reason.trim()) return 'Pembayaran tanpa bukti harus diberi alasan.'
  }
  for (const row of commissions.value) {
    if (!row.paid_date) return 'Isi tanggal bayar setiap komisi.'
    if (!row.amount || row.amount <= 0) return 'Isi nominal setiap komisi.'
  }
  for (const row of penalties.value) {
    if (!row.installment_number || row.installment_number < 1) return 'Isi nomor cicilan pada setiap denda.'
    if (!row.paid_date) return 'Isi tanggal bayar setiap denda.'
    if (!row.amount || row.amount <= 0 || row.amount > 1800000) return 'Nominal denda harus antara 1 dan 1.800.000.'
  }
  return ''
}

async function submit() {
  error.value = validate()
  if (error.value || !sale.value) return
  const ok = await confirm({
    title: 'Simpan tambahan data lama?',
    message: 'Pembayaran langsung terverifikasi dan komisi tercatat sudah dibayar. Ini tidak bisa dibatalkan dari aplikasi.',
    confirmText: 'Simpan',
  })
  if (!ok) return
  saving.value = true
  try {
    await addLegacyEntries(sale.value.transaction_id, payments.value, commissions.value, penalties.value)
    toast.success('Data lama sudah dilengkapi.')
    pick(txId.value)
    await load()
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Data gagal disimpan.'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.add-legacy { display: grid; gap: 12px; min-width: 0; margin-top: var(--space-4); padding: var(--space-4); border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-primary); box-shadow: var(--shadow-sm); }
h2::after { content: ''; display: block; width: 28px; height: 3px; margin-top: 6px; border-radius: 999px; background: var(--poliland-gold); }
h2 { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; color: var(--text-primary); }
p { margin: 0; color: var(--text-secondary); font-size: 0.8125rem; }
fieldset { display: grid; gap: 12px; margin: 0; padding: 8px 12px 12px; min-width: 0; border: 1px solid var(--border-default); border-radius: 12px; }
legend { padding: 0 4px; font-size: 0.8125rem; font-weight: 700; }
.grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
</style>
