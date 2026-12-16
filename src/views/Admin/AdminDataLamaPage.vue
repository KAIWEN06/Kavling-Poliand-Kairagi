<template>
  <ion-page class="pl-admin pl-sheet legacy-page">
    <AppHeader variant="admin" />

    <ion-content :fullscreen="true">
      <AdminPageFill>
      <main class="shell pl-surface">
        <PageBackButton fallback="/admin/lainnya" label="Lainnya" />
        <h1>Data lama</h1>
        <p class="lead">Untuk penjualan yang terjadi sebelum aplikasi dipakai. Satu kaveling satu kali isi, dengan tanggal aslinya.</p>
        <ol class="steps" aria-label="Urutan pengisian">
          <li>Pembeli</li><li>Harga</li><li>Tanggal</li><li>Pembayaran</li><li>Dokumen</li>
        </ol>
        <p class="hint">Isian bertanda <b>wajib</b> harus diisi, sisanya boleh dilewati. Isian tersimpan otomatis di perangkat ini.</p>

        <AppNotice v-if="loadError" tone="error" :message="loadError" action-label="Muat ulang" @action="load" />
        <p v-else-if="loading" class="lead" role="status">Memuat kaveling dan pembeli…</p>

        <form v-else novalidate @submit.prevent="submit">
          <section class="card">
            <h2><b class="num">1</b>Pembeli</h2>
            <p class="hint">Pilih kaveling dan pembeli yang sudah terdaftar. Pembeli belum ada? Tambahkan lewat tautan di bawah kolom nama.</p>
            <div class="mk-field">
              <span>Kaveling <i class="star" role="img" aria-label="wajib">*</i></span>
              <SearchSelect v-model="lotId" :options="lotOptions" title="Pilih kaveling" search-placeholder="Cari blok atau nomor kaveling" />
            </div>
            <div class="mk-field">
              <span>Nama pembeli <i class="star" role="img" aria-label="wajib">*</i></span>
              <SearchSelect v-model="customerId" :options="customerOptions" title="Pilih pembeli" search-placeholder="Cari nama atau nomor telepon" />
              <button type="button" class="mk-link" :aria-expanded="newClientOpen" @click="newClientOpen = !newClientOpen">
                {{ newClientOpen ? 'Batal tambah pembeli' : 'Tambah pembeli baru' }}
              </button>
            </div>
            <!-- Enter di formulir pembeli tidak boleh mengirim formulir penjualan di luarnya. -->
            <div v-if="newClientOpen" class="new-client" @keydown.enter="onNewClientEnter">
              <ClientForm v-model="newClient" assignee="none" interest="hidden" :error="newClientError" />
              <AppButton :disabled="creatingClient" @click="createClient">{{ creatingClient ? 'Menyimpan…' : 'Simpan & pilih' }}</AppButton>
            </div>
            <div class="mk-field">
              <span>Pemasar <em>(opsional)</em></span>
              <SearchSelect v-model="marketingId" :options="marketerOptions" title="Pilih pemasar" search-placeholder="Cari nama pemasar" />
            </div>
            <label class="mk-field" v-if="!draft.marketing_id"><span>Nama pemasar</span><input class="mk-input" v-model="draft.marketing_name" autocomplete="off" /><small>Isi bila pemasar tidak punya akun.</small></label>
          </section>

          <section class="card">
            <h2><b class="num">2</b>Harga</h2>
            <p class="hint">Isi sesuai kesepakatan dengan pembeli, bukan harga daftar saat ini.</p>
            <div v-choice-group class="choice" role="radiogroup" aria-label="Cara bayar">
              <button type="button" role="radio" :aria-checked="isInstallment" @click="draft.payment_method = 'Installment'">Cicilan</button>
              <button type="button" role="radio" :aria-checked="!isInstallment" @click="draft.payment_method = 'Cash'">Tunai</button>
            </div>
            <label class="mk-field"><span>Harga kesepakatan <i class="star" role="img" aria-label="wajib">*</i></span><MoneyField v-model="draft.price" /></label>
            <div v-if="isInstallment" class="grid">
              <label class="mk-field"><span>Uang muka</span><MoneyField v-model="draft.down_payment" /><small>Isi 0 bila tidak ada.</small></label>
              <label class="mk-field"><span>Lama cicilan <i class="star" role="img" aria-label="wajib">*</i></span>
                <AppSelect class="mk-input" v-model="draft.plan_id" @change="applyPlan">
                  <option :value="null" disabled>Pilih lama cicilan</option>
                  <option v-for="plan in options.plans" :key="plan.id" :value="plan.id">{{ planLabel(plan) }}</option>
                </AppSelect>
              </label>
              <label class="mk-field"><span>Angsuran per bulan <i class="star" role="img" aria-label="wajib">*</i></span><MoneyField v-model="draft.monthly_payment" /></label>
            </div>
            <template v-if="isInstallment">
              <dl v-if="draft.months && draft.monthly_payment" class="summary" aria-live="polite">
                <div><dt>{{ draft.months }} bulan × {{ rupiah(draft.monthly_payment) }}</dt><dd>{{ rupiah(draft.months * draft.monthly_payment) }}</dd></div>
                <div><dt>Uang muka</dt><dd>{{ rupiah(Number(draft.down_payment) || 0) }}</dd></div>
                <div><dt>Total tagihan</dt><dd>{{ rupiah(summary.total) }}</dd></div>
              </dl>
            </template>
          </section>

          <section class="card">
            <h2><b class="num">3</b>Tanggal</h2>
            <p class="hint">Pakai tanggal kejadian aslinya. Tanggal setelah hari ini ditolak.</p>
            <div class="grid">
              <label class="mk-field"><span>Tanda jadi <i class="star" role="img" aria-label="wajib">*</i></span><DateField v-model="draft.booking_date" :max="today" /></label>
              <label class="mk-field" v-if="isInstallment"><span>Jatuh tempo pertama <i class="star" role="img" aria-label="wajib">*</i></span><DateField v-model="draft.first_due_date" clearable /></label>
              <label class="mk-field" v-if="isInstallment"><span>PPJB <em>(opsional)</em></span><DateField v-model="draft.ppjb_date" :max="today" clearable /></label>
              <label class="mk-field"><span>AJB <em>(opsional)</em></span><DateField v-model="draft.ajb_date" :max="today" clearable /></label>
              <label class="mk-field"><span>Lunas <em>(opsional)</em></span><DateField v-model="draft.sold_date" :max="today" clearable /></label>
            </div>
            <p class="hint">Kosongkan PPJB, AJB, atau lunas bila belum terjadi. Tanggal lunas hanya untuk yang sudah dibayar penuh.</p>
          </section>

          <section class="card">
            <h2><b class="num">4</b>Pembayaran</h2>
            <p class="hint">Catat uang yang sudah masuk: tanda jadi{{ isInstallment ? ', uang muka, lalu cicilan' : ' dan pelunasan' }}. Setiap pembayaran perlu bukti, atau alasan bila buktinya hilang.</p>
            <div v-if="isInstallment" class="row-box">
              <p class="hint">Membuat baris cicilan sebesar angsuran, mulai dari cicilan yang belum tercatat. Tanggalnya mengikuti jatuh tempo; yang belum jatuh tempo diberi tanggal hari ini.</p>
              <div class="grid">
                <label class="mk-field"><span>Sudah dibayar berapa kali <em>(bukan nominal)</em></span><input class="mk-input" v-model.number="routineCount" type="number" inputmode="numeric" min="1" placeholder="Contoh: 6" /></label>
                <label class="mk-field"><span>Alasan tanpa bukti <em>(opsional)</em></span><input class="mk-input" v-model="routineReason" /></label>
              </div>
              <AppButton variant="secondary" :disabled="!draft.monthly_payment || !draft.first_due_date || !routineCount" @click="addRoutine">Isi cicilan otomatis</AppButton>
              <p v-if="!draft.monthly_payment || !draft.first_due_date" class="hint">Isi angsuran dan jatuh tempo pertama di atas dulu.</p>
            </div>
            <details v-for="(row, index) in paymentRows" :key="row.key" class="payment" :data-reveal="`pay-${row.key}`" :open="row.open" @toggle="togglePayment(index, ($event.target as HTMLDetailsElement).open)">
              <summary>
                <span><strong>{{ paymentTitle(draft.payments, index) }}</strong>
                  <small>{{ draft.payments[index].date ? tanggal(draft.payments[index].date) : 'Tanggal belum diisi' }}</small></span>
                <b>{{ rupiah(Number(draft.payments[index].amount) || 0) }}</b>
              </summary>
              <div class="payment-body">
                <div class="grid">
                  <label class="mk-field"><span>Jenis</span>
                    <AppSelect class="mk-input" v-model="draft.payments[index].category" @change="sortPayments">
                      <option v-for="item in categories" :key="item.value" :value="item.value">{{ item.label }}</option>
                    </AppSelect>
                  </label>
                  <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="draft.payments[index].date" :max="today" /></label>
                  <label class="mk-field"><span>Nominal</span><MoneyField v-model="draft.payments[index].amount" /></label>
                  <label class="mk-field"><span>Metode</span>
                    <AppSelect class="mk-input" v-model="draft.payments[index].method"><option>Transfer Bank</option><option>Tunai</option></AppSelect>
                  </label>
                </div>
                <div class="mk-field">
                  <span>Bukti bayar</span>
                  <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti pembayaran" @change="pickProof($event, row)" />
                  <small v-if="!row.file">Foto atau PDF, maksimal 5 MB.</small>
                  <small v-if="row.file">{{ row.file.name }}</small>
                </div>
                <label class="mk-field" v-if="!row.file"><span>Alasan tidak ada bukti <i class="star" role="img" aria-label="wajib">*</i></span><input class="mk-input" v-model="draft.payments[index].no_proof_reason" placeholder="Contoh: kuitansi hilang" /></label>
                <button type="button" class="mk-link danger" @click="removePayment(index)">Hapus pembayaran</button>
              </div>
            </details>
            <p v-if="!paymentRows.length" class="empty">Belum ada pembayaran. Mulai dari tanda jadi.</p>
            <button type="button" class="mk-btn mk-btn--ghost" @click="addPayment">Tambah pembayaran</button>
          </section>

          <section v-if="isInstallment" class="card">
            <h2>Denda dibayar <em class="opt">opsional</em></h2>
            <p class="hint">Hanya denda keterlambatan yang sudah dibayar pembeli.</p>
            <fieldset v-for="(penalty, index) in draft.penalties" :key="index" class="row-box" data-reveal="penalty">
              <legend>Denda {{ index + 1 }}</legend>
              <div class="grid">
                <label class="mk-field"><span>Cicilan ke</span><input class="mk-input" v-model.number="penalty.installment_number" type="number" inputmode="numeric" min="1" /></label>
                <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="penalty.paid_date" :max="today" /></label>
                <label class="mk-field"><span>Nominal</span><MoneyField v-model="penalty.amount" /></label>
              </div>
              <button type="button" class="mk-link danger" @click="draft.penalties.splice(index, 1)">Hapus denda</button>
            </fieldset>
            <button type="button" class="mk-btn mk-btn--ghost" @click="addPenalty">Tambah denda</button>
          </section>

          <section class="card">
            <h2>Komisi pemasar <em class="opt">opsional</em></h2>
            <p class="hint">Hanya komisi yang sudah dibayar. Nama pemasar harus terisi di bagian Pembeli.</p>
            <fieldset v-for="(row, index) in commissionRows" :key="row.key" class="row-box" data-reveal="commission">
              <legend>Komisi {{ index + 1 }}</legend>
              <div class="grid">
                <label class="mk-field"><span>Jenis</span>
                  <AppSelect class="mk-input" v-model="draft.commissions[index].type">
                    <option value="Booking Fee">Tanda jadi</option>
                    <option value="Sales">Penjualan</option>
                  </AppSelect>
                </label>
                <label class="mk-field"><span>Tanggal bayar</span><DateField v-model="draft.commissions[index].paid_date" :max="today" /></label>
                <label class="mk-field"><span>Nominal</span><MoneyField v-model="draft.commissions[index].amount" /></label>
                <label class="mk-field"><span>Catatan</span><input class="mk-input" v-model="draft.commissions[index].note" /></label>
              </div>
              <div class="mk-field">
                <span>Bukti transfer <em>(opsional)</em></span>
                <FileInput :accept="accept" :selected="!!row.file" aria-label="Bukti transfer komisi" @change="pickProof($event, row)" />
                <small v-if="row.file">{{ row.file.name }}</small>
              </div>
              <button type="button" class="mk-link danger" @click="removeCommission(index)">Hapus komisi</button>
            </fieldset>
            <button v-if="draft.commissions.length < 2" type="button" class="mk-btn mk-btn--ghost" @click="addCommission">Tambah komisi</button>
          </section>

          <section class="card">
            <h2><b class="num">5</b>Dokumen pembeli <em class="opt">opsional</em></h2>
            <p class="hint">Simpan salinan berkas pembeli bila ada. Bisa juga menyusul lewat “Lengkapi penjualan lama” di bawah halaman ini.</p>
            <LegacyDocFields v-model="docs" />
          </section>

          <section class="card">
            <h2>Periksa dan simpan</h2>
            <dl class="summary">
              <div><dt>Total tagihan</dt><dd>{{ rupiah(summary.total) }}</dd></div>
              <div><dt>Sudah dibayar</dt><dd>{{ rupiah(summary.paid) }}</dd></div>
              <div><dt>Sisa</dt><dd>{{ rupiah(summary.remaining) }}</dd></div>
              <template v-if="isInstallment">
                <div><dt>Cicilan lunas</dt><dd>{{ summary.paidInstallments }} dari {{ draft.months || 0 }}</dd></div>
                <div v-if="summary.nextDue"><dt>Jatuh tempo berikutnya</dt><dd>{{ tanggal(summary.nextDue) }}</dd></div>
              </template>
            </dl>
            <label class="mk-field"><span>Catatan penjualan <em>(opsional)</em></span><input class="mk-input" v-model="draft.note" /></label>

            <div v-if="errors.length" ref="errorBox" class="errors" role="alert" tabindex="-1">
              <strong>Perbaiki {{ errors.length }} isian ini dulu:</strong>
              <ul><li v-for="error in errors" :key="error">{{ error }}</li></ul>
            </div>
            <AppNotice v-if="saveError" tone="error" :message="saveError" />
            <AppButton type="submit" :disabled="saving">{{ saving ? 'Menyimpan…' : 'Simpan penjualan' }}</AppButton>
            <p class="hint">Berkas bukti dan dokumen perlu dipilih ulang bila halaman dimuat ulang.</p>
            <button type="button" class="mk-link danger" @click="clearDraft">Kosongkan formulir</button>
          </section>
        </form>
        <LegacyAddEntries v-if="!loading && !loadError" :key="`add${linkVersion}`" />
        <LegacyMarketingLink v-if="!loading && !loadError" :key="linkVersion" :marketers="options.marketers" />
        <div class="tab-space" aria-hidden="true" />
      </main>
      </AdminPageFill>
    </ion-content>

    <MobileTabBar variant="admin" />
  </ion-page>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { IonContent, IonPage } from '@ionic/vue'
import AppHeader from '@/components/common/AppHeader.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import ClientForm from '@/components/client-form/ClientForm.vue'
import LegacyMarketingLink from '@/components/Admin/LegacyMarketingLink.vue'
import LegacyDocFields from '@/components/Admin/LegacyDocFields.vue'
import LegacyAddEntries from '@/components/Admin/LegacyAddEntries.vue'
import DateField from '@/components/ui/DateField.vue'
import FileInput from '@/components/ui/FileInput.vue'
import MoneyField from '@/components/ui/MoneyField.vue'
import PageBackButton from '@/components/ui/PageBackButton.vue'
import SearchSelect from '@/components/ui/SearchSelect.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { createCustomerForAdminSPK } from '@/services/Admin/spkAdminService'
import { emptyLegacyDocs, loadLegacyOptions, saveLegacySale, type LegacyDocFiles } from '@/services/Admin/legacySaleService'
import { clientDraftColumns, emptyClientDraft, validateClientDraft } from '@/utils/clientDraft'
import { emptyDraft, paymentTitle, routineInstallments, summarize, validateDraft, type LegacyCategory, type LegacySaleDraft } from '@/utils/legacySale'

const DRAFT_KEY = 'poliland:data-lama'
const accept = 'image/jpeg,image/png,image/webp,application/pdf'
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' }).format(new Date())

const { confirm } = useConfirm()
const toast = useToast()

function readDraft(): LegacySaleDraft {
  try {
    return { ...emptyDraft(), ...JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') }
  } catch {
    return emptyDraft()
  }
}

const draft = reactive<LegacySaleDraft>(readDraft())

// Berkas tidak bisa disimpan di draf, jadi dipegang terpisah dan sejajar dengan barisnya.
interface FileRow { key: number; file: File | null; open: boolean }
let nextKey = 0
const newRow = (open = false): FileRow => ({ key: nextKey++, file: null, open })
const paymentRows = ref<FileRow[]>(draft.payments.map(() => newRow()))
const commissionRows = ref<FileRow[]>(draft.commissions.map(() => newRow()))

watch(draft, () => localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)), { deep: true })

const docs = ref<LegacyDocFiles>(emptyLegacyDocs())

const options = ref<Awaited<ReturnType<typeof loadLegacyOptions>>>({ lots: [], customers: [], marketers: [], plans: [] })
const loading = ref(true)
const loadError = ref('')
async function load() {
  loading.value = true
  loadError.value = ''
  try {
    options.value = await loadLegacyOptions()
  } catch (error) {
    loadError.value = error instanceof Error ? error.message : 'Data belum dapat dimuat.'
  } finally {
    loading.value = false
  }
}
onMounted(load)

const isInstallment = computed(() => draft.payment_method === 'Installment')
const summary = computed(() => summarize(draft))
const categories = computed<Array<{ value: LegacyCategory; label: string }>>(() => [
  { value: 'Booking', label: 'Tanda jadi' },
  ...(isInstallment.value
    ? [{ value: 'Down Payment' as const, label: 'Uang muka' }, { value: 'Installment' as const, label: 'Cicilan' }]
    : [{ value: 'Cash Purchase' as const, label: 'Pembelian tunai' }]),
])

const categoryLabel = (value: LegacyCategory) => categories.value.find((item) => item.value === value)?.label ?? value

const lotOptions = computed(() => options.value.lots.map((lot) => ({
  value: lot.id, label: `${lot.block_name || '-'} · ${lot.lot_number}`, hint: lot.block_code ?? undefined,
})))
const customerOptions = computed(() => options.value.customers.map((customer) => ({
  value: customer.id, label: customer.full_name, hint: customer.phone ?? undefined,
})))
const marketerOptions = computed(() => [
  { value: '', label: 'Tanpa akun pemasar' },
  ...options.value.marketers.map((person) => ({ value: person.id, label: person.full_name || 'Tanpa nama' })),
])
const lotId = computed({ get: () => draft.lot_id, set: (value) => { draft.lot_id = value as number | null } })
const customerId = computed({ get: () => draft.customer_id, set: (value) => { draft.customer_id = value as number | null } })
const marketingId = computed({ get: () => draft.marketing_id, set: (value) => { draft.marketing_id = String(value ?? '') } })

// Ganti cara bayar: jenis pembayaran yang tidak berlaku ikut disesuaikan.
watch(isInstallment, (installment) => {
  draft.payments.forEach((payment) => {
    if (!categories.value.some((item) => item.value === payment.category)) {
      payment.category = installment ? 'Installment' : 'Cash Purchase'
    }
  })
  sortPayments()
  if (!installment) draft.penalties = []
})

const selectedPlan = computed(() => options.value.plans.find((item) => item.id === draft.plan_id))
const planLabel = (plan: { plan_name: string; months: number }) =>
  plan.plan_name.includes(String(plan.months)) ? plan.plan_name : `${plan.months} bulan (${plan.plan_name})`
function applyPlan() {
  if (selectedPlan.value) draft.months = selectedPlan.value.months
}
// Draf lama bisa menyimpan jumlah bulan yang berbeda; lama cicilan selalu mengikuti pilihan.
watch(selectedPlan, applyPlan)

// Urutan baris: tanda jadi, uang muka, cicilan atau tunai. Berkas ikut berpindah bersama barisnya.
const CATEGORY_ORDER: LegacyCategory[] = ['Booking', 'Down Payment', 'Installment', 'Cash Purchase']
function sortPayments() {
  const rank = (value: LegacyCategory) => CATEGORY_ORDER.indexOf(value)
  const pairs = draft.payments.map((payment, index) => ({ payment, row: paymentRows.value[index] }))
  pairs.sort((a, b) => rank(a.payment.category) - rank(b.payment.category))
  draft.payments = pairs.map((pair) => pair.payment)
  paymentRows.value = pairs.map((pair) => pair.row)
}
sortPayments()

/** Jenis untuk baris baru: yang pertama belum tercatat. */
function nextCategory(): LegacyCategory {
  const has = (category: LegacyCategory) => draft.payments.some((payment) => payment.category === category)
  if (!has('Booking')) return 'Booking'
  if (!isInstallment.value) return 'Cash Purchase'
  return Number(draft.down_payment) && !has('Down Payment') ? 'Down Payment' : 'Installment'
}

function addPayment() {
  draft.payments.push({
    date: '', category: nextCategory(),
    amount: null, method: 'Transfer Bank', no_proof_reason: '',
  })
  paymentRows.value.forEach((row) => { row.open = false })
  const row = newRow(true)
  paymentRows.value.push(row)
  sortPayments()
  void reveal(`pay-${row.key}`)
}
function addPenalty() {
  draft.penalties.push({ installment_number: null, paid_date: '', amount: null })
  void reveal('penalty', true)
}
/** Gulirkan isian yang baru ditambah ke layar, supaya pengguna tidak perlu mencarinya. */
async function reveal(name: string, last = false) {
  await nextTick()
  const found = document.querySelectorAll<HTMLElement>(`[data-reveal="${name}"]`)
  const target = last ? found[found.length - 1] : found[0]
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target?.scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' })
}
/** Satu baris terbuka sekali waktu, supaya daftar tidak memanjang ke bawah. */
function togglePayment(index: number, open: boolean) {
  paymentRows.value.forEach((row, i) => { row.open = open && i === index })
}
const routineReason = ref('')
const routineCount = ref<number | null>(null)
function addRoutine() {
  const rows = routineInstallments(draft, Number(routineCount.value) || 0, today)
  draft.payments.push(...rows.map((row) => ({ ...row, no_proof_reason: routineReason.value.trim() })))
  paymentRows.value.push(...rows.map(() => newRow()))
  sortPayments()
  routineCount.value = null
}
function removePayment(index: number) {
  draft.payments.splice(index, 1)
  paymentRows.value.splice(index, 1)
}
function addCommission() {
  const used = draft.commissions[0]?.type
  draft.commissions.push({ type: used === 'Sales' ? 'Booking Fee' : 'Sales', amount: null, paid_date: '', note: '' })
  commissionRows.value.push(newRow())
  void reveal('commission', true)
}
function removeCommission(index: number) {
  draft.commissions.splice(index, 1)
  commissionRows.value.splice(index, 1)
}
function pickProof(event: Event, row: FileRow) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  if (file && (!accept.split(',').includes(file.type) || file.size > 5 * 1024 * 1024)) {
    toast.error('Pilih JPG, PNG, WEBP, atau PDF berukuran maksimal 5 MB.')
    input.value = ''
    row.file = null
    return
  }
  row.file = file
}

const newClientOpen = ref(false)
const creatingClient = ref(false)
const newClient = ref(emptyClientDraft())
const newClientError = ref('')
function onNewClientEnter(event: KeyboardEvent) {
  if ((event.target as HTMLElement).tagName === 'INPUT') event.preventDefault()
}
async function createClient() {
  if (creatingClient.value) return
  const client = newClient.value
  newClientError.value = validateClientDraft(client, { assignee: 'none', interest: 'hidden' }) ?? ''
  if (newClientError.value) return
  creatingClient.value = true
  try {
    const id = await createCustomerForAdminSPK(clientDraftColumns(client))
    options.value.customers.push({ id, full_name: client.full_name.trim(), phone: client.phone.trim() })
    draft.customer_id = id
    newClientOpen.value = false
    newClient.value = emptyClientDraft()
  } catch (error) {
    newClientError.value = error instanceof Error ? error.message : 'Pembeli gagal disimpan.'
  } finally {
    creatingClient.value = false
  }
}

function resetForm() {
  Object.assign(draft, emptyDraft())
  paymentRows.value = []
  commissionRows.value = []
  docs.value = emptyLegacyDocs()
  errors.value = []
  saveError.value = ''
}
async function clearDraft() {
  if (await confirm({ title: 'Kosongkan formulir?', message: 'Isian yang belum disimpan akan hilang.', confirmText: 'Kosongkan', tone: 'error' })) resetForm()
}

const saving = ref(false)
const linkVersion = ref(0)
const errors = ref<string[]>([])
const saveError = ref('')
const errorBox = ref<HTMLElement | null>(null)
async function submit() {
  if (saving.value) return
  saveError.value = ''
  errors.value = validateDraft(draft, paymentRows.value.map((row) => !!row.file), today)
  if (errors.value.length) {
    // Buka baris pembayaran yang disebut di daftar kesalahan.
    const first = paymentRows.value.findIndex((_, index) => errors.value.some((error) => error.startsWith(`${paymentTitle(draft.payments, index)}:`)))
    if (first >= 0) togglePayment(first, true)
    await nextTick()
    errorBox.value?.focus()
    return
  }
  const lot = options.value.lots.find((item) => item.id === draft.lot_id)
  const ok = await confirm({
    title: `Simpan penjualan kavling ${lot?.lot_number ?? ''}?`,
    message: `Sudah dibayar ${rupiah(summary.value.paid)}, sisa ${rupiah(summary.value.remaining)}. Pembayaran langsung tercatat di Riwayat Uang dan tidak bisa dihapus.`,
    confirmText: 'Simpan',
  })
  if (!ok) return
  saving.value = true
  try {
    const { failedDocs } = await saveLegacySale(draft, paymentRows.value.map((row) => row.file), commissionRows.value.map((row) => row.file), docs.value)
    if (failedDocs.length) toast.error(`Penjualan tersimpan, tetapi ${failedDocs.join(', ')} gagal diunggah. Unggah ulang lewat Lengkapi penjualan lama.`)
    else toast.success('Penjualan lama tersimpan.')
    resetForm()
    await load()
    linkVersion.value += 1
  } catch (error) {
    saveError.value = error instanceof Error ? error.message : 'Penjualan gagal disimpan.'
  } finally {
    saving.value = false
  }
}

const rupiah = (value: number) => `Rp${value.toLocaleString('id-ID')}`
const tanggal = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
</script>

<style scoped>
.lead, .hint { margin: 4px 0 0; color: var(--text-secondary); font-size: 0.8125rem; }
h1 { margin: 0; }
form, section { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; min-width: 0; }
form { gap: var(--space-4); margin-top: 20px; }
.tab-space { height: calc(110px + var(--safe-bottom, 0px)); }
h2 { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; line-height: 1.15; color: var(--text-primary); }
h2 .num { margin-right: 8px; vertical-align: 2px; }
.num { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--green-50); color: var(--poliland-green); font-family: var(--font-ui); font-size: 0.75rem; font-weight: 700; }
.opt, .req { font-family: var(--font-ui); font-size: 0.6875rem; font-style: normal; font-weight: 600; }
.opt { margin-left: 6px; color: var(--text-secondary); }
.mk-field > span .star { color: color-mix(in srgb, var(--status-danger) 80%, black); font-style: normal; font-weight: 700; margin-left: 2px; }
.steps { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; padding: 0; list-style: none; counter-reset: step; }
.steps li { counter-increment: step; display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 0 10px 0 4px; border: 1px solid var(--border-default); border-radius: 999px; font-size: 0.75rem; font-weight: 600; color: var(--text-primary); }
.steps li::before { content: counter(step); display: grid; place-items: center; width: 20px; height: 20px; border-radius: 50%; background: var(--green-50); color: var(--poliland-green); font-size: 0.6875rem; }
.empty { margin: 0; padding: 12px; border: 1px dashed var(--border-default); border-radius: 12px; color: var(--text-secondary); font-size: 0.8125rem; text-align: center; }
h2::after { content: ''; display: block; width: 28px; height: 3px; margin-top: 6px; border-radius: 999px; background: var(--poliland-gold); }
/* Kartu bagian dan isian mengikuti ClientForm. */
.card { padding: var(--space-4); border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-primary); box-shadow: var(--shadow-sm); }
.mk-field > span em { color: var(--text-secondary); font-style: normal; font-weight: 500; white-space: nowrap; }
/* Kolom sebaris tetap rata walau salah satu labelnya dua baris. */
.grid > .mk-field { align-content: end; }
/* Formulir pembeli sudah berada di dalam kartu, jadi kartunya diratakan. */
.new-client :deep(.cf-card) { padding: var(--space-3) 0 0; border: 0; border-top: 1px solid var(--border-default); border-radius: 0; box-shadow: none; }
.grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
.new-client { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; }
.row-box { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; margin: 0; padding: 12px; border: 1px solid var(--border-default); border-radius: 12px; }
legend { padding: 0 4px; font-size: 0.8125rem; font-weight: 700; }
.payment, .row-box { scroll-margin-top: 12px; }
.payment { min-width: 0; border: 1px solid var(--border-default); border-radius: 12px; }
summary { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 12px; cursor: pointer; list-style: none; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
summary::-webkit-details-marker { display: none; }
summary::after { content: ''; flex: none; width: 7px; height: 7px; border-right: 2px solid var(--poliland-green); border-bottom: 2px solid var(--poliland-green); transform: rotate(45deg); }
.payment[open] summary::after { transform: rotate(225deg); }
summary span { display: grid; flex: 1; gap: 2px; min-width: 0; font-size: 0.8125rem; }
summary small { color: var(--text-secondary); font-size: 0.75rem; }
summary b { font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
.payment-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 12px; border-top: 1px solid var(--border-default); }
.choice { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.choice button {
  min-height: 44px; border-radius: 10px; font: inherit; font-size: 0.8125rem; font-weight: 600;
  cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent;
}
.choice button { border: 1px solid var(--border-default); background: var(--surface-primary); color: var(--text-primary); }
.choice button[aria-checked='true'] { border-color: var(--poliland-green); background: var(--green-50); color: var(--poliland-green); }
.mk-link { justify-self: start; }
button.mk-link.danger { justify-self: stretch; border: 1px solid color-mix(in srgb, var(--danger-text) 30%, white); border-radius: 12px; color: var(--danger-text); }
button.mk-link.danger:active { background: var(--danger-bg); }
summary:active, .choice button:active { transform: scale(0.97); }
.choice button:focus-visible, summary:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.summary { margin: 0; border: 1px solid var(--border-default); border-radius: 12px; }
.summary div { display: flex; justify-content: space-between; gap: 12px; padding: 10px 12px; }
.summary div + div { border-top: 1px solid var(--border-default); }
.summary dt { color: var(--text-secondary); font-size: 0.8125rem; }
.summary dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; }
.errors { padding: 12px; border: 1px solid #a32d2d; border-radius: 12px; color: #a32d2d; font-size: 0.8125rem; }
.errors ul { margin: 6px 0 0; padding-left: 18px; }
</style>
