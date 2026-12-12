<template>
  <section class="mk-section">
    <!-- Dua angka sekaligus pemilih daftar di bawahnya. -->
    <div class="money-flow" role="group" aria-label="Pilih arus uang">
      <button type="button" :aria-pressed="flow === 'in'" @click="flow = 'in'">
        <strong>{{ loaded ? formatRupiah(totalIn) : '…' }}</strong>
        <span>Uang masuk</span>
        <small>{{ incoming.length }} pembayaran</small>
      </button>
      <button type="button" :aria-pressed="flow === 'out'" @click="flow = 'out'">
        <strong>{{ loaded ? formatRupiah(totalOut) : '…' }}</strong>
        <span>Uang keluar</span>
        <small>{{ outgoing.length }} komisi dibayar</small>
      </button>
    </div>

    <p class="mk-muted">
      {{ flow === 'in'
        ? 'Dari pembayaran klien yang sudah dikonfirmasi Admin, menurut tanggal konfirmasi.'
        : 'Dari komisi pemasar yang sudah dibayar, menurut tanggal bayar.' }}
    </p>

    <SkeletonRowList v-if="!loaded && !error" :rows="4" :fields="3" label="Memuat transaksi" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Transaksi belum dapat dimuat" :on-action="() => load()" />

    <template v-else>
      <div v-if="kinds.length > 1" class="mk-chips" role="group" aria-label="Saring jenis transaksi">
        <button type="button" class="mk-chip" :aria-pressed="kind === ''" @click="kind = ''">Semua</button>
        <button v-for="k in kinds" :key="k.label" type="button" class="mk-chip" :aria-pressed="kind === k.label" @click="kind = k.label">
          {{ k.label }} {{ formatRupiahShort(k.total) }}
        </button>
      </div>

      <StatusIllustration
        v-if="!shown.length"
        variant="empty-transaction"
        size="sm"
        :title="flow === 'in' ? 'Belum ada uang masuk' : 'Belum ada komisi dibayar'"
        description="Coba pilih periode yang lebih panjang."
      />
      <ul v-else class="money-list">
        <li v-for="row in pager.items" :key="row.key">
          <component
            :is="row.customerId ? 'button' : 'div'"
            :type="row.customerId ? 'button' : undefined"
            class="money-row"
            @click="row.customerId && emit('open-client', row.customerId)"
          >
            <b>{{ row.name }}</b>
            <strong>{{ formatRupiah(row.amount) }}</strong>
            <small>{{ row.kind }} · Kaveling {{ row.lot }} · {{ memberName(row.ownerId) }}</small>
            <small class="money-date">{{ formatDate(row.date) }}</small>
          </component>
        </li>
      </ul>
      <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman transaksi" />

      <p v-if="flow === 'in' && pendingCount" class="money-note">
        {{ formatRupiah(pendingAmount) }} dari {{ pendingCount }} pembayaran belum dihitung karena menunggu verifikasi Admin.
      </p>
      <p v-if="flow === 'out' && unpaid > 0" class="money-note">
        Komisi yang belum dibayar saat ini: {{ formatRupiah(unpaid) }}.
      </p>
    </template>

    <BarChart
      v-if="flow === 'in'"
      title="Uang masuk per periode"
      orientation="vertical"
      :items="trendWithDetails"
      :formatter="formatRupiahShort"
      label-header="Periode"
      value-header="Uang masuk"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import BarChart from '@/components/marketing/shared/BarChart.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { bucketKey } from '@/composables/useMarketingReport'
import { usePagination } from '@/composables/usePagination'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { listCommissions, listPayments } from '@/services/marketing/marketingCrmService'
import { formatDate, formatRupiah, formatRupiahShort, paymentCategoryLabel } from '@/utils/marketingStatus'

const props = defineProps<{
  from: string
  to: string
  marketingId: string | null
  /** Anggota tim menurut laporan, agar cakupannya sama dengan angka di tab lain. */
  team: Array<{ id: string; full_name: string }>
  trend: Array<{ label: string; value: number; bucket: string }>
  bucket: 'day' | 'week' | 'month'
  pendingCount: number
  pendingAmount: number
  initialFlow?: 'in' | 'out'
}>()
const emit = defineEmits<{ 'open-client': [id: number] }>()

const flow = ref<'in' | 'out'>(props.initialFlow ?? 'in')
watch(() => props.initialFlow, (value) => (flow.value = value ?? 'in'))
const kind = ref('')
watch(flow, () => (kind.value = ''))

const payments = ref<any[]>([])
const commissions = ref<any[]>([])
const loaded = ref(false)
const error = ref('')

/* Tanggal dibaca di zona WITA, sama dengan laporan di database. */
const witaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Makassar' })
const inPeriod = (value: string | null) => {
  if (!value) return false
  const day = witaDay.format(new Date(value))
  return day >= props.from && day <= props.to
}
const teamIds = computed(() => new Set(props.team.map((m) => m.id)))
const inScope = (owner: string | null) =>
  !!owner && teamIds.value.has(owner) && (!props.marketingId || owner === props.marketingId)

const incoming = computed(() =>
  payments.value
    .filter((p) => p.status === 'Confirmed' && inScope(p.owner_id) && inPeriod(p.verified_at || p.submitted_at))
    .map((p) => ({
      key: `p${p.id}`,
      name: p.customer_name as string,
      customerId: p.customer_id as number | null,
      ownerId: p.owner_id as string,
      lot: p.lot?.lot_number || '-',
      kind: paymentCategoryLabel(p.payment_category),
      amount: Number(p.amount),
      date: (p.verified_at || p.submitted_at) as string,
    }))
    .sort((a, b) => b.date.localeCompare(a.date)),
)
const outgoing = computed(() =>
  commissions.value
    .filter((c) => c.status === 'Paid' && inScope(c.marketing_id) && inPeriod(c.paid_at))
    .map((c) => ({
      key: `c${c.id}`,
      name: c.customer_name as string,
      customerId: null as number | null,
      ownerId: c.marketing_id as string,
      lot: c.lot?.lot_number || '-',
      kind: c.commission_type === 'Booking Fee' ? 'Komisi tanda jadi' : 'Komisi penjualan',
      amount: Number(c.commission_amount),
      date: c.paid_at as string,
    }))
    .sort((a, b) => b.date.localeCompare(a.date)),
)
const trendWithDetails = computed(() =>
  props.trend.map((t) => ({
    ...t,
    details: incoming.value
      .filter((r) => bucketKey(r.date, props.bucket) === t.bucket.slice(0, 10))
      .map((r) => ({
        key: r.key,
        title: r.name,
        meta: `${r.kind} · Kaveling ${r.lot} · ${memberName(r.ownerId)} · ${formatDate(r.date)}`,
        amount: formatRupiah(r.amount),
      })),
  })),
)
const unpaid = computed(() =>
  commissions.value
    .filter((c) => !['Paid', 'Cancelled'].includes(c.status) && inScope(c.marketing_id))
    .reduce((sum, c) => sum + Number(c.commission_amount || 0), 0),
)

const sum = (rows: Array<{ amount: number }>) => rows.reduce((total, r) => total + r.amount, 0)
const totalIn = computed(() => sum(incoming.value))
const totalOut = computed(() => sum(outgoing.value))
const active = computed(() => (flow.value === 'in' ? incoming.value : outgoing.value))
const kinds = computed(() =>
  [...new Set(active.value.map((r) => r.kind))].map((label) => ({
    label,
    total: sum(active.value.filter((r) => r.kind === label)),
  })),
)
const shown = computed(() => active.value.filter((r) => !kind.value || r.kind === kind.value))
const pager = usePagination(shown, { pageSize: 8, resetOn: [flow, kind, () => `${props.from}${props.to}${props.marketingId}`] })

const memberName = (id: string) => props.team.find((m) => m.id === id)?.full_name ?? '-'

async function load({ silent = false }: LoadOptions = {}) {
  error.value = ''
  try {
    const [pay, comm] = await Promise.all([listPayments(), listCommissions()])
    payments.value = pay
    commissions.value = comm
    loaded.value = true
  } catch (cause) {
    if (!silent || !loaded.value) error.value = cause instanceof Error ? cause.message : 'Periksa koneksi, lalu coba lagi.'
  }
}

onMounted(() => load())
useRealtimeRefresh(['payments', 'marketing_commissions'], () => load({ silent: true }))
</script>

<style scoped>
.money-flow { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px; border: 1px solid var(--border-default); border-radius: 12px; }
.money-flow button { display: flex; min-width: 0; min-height: 88px; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 8px 4px; border: 0; border-radius: 9px; background: none; color: var(--text-secondary); font: inherit; cursor: pointer; }
.money-flow button[aria-pressed='true'] { background: var(--green-50); box-shadow: inset 0 -3px 0 var(--poliland-green); }
.money-flow strong { color: var(--poliland-green); font-family: var(--font-display); font-size: clamp(1rem, 4.6vw, 1.5rem); font-weight: 650; font-variant-numeric: lining-nums tabular-nums; overflow-wrap: anywhere; }
.money-flow span { color: var(--text-primary); font-size: var(--text-sm); font-weight: 700; }
.money-flow small { font-size: var(--text-xs); }

.money-list { list-style: none; margin: 0; padding: 0; border: 1px solid var(--border-default); border-radius: 12px; overflow: hidden; }
.money-list li + li { border-top: 1px solid var(--border-default); }
.money-row { display: grid; width: 100%; min-height: 64px; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; padding: 12px; border: 0; background: none; color: var(--text-primary); font: inherit; text-align: left; }
button.money-row { cursor: pointer; }
.money-row b { font-size: var(--text-sm); overflow-wrap: anywhere; }
.money-row strong { font-size: var(--text-sm); font-variant-numeric: lining-nums tabular-nums; text-align: right; }
.money-row small { color: var(--text-secondary); font-size: var(--text-xs); }
.money-date { text-align: right; }
.money-note { margin: 0; padding: 12px; border-radius: 12px; background: var(--gold-50); color: var(--text-primary); font-size: var(--text-sm); }
.money-flow button:focus-visible, .money-row:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
</style>
