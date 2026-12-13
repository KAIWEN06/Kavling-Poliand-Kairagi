<template>
  <section class="mk-section">
    <!-- Tiga angka sekaligus penyaring daftar di bawahnya. -->
    <div v-choice-group class="sales-kinds" role="radiogroup" aria-label="Saring penjualan">
      <button v-for="o in options" :key="o.value" type="button" role="radio" :aria-checked="kind === o.value" @click="kind = o.value">
        <strong>{{ loaded ? formatRupiahShort(sum(o.value)) : '…' }}</strong>
        <span>{{ o.label }}</span>
        <small>{{ loaded ? `${of(o.value).length} kaveling` : '…' }}</small>
      </button>
    </div>
    <p class="mk-muted">Total tagihan kaveling terjual, termasuk margin cicilan. Ketuk pembeli untuk melihat rinciannya.</p>
    <button type="button" class="mk-btn mk-btn--ghost" :disabled="!loaded || !!error || !shown.length || exporting" @click="exportPdf">
      <ion-icon :icon="downloadOutline" aria-hidden="true" />
      {{ exporting ? 'Menyiapkan...' : 'Unduh PDF' }}
    </button>

    <SkeletonRowList v-if="!loaded && !error" :rows="4" :fields="3" label="Memuat penjualan" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Penjualan belum dapat dimuat" :on-action="() => load()" />
    <StatusIllustration
      v-else-if="!shown.length"
      variant="empty-transaction"
      size="sm"
      title="Belum ada penjualan"
      description="Coba pilih periode yang lebih panjang."
    />
    <template v-else>
      <ul class="sales-list">
        <li v-for="row in pager.items" :key="row.id">
          <component
            :is="row.customerId ? 'button' : 'div'"
            :type="row.customerId ? 'button' : undefined"
            class="sales-row"
            @click="row.customerId && emit('open-client', row.customerId)"
          >
            <b>{{ row.name }}</b>
            <strong>{{ formatRupiah(row.amount) }}</strong>
            <small>{{ row.type === 'Cash' ? 'Tunai' : 'Cicilan' }} · Kaveling {{ row.lot }} · {{ memberName(row.ownerId) }}</small>
            <small class="sales-date">{{ formatDate(row.date) }}</small>
          </component>
        </li>
      </ul>
      <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman penjualan" />
    </template>
  </section>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { computed, onMounted, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { downloadOutline } from 'ionicons/icons'
import AppPagination from '@/components/ui/AppPagination.vue'
import { totalDue } from '@/composables/useFinanceCalculations'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { usePagination } from '@/composables/usePagination'
import { useToast } from '@/composables/useToast'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { listTeamTransactions } from '@/services/marketing/marketingCrmService'
import { formatDate, formatRupiah, formatRupiahShort, todayIso } from '@/utils/marketingStatus'
import { saveBlobAsFile } from '@/utils/fileDownload'
import { buildReportPdf, formatPdfRupiah, type PdfReportInput } from '@/utils/financialPdf'

const props = defineProps<{
  from: string
  to: string
  marketingId: string | null
  /** Anggota tim menurut laporan, agar cakupannya sama dengan angka di tab lain. */
  team: Array<{ id: string; full_name: string }>
}>()
const emit = defineEmits<{ 'open-client': [id: number] }>()

type Kind = '' | 'Cash' | 'Installment'
const options: Array<{ value: Kind; label: string }> = [
  { value: '', label: 'Total penjualan' },
  { value: 'Cash', label: 'Tunai' },
  { value: 'Installment', label: 'Cicilan' },
]
const kind = ref<Kind>('')
const transactions = ref<any[]>([])
const loaded = ref(false)
const error = ref('')

const one = (value: any) => (Array.isArray(value) ? value[0] : value)
const teamIds = computed(() => new Set(props.team.map((m) => m.id)))
const rows = computed(() =>
  transactions.value
    .map((t) => ({
      id: t.id as number,
      name: (one(t.customers)?.full_name ?? '-') as string,
      customerId: (one(t.customers)?.id ?? null) as number | null,
      ownerId: one(t.customers)?.marketing_id as string,
      lot: (one(t.lots)?.lot_number ?? '-') as string,
      type: t.payment_type as string,
      amount: totalDue(t),
      date: t.booking_date as string,
    }))
    .filter((r) => teamIds.value.has(r.ownerId) && (!props.marketingId || r.ownerId === props.marketingId) && r.date >= props.from && r.date <= props.to),
)
const of = (value: Kind) => rows.value.filter((r) => !value || r.type === value)
const sum = (value: Kind) => of(value).reduce((total, r) => total + r.amount, 0)
const shown = computed(() => of(kind.value))
const pager = usePagination(shown, { pageSize: 8, resetOn: [kind, () => `${props.from}${props.to}${props.marketingId}`] })

const memberName = (id: string) => props.team.find((m) => m.id === id)?.full_name ?? '-'

/* PDF mengikuti saringan di layar: periode, pemasar, dan jenis pembayaran. */
function pdfInput(): PdfReportInput {
  const list = shown.value
  const label = options.find((o) => o.value === kind.value)?.label ?? ''
  const count: [string, string] = ['Kaveling terjual', String(list.length)]
  const who = props.marketingId ? memberName(props.marketingId) : 'Semua pemasar'
  return {
    title: kind.value ? `Laporan Penjualan ${label}` : 'Laporan Penjualan',
    subtitle: `Periode: ${formatDate(props.from)} sampai ${formatDate(props.to)}  |  Pemasar: ${who}  |  Dicetak: ${formatDate(todayIso())}`,
    summary: kind.value
      ? [count, [`Penjualan ${label.toLowerCase()}`, formatPdfRupiah(sum(kind.value))]]
      : [count, ['Total penjualan', formatPdfRupiah(sum(''))], ['Tunai', formatPdfRupiah(sum('Cash'))], ['Cicilan', formatPdfRupiah(sum('Installment'))]],
    sections: [{
      title: `Daftar penjualan (${list.length})`,
      head: ['Tanggal', 'Pembeli', 'Kaveling', 'Pembayaran', 'Pemasar', 'Total tagihan'],
      body: list.map((r) => [formatDate(r.date), r.name, r.lot, r.type === 'Cash' ? 'Tunai' : 'Cicilan', memberName(r.ownerId), formatPdfRupiah(r.amount)]),
      rightAlign: [5],
    }],
  }
}

const toast = useToast()
const exporting = ref(false)
async function exportPdf() {
  if (exporting.value) return
  exporting.value = true
  try {
    const blob = await buildReportPdf(pdfInput())
    toast.success(await saveBlobAsFile(blob, `laporan-penjualan-poliland-${props.from}_${props.to}.pdf`))
  } catch (cause) {
    toast.error(cause instanceof Error ? cause.message : 'PDF gagal dibuat. Coba lagi.')
  } finally {
    exporting.value = false
  }
}

async function load({ silent = false }: LoadOptions = {}) {
  error.value = ''
  try {
    transactions.value = await listTeamTransactions()
    loaded.value = true
  } catch (cause) {
    if (!silent || !loaded.value) error.value = cause instanceof Error ? cause.message : 'Periksa koneksi, lalu coba lagi.'
  }
}

onMounted(() => load())
useRealtimeRefresh(['lot_transactions'], () => load({ silent: true }))
</script>

<style scoped>
.sales-kinds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px; border: 1px solid var(--border-default); border-radius: 12px; }
.sales-kinds button { display: flex; min-width: 0; min-height: 80px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 8px 4px; border: 0; border-radius: 9px; background: none; color: var(--text-secondary); font: inherit; cursor: pointer; touch-action: manipulation; }
.sales-kinds button:first-child { grid-column: 1 / -1; }
.sales-kinds button[aria-checked='true'] { background: var(--green-50); box-shadow: inset 0 -3px 0 var(--poliland-green); }
.sales-kinds strong { color: var(--poliland-green); font-family: var(--font-display); font-size: clamp(1rem, 4.6vw, 1.5rem); font-weight: 650; font-variant-numeric: lining-nums tabular-nums; overflow-wrap: anywhere; }
.sales-kinds span { color: var(--text-primary); font-size: var(--text-sm); font-weight: 700; }
.sales-kinds small { font-size: var(--text-xs); }

.sales-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border-default); border-radius: 12px; overflow: hidden; }
.sales-list li + li { border-top: 1px solid var(--border-default); }
.sales-row { display: grid; width: 100%; min-height: 64px; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; padding: 12px; border: 0; background: none; color: var(--text-primary); font: inherit; text-align: left; }
button.sales-row { cursor: pointer; touch-action: manipulation; }
.sales-row:active { background: var(--green-50); }
.sales-row b { font-size: var(--text-sm); overflow-wrap: anywhere; }
.sales-row strong { font-size: var(--text-sm); font-variant-numeric: lining-nums tabular-nums; text-align: right; }
.sales-row small { color: var(--text-secondary); font-size: var(--text-xs); }
.sales-date { text-align: right; }
.sales-kinds button:focus-visible, .sales-row:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
</style>
