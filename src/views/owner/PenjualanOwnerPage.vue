<template>
  <MarketingPageLayout title="Penjualan" tab-variant="owner" @refresh="refresh">
    <nav v-choice-group class="mk-tabs" role="tablist" aria-label="Jenis laporan">
      <button v-for="item in TABS" :key="item.value" type="button" role="tab" :aria-selected="tab === item.value" @click="tab = item.value">{{ item.label }}</button>
    </nav>

    <Reveal :order="1">
      <div class="mk-section">
        <div v-choice-group class="mk-chips" role="radiogroup" aria-label="Tahun">
          <button v-for="option in years" :key="option" type="button" class="mk-chip" role="radio" :aria-checked="year === option" @click="year = option">{{ option }}</button>
        </div>
        <label class="mk-field">
          <span>Bulan</span>
          <AppSelect v-model.number="month" class="mk-input">
            <option :value="0">Semua bulan</option>
            <option v-for="(name, index) in MONTH_NAMES" :key="name" :value="index + 1">{{ name }}</option>
          </AppSelect>
        </label>
      </div>
    </Reveal>

    <div v-if="loading && !loaded" class="mk-section" role="status" aria-label="Memuat penjualan">
      <Skeleton v-for="n in 4" :key="n" height="104px" border-radius="14px" />
    </div>
    <StatusIllustration v-else-if="error && !loaded" :variant="resolveErrorVariant(error)" title="Data penjualan belum dapat dimuat" :on-action="() => load()" />

    <template v-else>
      <section class="mk-section" :aria-label="`Ringkasan ${periodLabel}`">
        <div v-if="tab === 'sales'" class="mk-grid">
          <StatCard class="mk-wide" label="Total tagihan" :value="formatRupiahShort(summary.contractValue)" :hint="growth" accent clickable @open="showList('')" />
          <StatCard label="Transaksi" :value="summary.units" :hint="`${summary.unpaid} belum lunas · ${summary.paidOff} lunas`" clickable @open="showList('')" />
          <StatCard label="Sisa tagihan" :value="formatRupiahShort(summary.remaining)" hint="dari transaksi ini" clickable @open="showList('sisa')" />
        </div>
        <div v-else class="mk-grid">
          <StatCard class="mk-wide" label="Uang masuk" :value="cash ? formatRupiahShort(cash.grossIncome) : '–'" :hint="cashError || 'sudah diverifikasi'" accent clickable @open="showList('masuk')" />
          <StatCard label="Uang keluar" :value="cash ? formatRupiahShort(cash.totalExpenses) : '–'" :hint="cash ? `${formatRupiahShort(cash.refundExpenses)} dikembalikan ke pembeli` : ''" clickable @open="showList('keluar')" />
          <StatCard label="Menunggu verifikasi" :value="formatRupiahShort(pendingAmount)" :hint="`${pending.length} pembayaran, semua tahun`" clickable @open="showList('pending')" />
          <StatCard class="mk-wide" label="Sisa tagihan" :value="formatRupiahShort(summarizeSales(sales).remaining)" hint="semua transaksi aktif" clickable @open="showList('sisaSemua')" />
        </div>
      </section>

      <section v-if="tab === 'payments' && incomeSources.length" class="mk-section" aria-label="Asal uang masuk">
        <FigureSources title="Asal uang masuk" :rows="incomeSources" total-label="Jumlah" :total="formatRupiah(cash?.grossIncome ?? 0)" :active="focus" @pick="(key) => showList(key as Focus)" />
      </section>

      <section v-if="tab === 'sales' && summary.units" class="mk-section" aria-label="Asal total tagihan">
        <FigureSources title="Asal total tagihan" :rows="salesSources" total-label="Jumlah" :total="formatRupiah(summary.contractValue)" :active="focus" @pick="(key) => showList(key as Focus)" />
      </section>

      <section v-if="tab === 'payments'" class="mk-section" aria-label="Unduh laporan keuangan">
        <div class="ow-reports">
          <button type="button" class="mk-btn mk-btn--ghost ow-pdf" :disabled="!cashEntries || exporting" @click="exportCashPdf">
            <IonIcon :icon="downloadOutline" aria-hidden="true" />PDF uang masuk dan keluar
          </button>
          <button type="button" class="mk-btn mk-btn--ghost ow-pdf" :disabled="!receivables.length || exporting" @click="exportReceivablePdf">
            <IonIcon :icon="downloadOutline" aria-hidden="true" />PDF sisa tagihan
          </button>
        </div>
        <p class="mk-muted">Uang masuk dan keluar mengikuti periode di atas. Sisa tagihan dihitung per hari ini.</p>
      </section>

      <section v-if="tab === 'sales'" class="mk-section" aria-label="Grafik penjualan">
        <div v-choice-group class="mk-chips" role="radiogroup" aria-label="Isi grafik">
          <button type="button" class="mk-chip" role="radio" :aria-checked="metric === 'units'" @click="metric = 'units'">Jumlah transaksi</button>
          <button type="button" class="mk-chip" role="radio" :aria-checked="metric === 'value'" @click="metric = 'value'">Nilai rupiah</button>
        </div>
        <BarChart v-if="metric === 'units'" :title="`Per bulan, ${year}`" orientation="vertical" :items="salesSeries(sales, year)" label-header="Bulan" value-header="Transaksi" show-values />
        <BarChart v-else :title="`Per bulan, ${year}`" :items="salesSeries(sales, year, (sale) => sale.contractValue)" :formatter="formatRupiahShort" label-header="Bulan" value-header="Total tagihan" />
      </section>

      <BuyerRegions v-if="tab === 'sales'" :buyers="periodBuyers" :period-label="periodLabel" />

      <section ref="listSection" class="mk-section" :aria-label="listTitle">
        <div class="mk-section-head">
          <div><h2>{{ listTitle }}</h2><p>{{ focus === 'pending' || focus === 'sisaSemua' ? 'Semua tahun' : periodLabel }}</p></div>
          <button v-if="!focus || focus === 'sisa' || focus.startsWith('jenis:')" type="button" class="mk-btn mk-btn--ghost ow-pdf" :disabled="!activePager.total || exporting" @click="exportPdf">
            <IonIcon :icon="downloadOutline" aria-hidden="true" />{{ exporting ? 'Menyiapkan…' : 'Unduh PDF' }}
          </button>
        </div>
      <p v-if="focus" class="mk-muted">Menampilkan: {{ focusLabel }}. <button type="button" class="ow-all" @click="focus = ''">Tampilkan semua</button></p>
      <ul v-if="focus === 'keluar'" class="ow-out">
        <li v-if="!outflows.length" class="mk-muted">Tidak ada uang keluar pada periode ini.</li>
        <li v-for="entry in outflows" :key="entry.id">
          <span><strong>{{ ledgerSourceName(entry.source_table) }}</strong><small>{{ formatDate(entry.occurred_on) }}<template v-if="entry.bank_reference"> · Ref. {{ entry.bank_reference }}</template></small></span>
          <strong>{{ formatRupiah(entry.amount) }}</strong>
        </li>
      </ul>
      <template v-else>
      <label class="mk-field">
        <span>Cari</span>
          <input v-model="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Nama pembeli atau nomor kaveling" />
        </label>

        <OwnerSalesTable v-if="showSales" :rows="salesPager.items" :empty-text="emptyText('transaksi')" />
        <div v-else class="mk-table-wrap">
          <table class="mk-table mk-table--duo">
            <thead><tr><th scope="col">Pembeli</th><th scope="col" class="num">Nominal</th></tr></thead>
            <tbody>
              <tr v-if="!paymentPager.items.length"><td colspan="2" class="mk-muted">{{ emptyText('pembayaran') }}</td></tr>
              <tr v-for="payment in paymentPager.items" :key="payment.id">
                <td>
                  <CustomerLink :id="payment.customerId" :name="payment.customerName" />
                  <small>{{ payment.installmentLabel || paymentCategoryLabel(payment.category) }} · Kaveling {{ payment.lotNumber }}</small>
                  <small>{{ formatDate(payment.date) }}</small>
                  <StatusBadge size="sm" :tone="paymentTone(payment.status)" :label="paymentStatusLabel(payment.status)" />
                </td>
                <td class="num"><strong>{{ formatRupiah(payment.amount) }}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
        <AppPagination :page="activePager.page" :total-pages="activePager.totalPages" :total="activePager.total" :page-size="activePager.pageSize" label="Halaman daftar" @update:page="activePager.setPage" />
      </template>
      </section>
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { ledgerSourceName } from '@/utils/financialCashflow'
import CustomerLink from '@/components/ui/CustomerLink.vue'
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
import { computed, nextTick, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { downloadOutline } from 'ionicons/icons'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import BarChart from '@/components/marketing/shared/BarChart.vue'
import BuyerRegions from '@/components/owner/BuyerRegions.vue'
import FigureSources from '@/components/ui/FigureSources.vue'
import OwnerSalesTable from '@/components/owner/OwnerSalesTable.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import Reveal from '@/components/ui/Reveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatCard from '@/components/ui/StatCard.vue'
import StatusBadge, { type BadgeTone } from '@/components/ui/StatusBadge.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { useOwnerData } from '@/composables/useOwnerData'
import { useOwnRouteQuery } from '@/composables/useOwnRouteQuery'
import { usePagination } from '@/composables/usePagination'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { useToast } from '@/composables/useToast'
import { financialLedgerService } from '@/services/Finance/financialLedgerService'
import { currentMakassarDay, summarizeCashflow, type CashflowEntry, type CashflowTotals } from '@/utils/financialCashflow'
import { saveBlobAsFile } from '@/utils/fileDownload'
import { buildCashflowPdfInput, buildReportPdf, formatPdfRupiah, type PdfReportInput } from '@/utils/financialPdf'
import { formatDate, formatRupiah, formatRupiahShort, paymentCategoryLabel, paymentStatusLabel, transactionStatusLabel } from '@/utils/marketingStatus'
import { availableYears, buyersOfSales, inRange, MONTH_NAMES, periodName, periodOfYear, salesSeries, summarizeSales } from '@/utils/ownerReport'

type Tab = 'sales' | 'payments'
const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'sales', label: 'Penjualan' },
  { value: 'payments', label: 'Pembayaran' },
]

const query = useOwnRouteQuery()
const tabFromQuery = (): Tab => (query.value.tab === 'payments' ? 'payments' : 'sales')
const tab = ref<Tab>(tabFromQuery())
watch(query, () => (tab.value = tabFromQuery()))

const toast = useToast()
const { clients, sales, payments, loading, loaded, error, load } = useOwnerData()

const currentYear = Number(currentMakassarDay().slice(0, 4))
const year = ref(currentYear)
const month = ref(0)
const metric = ref<'units' | 'value'>('units')
const search = ref('')
const years = computed(() => availableYears([...sales.value, ...payments.value], currentYear))
const range = computed(() => periodOfYear(year.value, month.value))
const periodLabel = computed(() => periodName(year.value, month.value))
const listTitle = computed(() => (tab.value === 'sales' ? 'Daftar transaksi' : 'Riwayat pembayaran'))

const cash = ref<CashflowTotals | null>(null)
const cashEntries = ref<CashflowEntry[] | null>(null)
const cashError = ref('')
async function loadCash({ silent = false }: LoadOptions = {}) {
  const requested = range.value
  if (!silent) {
    cash.value = null
    cashEntries.value = null
    cashError.value = ''
  }
  try {
    const entries = await financialLedgerService.listBetween(requested.from, requested.to)
    if (requested !== range.value) return
    cash.value = summarizeCashflow(entries)
    cashEntries.value = entries
    cashError.value = ''
  } catch (cause) {
    console.error('[Penjualan Owner] Riwayat uang gagal dimuat:', cause)
    if (!silent && requested === range.value) cashError.value = 'Belum dapat dimuat. Tarik layar untuk mencoba lagi.'
  }
}
watch(range, () => void loadCash(), { immediate: true })

function refresh() {
  void load()
  void loadCash()
}

const matches = (text: string) => text.toLocaleLowerCase('id-ID').includes(search.value.trim().toLocaleLowerCase('id-ID'))
const periodSales = computed(() => sales.value.filter((sale) => inRange(sale.date, range.value)))
const periodPayments = computed(() => payments.value.filter((payment) => inRange(payment.date, range.value)))
const summary = computed(() => summarizeSales(periodSales.value))

/* Pembanding hanya untuk setahun penuh agar yang dibandingkan setara. */
const growth = computed(() => {
  if (month.value) return ''
  const previousRange = periodOfYear(year.value - 1)
  const previous = summarizeSales(sales.value.filter((sale) => inRange(sale.date, previousRange))).contractValue
  if (!previous) return ''
  const percent = Math.round(((summary.value.contractValue - previous) / previous) * 100)
  return `${percent >= 0 ? 'Naik' : 'Turun'} ${Math.abs(percent)}% dari ${year.value - 1}`
})

const pending = computed(() => payments.value.filter((payment) => payment.status === 'Pending'))
const pendingAmount = computed(() => pending.value.reduce((total, payment) => total + payment.amount, 0))
/* Dikelompokkan dari catatan uang yang sama dengan kartu Uang masuk, jadi jumlahnya pasti sama. */
const incomeSources = computed(() => {
  const groups = new Map<string, { amount: number; count: number }>()
  for (const entry of cashEntries.value ?? []) {
    if (entry.status !== 'posted' || entry.flow_direction !== 'inflow') continue
    const key = entry.source_table === 'payment_penalties' ? 'Penalty' : entry.category || 'Other'
    const group = groups.get(key) ?? { amount: 0, count: 0 }
    group.amount += entry.amount
    group.count += 1
    groups.set(key, group)
  }
  return [...groups]
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, group]) => ({
      key: `masuk:${category}`,
      label: paymentCategoryLabel(category),
      hint: `${group.count} catatan`,
      value: formatRupiah(group.amount),
      pickable: periodPayments.value.some((p) => p.status === 'Confirmed' && p.category === category),
    }))
})
const salesSources = computed(() =>
  ([['jenis:Cash', 'Tunai', 'Cash'], ['jenis:Installment', 'Cicilan, termasuk margin', 'Installment']] as const).map(([key, label, type]) => {
    const rows = periodSales.value.filter((sale) => sale.paymentType === type)
    return { key, label, hint: `${rows.length} transaksi`, value: formatRupiah(summarizeSales(rows).contractValue), pickable: rows.length > 0 }
  }),
)
const paymentTone = (status: string): BadgeTone => (status === 'Confirmed' ? 'success' : status === 'Pending' ? 'gold' : 'danger')

const periodBuyers = computed(() => buyersOfSales(periodSales.value, clients.value))

/* Kartu angka menyaring daftar di bawahnya, jadi asal angkanya terlihat. */
type Focus = '' | 'sisa' | 'sisaSemua' | 'masuk' | 'pending' | 'keluar' | `masuk:${string}` | `jenis:${string}`
const FOCUS_LABEL = {
  sisa: 'transaksi yang masih punya sisa tagihan', sisaSemua: 'semua tagihan aktif', masuk: 'pembayaran yang sudah diverifikasi',
  pending: 'pembayaran yang menunggu verifikasi', keluar: 'uang keluar',
}
const focus = ref<Focus>('')
const focusLabel = computed(() => {
  const [group, value] = focus.value.split(':')
  if (value) return group === 'jenis' ? `transaksi ${value === 'Cash' ? 'tunai' : 'cicilan'}` : `${paymentCategoryLabel(value).toLocaleLowerCase('id-ID')} yang sudah diverifikasi`
  return FOCUS_LABEL[focus.value as keyof typeof FOCUS_LABEL]
})
const listSection = ref<HTMLElement>()
function showList(next: Focus) {
  focus.value = next
  search.value = ''
  void nextTick(() => listSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
watch([tab, range], () => { focus.value = '' })
const showSales = computed(() => tab.value === 'sales' || focus.value === 'sisaSemua')
const salesSource = computed(() => {
  if (focus.value === 'sisaSemua') return receivables.value
  if (focus.value.startsWith('jenis:')) return periodSales.value.filter((sale) => sale.paymentType === focus.value.slice(6))
  return focus.value === 'sisa' ? periodSales.value.filter((sale) => sale.remaining > 0) : periodSales.value
})
const paymentSource = computed(() => {
  if (focus.value === 'pending') return pending.value
  const category = focus.value.startsWith('masuk:') ? focus.value.slice(6) : ''
  if (!category && focus.value !== 'masuk') return periodPayments.value
  return periodPayments.value.filter((payment) => payment.status === 'Confirmed' && (!category || payment.category === category))
})
const outflows = computed(() => (cashEntries.value ?? []).filter((entry) => entry.status === 'posted' && entry.flow_direction === 'outflow'))

const salesRows = computed(() => salesSource.value.filter((sale) => matches(`${sale.customerName} ${sale.lotNumber}`)))
const paymentRows = computed(() => paymentSource.value.filter((payment) => matches(`${payment.customerName} ${payment.lotNumber}`)))
const salesPager = usePagination(salesRows, { pageSize: 8, resetOn: [search, range, focus] })
const paymentPager = usePagination(paymentRows, { pageSize: 8, resetOn: [search, range, focus] })
const activePager = computed(() => (showSales.value ? salesPager : paymentPager))
const emptyText = (noun: string) =>
  search.value.trim() ? `Tidak ada ${noun} yang cocok. Coba kata lain.` : `Belum ada ${noun} pada periode ini. Pilih bulan atau tahun lain.`

const exporting = ref(false)
/** Isi PDF mengikuti daftar di layar: tab, periode, dan kata pencarian. */
function pdfInput(isPayments: boolean): PdfReportInput {
  const keyword = search.value.trim()
  const printedAt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Makassar' }).format(new Date())
  const subtitle = [`Periode: ${periodLabel.value}`, keyword && `Pencarian: "${keyword}"`, `Dicetak: ${printedAt} WITA`].filter(Boolean).join('  |  ')
  if (isPayments) {
    const rows = paymentRows.value
    const verified = rows.filter((p) => p.status === 'Confirmed').reduce((total, p) => total + p.amount, 0)
    return {
      title: 'Laporan Pembayaran',
      subtitle,
      summary: [
        ['Jumlah pembayaran', String(rows.length)],
        ['Total terverifikasi', formatPdfRupiah(verified)],
      ],
      sections: [{
        title: 'Riwayat pembayaran',
        head: ['Tanggal', 'Pembeli', 'Kaveling', 'Jenis', 'Status', 'Nominal'],
        body: rows.map((p) => [formatDate(p.date), p.customerName, p.lotNumber, p.installmentLabel || paymentCategoryLabel(p.category), paymentStatusLabel(p.status), formatPdfRupiah(p.amount)]),
        rightAlign: [5],
      }],
    }
  }
  const rows = salesRows.value
  const total = summarizeSales(rows)
  return {
    title: 'Laporan Penjualan',
    subtitle,
    summary: [
      ['Jumlah transaksi', String(rows.length)],
      ['Total tagihan', formatPdfRupiah(total.contractValue)],
      ['Sisa tagihan', formatPdfRupiah(total.remaining)],
    ],
    sections: [{
      title: 'Daftar transaksi',
      head: ['Tanggal', 'Pembeli', 'Kaveling', 'Status', 'Pembayaran', 'Total tagihan', 'Sisa'],
      body: rows.map((s) => [formatDate(s.date), s.customerName, s.lotNumber, transactionStatusLabel(s.status), s.installmentStatus, formatPdfRupiah(s.contractValue), formatPdfRupiah(s.remaining)]),
      rightAlign: [5, 6],
    }],
  }
}

const printedNow = () =>
  `${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Makassar' }).format(new Date())} WITA`

const receivables = computed(() => sales.value.filter((sale) => sale.remaining > 0).sort((a, b) => b.remaining - a.remaining))

function exportPdf() {
  const isPayments = tab.value === 'payments'
  return download(() => pdfInput(isPayments), `laporan-${isPayments ? 'pembayaran' : 'penjualan'}-${range.value.from}-${range.value.to}.pdf`)
}

function exportCashPdf() {
  const entries = cashEntries.value
  const totals = cash.value
  if (!entries || !totals) return
  const period = { label: periodLabel.value, start: range.value.from, end: range.value.to }
  const names = new Map(payments.value.map((p) => [p.id, p.customerName]))
  return download(
    () => buildCashflowPdfInput(entries, totals, period, printedNow(), (entry) => (entry.source_table === 'payments' ? names.get(Number(entry.source_id)) : undefined) ?? '-'),
    `laporan-uang-masuk-keluar-${period.start}-${period.end}.pdf`,
  )
}

function exportReceivablePdf() {
  const rows = receivables.value
  const total = summarizeSales(rows)
  const phones = new Map(clients.value.map((c) => [Number(c.id), c.phone]))
  return download(() => ({
    title: 'Laporan Sisa Tagihan',
    subtitle: `Posisi per ${printedNow()}`,
    summary: [
      ['Transaksi belum lunas', String(rows.length)],
      ['Total tagihan', formatPdfRupiah(total.contractValue)],
      ['Sisa tagihan', formatPdfRupiah(total.remaining)],
    ],
    sections: [{
      title: 'Daftar tagihan, sisa terbesar di atas',
      head: ['Pembeli', 'Telepon', 'Kaveling', 'Pembayaran', 'Total tagihan', 'Sudah dibayar', 'Sisa'],
      body: rows.map((s) => [s.customerName, phones.get(s.customerId) || '-', s.lotNumber, s.installmentStatus, formatPdfRupiah(s.contractValue), formatPdfRupiah(s.paid), formatPdfRupiah(s.remaining)]),
      rightAlign: [4, 5, 6],
    }],
  }), `laporan-sisa-tagihan-${currentMakassarDay()}.pdf`)
}

async function download(input: () => PdfReportInput, filename: string) {
  exporting.value = true
  try {
    const blob = await buildReportPdf(input())
    toast.success(await saveBlobAsFile(blob, filename))
  } catch (cause) {
    console.error('[Penjualan Owner] Unduhan gagal:', cause)
    toast.error('Laporan belum dapat diunduh. Coba lagi.')
  } finally {
    exporting.value = false
  }
}

useRealtimeRefresh(['payments', 'lot_transactions'], () => loadCash({ silent: true }))
</script>

<style scoped>
.ow-all { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 700; text-decoration: underline; cursor: pointer; }
.ow-out { list-style: none; margin: 0; padding: 0; }
.ow-out li { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border-default); font-variant-numeric: tabular-nums; }
.ow-out small { display: block; color: var(--text-secondary); }
.ow-pdf { flex: 0 0 auto; gap: 6px; white-space: nowrap; }
.ow-reports { display: flex; flex-wrap: wrap; gap: 8px; }
.ow-reports .ow-pdf { flex: 1 1 auto; }
</style>
