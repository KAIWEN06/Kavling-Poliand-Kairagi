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

      <details v-for="(row, index) in payments" :key="`p${index}`" class="payment" :data-reveal="`pay-${index}`" :open="openPay === index" @toggle="togglePay(index, ($event.target as HTMLDetailsElement).open)">
        <summary>
          <span><strong>{{ payTitle(index) }}</strong>
            <small>{{ row.date ? tanggal(row.date) : 'Tanggal belum diisi' }}</small></span>
          <b>{{ rupiah(Number(row.amount) || 0) }}</b>
        </summary>
        <div class="payment-body">
          <div class="grid">
            <label class="mk-field"><span>Jenis</span>
              <AppSelect v-model="row.category" class="mk-input">
                <option v-for="item in categoryOptions" :key="item.value" :value="item.value">{{ item.label }}</option>
              </AppSelect>
            </label>
            <label class="mk-field"><span>Tanggal bayar <i class="star" role="img" aria-label="wajib">*</i></span><DateField v-model="row.date" :max="today" /></label>
            <label class="mk-field"><span>Nominal <i class="star" role="img" aria-label="wajib">*</i></span><MoneyField v-model="row.amount" /></label>
            <label class="mk-field"><span>Metode</span>
              <AppSelect v-model="row.method" class="mk-input"><option>Transfer Bank</option><option>Tunai</option></AppSelect>
            </label>
          </div>
          <div class="mk-field">
            <span>Bukti bayar</span>
            <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti pembayaran" @change="pickFile($event, row)" />
            <small v-if="row.file">{{ row.file.name }}</small>
            <small v-else>Foto atau PDF, maksimal 5 MB.</small>
          </div>
          <label v-if="!row.file" class="mk-field"><span>Alasan tidak ada bukti <i class="star" role="img" aria-label="wajib">*</i></span><input v-model="row.no_proof_reason" class="mk-input" placeholder="Contoh: kuitansi hilang" /></label>
          <button type="button" class="mk-link danger" @click="removePayment(index)">Hapus pembayaran</button>
        </div>
      </details>
      <button type="button" class="mk-btn mk-btn--ghost" @click="addPayment">Tambah pembayaran</button>

      <template v-if="sale.payment_type === 'Installment'">
        <fieldset v-for="(row, index) in penalties" :key="`d${index}`" class="row-box" data-reveal="penalty">
          <legend>Denda {{ index + 1 }}</legend>
          <div class="grid">
            <label class="mk-field"><span>Cicilan ke <i class="star" role="img" aria-label="wajib">*</i></span><input v-model.number="row.installment_number" class="mk-input" type="number" inputmode="numeric" min="1" /></label>
            <label class="mk-field"><span>Tanggal bayar <i class="star" role="img" aria-label="wajib">*</i></span><DateField v-model="row.paid_date" :max="today" /></label>
            <label class="mk-field"><span>Nominal <i class="star" role="img" aria-label="wajib">*</i></span><MoneyField v-model="row.amount" /></label>
          </div>
          <button type="button" class="mk-link danger" @click="penalties.splice(index, 1)">Hapus denda</button>
        </fieldset>
        <button type="button" class="mk-btn mk-btn--ghost" @click="addPenalty">Tambah denda</button>
      </template>

      <fieldset v-for="(row, index) in commissions" :key="`c${index}`" class="row-box" data-reveal="commission">
        <legend>Komisi {{ index + 1 }}</legend>
        <div class="grid">
          <label class="mk-field"><span>Jenis</span>
            <AppSelect v-model="row.type" class="mk-input">
              <option v-if="!sale.commissions.includes('Booking Fee')" value="Booking Fee">Tanda jadi</option>
              <option v-if="!sale.commissions.includes('Sales')" value="Sales">Penjualan</option>
            </AppSelect>
          </label>
          <label class="mk-field"><span>Tanggal bayar <i class="star" role="img" aria-label="wajib">*</i></span><DateField v-model="row.paid_date" :max="today" /></label>
          <label class="mk-field"><span>Nominal <i class="star" role="img" aria-label="wajib">*</i></span><MoneyField v-model="row.amount" /></label>
          <label class="mk-field"><span>Catatan</span><input v-model="row.note" class="mk-input" /></label>
        </div>
        <div class="mk-field">
          <span>Bukti transfer</span>
          <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti transfer komisi" @change="pickFile($event, row)" />
          <small v-if="row.file">{{ row.file.name }}</small>
          <small v-else>Opsional. Foto atau PDF, maksimal 5 MB.</small>
        </div>
        <button type="button" class="mk-link danger" @click="commissions.splice(index, 1)">Hapus komisi</button>
      </fieldset>
      <button v-if="commissionTypesLeft.length > commissions.length" type="button" class="mk-btn mk-btn--ghost" @click="addCommission">Tambah komisi</button>

      <fieldset>
        <legend>Dokumen pembeli</legend>
        <p>Unggah KTP, KK, atau NPWP yang belum tersimpan. Berkas baru ditambahkan, tidak menimpa yang lama.</p>
        <LegacyDocFields v-model="docs" />
      </fieldset>

      <AppNotice v-if="error" tone="error" :message="error" />
      <AppButton :disabled="saving || (!payments.length && !commissions.length && !penalties.length && !hasDocs)" @click="submit">{{ saving ? 'Menyimpan…' : 'Simpan tambahan' }}</AppButton>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AppSelect from '@/components/ui/AppSelect.vue'
import DateField from '@/components/ui/DateField.vue'
import FileInput from '@/components/ui/FileInput.vue'
import MoneyField from '@/components/ui/MoneyField.vue'
import SearchSelect from '@/components/ui/SearchSelect.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import LegacyDocFields from '@/components/Admin/LegacyDocFields.vue'
import { addLegacyEntries, attachLegacyDocuments, emptyLegacyDocs, listLegacySales, type LegacyEntryCommission, type LegacyEntryPayment, type LegacyEntryPenalty, type LegacySaleSummary } from '@/services/Admin/legacySaleService'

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
const docs = ref(emptyLegacyDocs())
const hasDocs = computed(() => Object.values(docs.value).some(Boolean))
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
  openPay.value = -1
  payments.value = []
  commissions.value = []
  penalties.value = []
  docs.value = emptyLegacyDocs()
  error.value = ''
}
const rupiah = (value: number) => `Rp${value.toLocaleString('id-ID')}`
const tanggal = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })

/** Satu baris terbuka sekali waktu, supaya daftar tidak memanjang ke bawah. */
const openPay = ref(-1)
function togglePay(index: number, open: boolean) {
  if (open) openPay.value = index
  else if (openPay.value === index) openPay.value = -1
}
/** Nama baris menurut jenisnya. "Baru" membedakannya dari cicilan yang sudah tercatat. */
function payTitle(index: number): string {
  const category = payments.value[index].category
  const same = payments.value.filter((row) => row.category === category)
  const nth = payments.value.slice(0, index + 1).filter((row) => row.category === category).length
  const base = category === 'Installment' ? 'Cicilan baru' : (labels[category] ?? category)
  return same.length > 1 ? `${base} ${nth}` : base
}
function removePayment(index: number) {
  payments.value.splice(index, 1)
  if (openPay.value === index) openPay.value = -1
  else if (openPay.value > index) openPay.value -= 1
}
/** Gulirkan isian yang baru ditambah ke layar, supaya pengguna tidak perlu mencarinya. */
async function reveal(name: string, last = false) {
  await nextTick()
  const found = document.querySelectorAll<HTMLElement>(`[data-reveal="${name}"]`)
  const target = last ? found[found.length - 1] : found[0]
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
}
function addPayment() {
  payments.value.push({ date: '', category: categoryOptions.value[0]?.value ?? 'Installment', amount: null, method: 'Transfer Bank', no_proof_reason: '', file: null })
  openPay.value = payments.value.length - 1
  void reveal(`pay-${openPay.value}`)
}
function addPenalty() {
  penalties.value.push({ installment_number: null, paid_date: '', amount: null })
  void reveal('penalty', true)
}
function addCommission() {
  const used = commissions.value.map((row) => row.type)
  commissions.value.push({ type: commissionTypesLeft.value.find((type) => !used.includes(type)) ?? 'Booking Fee', paid_date: '', amount: null, note: '', file: null })
  void reveal('commission', true)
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
    const id = sale.value.transaction_id
    if (payments.value.length || commissions.value.length || penalties.value.length) {
      await addLegacyEntries(id, payments.value, commissions.value, penalties.value)
    }
    const failedDocs = await attachLegacyDocuments(id, docs.value)
    if (failedDocs.length) toast.error(`${failedDocs.join(', ')} gagal diunggah. Pilih ulang berkasnya lalu simpan lagi.`)
    else toast.success('Data lama sudah dilengkapi.')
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
fieldset, .payment { scroll-margin-top: 12px; }
fieldset { display: grid; gap: 12px; margin: 0; padding: 8px 12px 12px; min-width: 0; border: 1px solid var(--border-default); border-radius: 12px; }
legend { padding: 0 4px; font-size: 0.8125rem; font-weight: 700; }
.grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.mk-field > span .star { color: color-mix(in srgb, var(--status-danger) 80%, black); font-style: normal; font-weight: 700; margin-left: 2px; }
.payment { min-width: 0; border: 1px solid var(--border-default); border-radius: 12px; }
summary { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 12px; cursor: pointer; list-style: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
summary::-webkit-details-marker { display: none; }
summary::after { content: ''; flex: none; width: 7px; height: 7px; border-right: 2px solid var(--poliland-green); border-bottom: 2px solid var(--poliland-green); transform: rotate(45deg); }
.payment[open] summary::after { transform: rotate(225deg); }
summary span { display: grid; flex: 1; gap: 2px; min-width: 0; font-size: 0.8125rem; color: var(--text-primary); }
summary small { color: var(--text-secondary); font-size: 0.75rem; }
summary b { font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
summary:active { transform: scale(0.98); }
.payment-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 12px; border-top: 1px solid var(--border-default); }
button.mk-link.danger { justify-self: stretch; min-height: 44px; border: 1px solid color-mix(in srgb, var(--danger-text) 30%, white); border-radius: 12px; background: none; color: var(--danger-text); font: inherit; font-size: 0.8125rem; font-weight: 600; }
button.mk-link.danger:active { background: var(--danger-bg); }
</style>
