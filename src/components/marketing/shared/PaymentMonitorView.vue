<template>
  <section class="mk-section">
    <nav v-choice-group class="mk-tabs" role="tablist" aria-label="Pembayaran dan jadwal">
      <button type="button" role="tab" :aria-selected="tab === 'payments'" @click="tab = 'payments'">Riwayat</button>
      <button type="button" role="tab" :aria-selected="tab === 'schedules'" @click="tab = 'schedules'">Jadwal cicilan</button>
    </nav>

    <div class="mk-filters">
      <label v-if="isHead" class="mk-field">
        <span>Pemasar</span>
        <AppSelect v-model="marketingId" class="mk-input">
          <option value="">Semua pemasar</option>
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.full_name }}</option>
        </AppSelect>
      </label>
      <label v-if="!loading && !error" class="mk-field">
        <span>Cari</span>
        <input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Klien, kaveling, atau pemasar" />
      </label>
    </div>

    <SkeletonRowList v-if="loading" :rows="5" :fields="3" :badges="[3]" label="Memuat data pembayaran" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Data belum dapat dimuat" :on-action="() => load()" />

    <!-- Pembayaran -->
    <template v-else-if="tab === 'payments'">
      <div v-choice-group class="mk-grid" role="radiogroup" aria-label="Status pembayaran">
        <StatCard label="Menunggu verifikasi" :value="sumLabel(paymentsBy('Pending'))" :hint="`${paymentsBy('Pending').length} pembayaran`" clickable v-bind="picked(payStatus === 'Pending')" @open="payStatus = 'Pending'" />
        <StatCard label="Terkonfirmasi" :value="sumLabel(paymentsBy('Confirmed'))" :hint="`${paymentsBy('Confirmed').length} pembayaran`" accent clickable v-bind="picked(payStatus === 'Confirmed')" @open="payStatus = 'Confirmed'" />
        <StatCard label="Ditolak atau unggah ulang" :value="String(paymentsBy('Rejected').length)" clickable v-bind="picked(payStatus === 'Rejected')" @open="payStatus = 'Rejected'" />
        <StatCard label="Semua" :value="String(scopedPayments.length)" clickable v-bind="picked(payStatus === '')" @open="payStatus = ''" />
      </div>
      <StatusIllustration v-if="!visiblePayments.length" variant="no-result" size="sm" title="Tidak ada pembayaran" :description="search ? 'Coba kata kunci lain.' : 'Pilih angka lain di atas.'" />
      <div v-else class="mk-table-wrap">
        <table class="mk-table mk-table--stack mk-compact mk-pay">
          <thead><tr><th>Klien</th><th v-if="isHead">Pemasar</th><th>Jenis</th><th>Kaveling</th><th>Tanggal transfer</th><th class="num">Nominal</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="p in paymentPager.items" :id="`notif-payment-${p.id}`" :key="p.id" :class="{ 'mk-row-link': p.customer_id, 'notif-target': focusedId === p.id }" @click="p.customer_id && emit('open-client', p.customer_id)">
              <td class="mk-cell-main"><button v-if="p.customer_id" type="button" class="mk-cell-link" @click.stop="emit('open-client', p.customer_id)">{{ p.customer_name }}</button><template v-else>{{ p.customer_name }}</template><span v-if="p.review_note" class="mk-muted mk-block">{{ p.review_note }}</span></td>
              <td v-if="isHead" class="mk-pay-owner" data-label="Pemasar"><MarketingLink :id="p.owner_id" :name="memberName(p.owner_id)" /></td>
              <td data-label="Jenis">{{ p.installment_label || paymentCategoryLabel(p.payment_category) }}</td>
              <td data-label="Kaveling">{{ p.lot?.lot_number || '-' }}</td>
              <td data-label="Tanggal transfer">{{ formatDate(p.transfer_date || p.submitted_at) }}</td>
              <td data-label="Nominal" class="num">{{ formatRupiah(p.amount) }}</td>
              <td data-label="Status"><StatusBadge :label="paymentStatusLabel(p.status)" :tone="paymentStatusTone(p.status)" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <AppPagination v-model:page="paymentPager.page" :total-pages="paymentPager.totalPages" :total="paymentPager.total" :page-size="paymentPager.pageSize" label="Halaman daftar pembayaran" />
      <p v-if="!isHead" class="mk-muted">Admin yang memverifikasi. Hanya yang terkonfirmasi dihitung sebagai kas.</p>
    </template>

    <!-- Jadwal: satu baris per klien, rincian cicilan dibuka bila diketuk. -->
    <template v-else>
      <div v-choice-group class="mk-chips" role="radiogroup" aria-label="Saring klien">
        <button v-for="opt in schedOptions" :key="opt.value" type="button" class="mk-chip" role="radio" :aria-checked="schedFilter === opt.value" @click="schedFilter = opt.value">{{ opt.label }} ({{ peopleBy[opt.value].length }})</button>
      </div>
      <StatusIllustration v-if="!visiblePeople.length" variant="no-result" size="sm" title="Tidak ada klien" :description="search ? 'Coba kata kunci lain.' : 'Pilih filter lain.'" />
      <ul v-else class="pm-people">
        <li v-for="c in peoplePager.items" :key="c.key">
          <button type="button" class="pm-person" :aria-expanded="openKey === c.key" @click="toggle(c)">
            <span class="pm-name">{{ c.name }}</span>
            <span class="pm-amount">{{ c.amount === null ? 'Lunas' : formatRupiah(c.amount) }}</span>
            <span class="pm-meta">Kaveling {{ c.lots }}<template v-if="isHead"> · {{ memberName(c.ownerId) }}</template></span>
            <span v-if="c.late" class="pm-meta pm-end mk-danger-text">{{ c.late }} cicilan terlambat</span>
            <span v-else-if="c.next" class="pm-meta pm-end">{{ dueText(c.next) }}</span>
            <span class="pm-bar" aria-hidden="true"><span :style="{ width: `${(c.paid / c.rows.length) * 100}%` }" /></span>
            <span class="pm-meta">{{ c.paid }} dari {{ c.rows.length }} cicilan lunas</span>
            <span class="pm-meta pm-end pm-toggle">{{ openKey === c.key ? 'Tutup' : 'Lihat rincian' }}</span>
          </button>
          <div v-if="openKey === c.key" class="pm-detail">
            <ol>
              <li v-for="s in detailPager.items" :key="s.id">
                <span>Cicilan ke-{{ s.installment_number }}<template v-if="c.multiLot"> · Kaveling {{ s.lot?.lot_number || '-' }}</template></span>
                <span class="pm-amount-sm">{{ formatRupiah(s.amount) }}</span>
                <span class="pm-meta">{{ dueText(s) }}<template v-if="isLate(s)"> · {{ daysLate(s) }} hari terlambat</template><template v-if="penaltyOf(s)"> · denda {{ formatRupiah(penaltyOf(s)) }}</template></span>
                <span class="pm-end"><StatusBadge :label="scheduleStatusLabel(s.status, officialDue(s))" :tone="scheduleStatusTone(s.status, officialDue(s))" /></span>
              </li>
            </ol>
            <AppPagination v-model:page="detailPager.page" :total-pages="detailPager.totalPages" :total="detailPager.total" :page-size="detailPager.pageSize" :label="`Halaman cicilan ${c.name}`" />
            <button v-if="c.customerId" type="button" class="mk-chip" @click="emit('open-client', c.customerId)">Buka data klien</button>
          </div>
        </li>
      </ul>
      <AppPagination v-model:page="peoplePager.page" :total-pages="peoplePager.totalPages" :total="peoplePager.total" :page-size="peoplePager.pageSize" label="Halaman daftar klien" />
      <p v-if="!isHead" class="mk-muted">Jadwal dibuat saat Admin mengonfirmasi SPK.</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import MarketingLink from '@/components/ui/MarketingLink.vue'
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { usePagination } from '@/composables/usePagination'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import StatCard from '@/components/ui/StatCard.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useRowFocus } from '@/composables/useRowFocus'
import { getTeamMembers, listInstallmentSchedules, listPayments, type TeamMember } from '@/services/marketing/marketingCrmService'
import {
  formatDate,
  formatRupiah,
  formatRupiahShort,
  paymentCategoryLabel,
  paymentStatusLabel,
  paymentStatusTone,
  scheduleStatusLabel,
  scheduleStatusTone,
  todayIso,
} from '@/utils/marketingStatus'

const props = withDefaults(defineProps<{ role: 'marketing' | 'head'; initialTab?: 'payments' | 'schedules'; focusId?: number; focusStamp?: string }>(), { initialTab: 'payments' })
const { focusedId, focusRow } = useRowFocus()
const emit = defineEmits<{ 'open-client': [id: number] }>()
const isHead = computed(() => props.role === 'head')

const picked = (on: boolean) => ({ role: 'radio', 'aria-checked': on, class: { 'is-selected': on } })

const tab = ref(props.initialTab)
watch(() => props.initialTab, (value) => (tab.value = value))
const payments = ref<any[]>([])
const schedules = ref<any[]>([])
const members = ref<TeamMember[]>([])
const loading = ref(true)
const loaded = ref(false)
const error = ref('')
const marketingId = ref('')
const payStatus = ref('')
const schedFilter = ref<'all' | 'soon' | 'overdue' | 'paid'>('all')
const openKey = ref('')
const today = todayIso()

const schedOptions = [
  { value: 'all' as const, label: 'Semua' },
  { value: 'soon' as const, label: 'Jatuh tempo ≤ 7 hari' },
  { value: 'overdue' as const, label: 'Terlambat' },
  { value: 'paid' as const, label: 'Lunas' },
]

const teamIds = computed(() => new Set(members.value.map((m) => m.id)))
const scopedPayments = computed(() => payments.value.filter((p) => p.owner_id && teamIds.value.has(p.owner_id) && (!marketingId.value || p.owner_id === marketingId.value)))
const scopedSchedules = computed(() => schedules.value.filter((s) => s.owner_id && teamIds.value.has(s.owner_id) && (!marketingId.value || s.owner_id === marketingId.value)))

function paymentsBy(status: string) {
  return scopedPayments.value.filter((p) => (status === 'Rejected' ? p.status === 'Rejected' || p.status === 'Needs Reupload' : p.status === status))
}
const search = ref('')
const matchesSearch = (row: any) => {
  const q = search.value.toLowerCase()
  return !q || [row.customer_name, row.lot?.lot_number, memberName(row.owner_id)].filter(Boolean).join(' ').toLowerCase().includes(q)
}
const visiblePayments = computed(() => (payStatus.value ? paymentsBy(payStatus.value) : scopedPayments.value).filter(matchesSearch))

/** Tanggal sebelum PPJB masih sementara, jadi tidak dihitung sebagai jatuh tempo. */
function officialDue(s: any): string | null {
  return s.due_date_official === false ? null : s.due_date
}
function isLate(s: any) {
  const due = officialDue(s)
  return s.status === 'Overdue' || (s.status === 'Pending' && due !== null && due < today)
}
function daysLate(s: any) {
  return Math.max(0, Math.round((new Date(today).getTime() - new Date(s.due_date).getTime()) / 86400000))
}
const soonLimit = (() => {
  const d = new Date(today)
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
})()
const isDueSoon = (s: any) => s.status === 'Pending' && s.due_date_official !== false && s.due_date >= today && s.due_date <= soonLimit
const dueText = (s: any) => (s.due_date_official === false ? 'Mengikuti PPJB' : `Tempo ${formatDate(s.due_date)}`)
const penaltyOf = (s: any) => (s.penalty && !['Waived', 'Closed'].includes(s.penalty.status) ? Number(s.penalty.amount) : 0)

/** Satu entri per klien. Nominal: total tunggakan, atau cicilan berikutnya bila tidak menunggak. */
const people = computed(() => {
  const groups = new Map<string, any[]>()
  for (const s of scopedSchedules.value) {
    const key = String(s.customer_id ?? s.customer_name)
    const list = groups.get(key)
    if (list) list.push(s)
    else groups.set(key, [s])
  }
  return [...groups].map(([key, rows]) => {
    const late = rows.filter(isLate)
    const next = rows.find((s) => s.status !== 'Paid')
    const lots = [...new Set(rows.map((s) => s.lot?.lot_number || '-'))]
    return {
      key,
      rows,
      next,
      name: rows[0].customer_name,
      customerId: rows[0].customer_id as number | null,
      ownerId: rows[0].owner_id as string | null,
      lots: lots.join(', '),
      multiLot: lots.length > 1,
      paid: rows.filter((s) => s.status === 'Paid').length,
      late: late.length,
      soon: rows.some(isDueSoon),
      amount: late.length ? late.reduce((a, s) => a + Number(s.amount), 0) : next ? Number(next.amount) : null,
    }
  }).sort((a, b) => b.late - a.late || (a.next?.due_date ?? '9999').localeCompare(b.next?.due_date ?? '9999'))
})
const peopleBy = computed(() => ({
  all: people.value,
  overdue: people.value.filter((c) => c.late),
  soon: people.value.filter((c) => c.soon),
  paid: people.value.filter((c) => !c.next),
}))
const visiblePeople = computed(() => peopleBy.value[schedFilter.value].filter((c) => c.rows.some(matchesSearch)))

const paymentPager = usePagination(visiblePayments, { pageSize: 5, resetOn: [payStatus, search, marketingId] })
const peoplePager = usePagination(visiblePeople, { pageSize: 5, resetOn: [schedFilter, search, marketingId] })
const openRows = computed<any[]>(() => people.value.find((c) => c.key === openKey.value)?.rows ?? [])
const detailPager = usePagination(openRows, { pageSize: 6 })
/** Rincian dibuka di halaman yang memuat cicilan belum lunas pertama. */
function toggle(c: { key: string; rows: any[] }) {
  if (openKey.value === c.key) {
    openKey.value = ''
    return
  }
  openKey.value = c.key
  const i = c.rows.findIndex((s) => s.status !== 'Paid')
  detailPager.setPage(Math.floor(Math.max(0, i) / detailPager.pageSize) + 1)
}

function sumLabel(list: any[]) {
  return formatRupiahShort(list.reduce((a, p) => a + Number(p.amount || 0), 0))
}
function memberName(id: string | null) {
  return members.value.find((m) => m.id === id)?.full_name ?? '-'
}

async function load({ silent = false }: LoadOptions = {}) {
  if (!loaded.value) loading.value = true
  error.value = ''
  try {
    const [p, s, team] = await Promise.all([listPayments(), listInstallmentSchedules(), getTeamMembers()])
    payments.value = p
    schedules.value = s
    members.value = team
    loaded.value = true
  } catch (cause) {
    if (!silent || !loaded.value) error.value = cause instanceof Error ? cause.message : 'Periksa koneksi, lalu coba lagi.'
  } finally {
    loading.value = false
  }
}
async function applyFocus() {
  const id = props.focusId
  if (!id || !payments.value.some((p) => p.id === id)) return
  tab.value = 'payments'
  payStatus.value = ''
  marketingId.value = ''
  search.value = ''
  await nextTick()
  paymentPager.setPage(Math.floor(visiblePayments.value.findIndex((row) => row.id === id) / paymentPager.pageSize) + 1)
  await focusRow(id, `notif-payment-${id}`)
}
onMounted(() => load().then(applyFocus))
watch(() => props.focusStamp, () => void load().then(applyFocus))
defineExpose({ reload: load })

useRealtimeRefresh(
  ['payments', 'installment_schedules', 'installment_penalties', 'lot_transactions', 'customers', 'profiles'],
  () => load({ silent: true }),
)

</script>

<style scoped>
.mk-block { display: block; margin-top: 2px; }
.mk-narrow { max-width: 320px; }

.pm-people, .pm-detail ol { margin: 0; padding: 0; list-style: none; }
.pm-people > li { border-bottom: 1px solid var(--border-default); }
.pm-person, .pm-detail li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; }
.pm-person { width: 100%; padding: 14px 0; border: 0; background: none; color: var(--text-primary); font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; }
.pm-person:active { background: var(--green-50); }
.pm-person:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.pm-name { font-size: 0.9375rem; font-weight: 700; }
.pm-amount { color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; text-align: right; }
.pm-amount-sm { font-weight: 650; font-variant-numeric: tabular-nums; text-align: right; }
.pm-meta { color: var(--text-secondary); font-size: 0.8125rem; }
.pm-meta.mk-danger-text { color: var(--danger-text); font-weight: 600; }
.pm-end { justify-self: end; text-align: right; }
.pm-bar { grid-column: 1 / -1; height: 6px; margin-top: 4px; overflow: hidden; border-radius: 999px; background: var(--border-default); }
.pm-bar > span { display: block; height: 100%; background: var(--poliland-green); }
.pm-toggle { color: var(--poliland-green); font-weight: 700; }
.pm-detail { padding: 0 0 14px 12px; }
.pm-detail li { padding: 10px 0; border-top: 1px solid var(--border-default); font-size: 0.875rem; }
.pm-detail .mk-chip { min-height: 44px; margin-top: 8px; }

/* Marketing: kolom filter aktif dan nominal sebagai angka kunci. */
.pl-marketing .mk-grid > .ui-stat.ui-stat.is-selected.is-selected { background: var(--green-50); box-shadow: inset 0 -3px 0 var(--poliland-green); }
.pl-marketing .mk-table td[data-label='Nominal'] { align-items: baseline; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.pl-marketing .mk-table td.mk-cell-main { font-size: 0.9375rem; }
/* Di ponsel tiap baris cukup: nama dan nominal, jenis dan status, kaveling dan tanggal. */
@media (max-width: 719px) {
  .mk-pay.mk-table--stack tr { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'name name amount' 'type type status' 'lot date date' 'owner owner owner'; }
  .mk-pay td[data-label='Nominal'] { grid-area: amount; justify-self: end; }
  .mk-pay td[data-label='Jenis'] { grid-area: type; color: var(--text-primary); }
  .mk-pay td[data-label='Status'] { grid-area: status; justify-self: end; }
  .mk-pay td[data-label='Kaveling'] { grid-area: lot; }
  .mk-pay td[data-label='Tanggal transfer'] { grid-area: date; }
  .mk-pay td.mk-pay-owner { grid-area: owner; }
  .mk-pay.mk-table--stack td[data-label='Kaveling']::before { content: 'Kaveling '; }
  .mk-pay.mk-table--stack td[data-label='Tanggal transfer']::before { content: '· '; }
  .mk-pay.mk-table--stack td.mk-pay-owner::before { content: 'Pemasar: '; }
}
</style>
