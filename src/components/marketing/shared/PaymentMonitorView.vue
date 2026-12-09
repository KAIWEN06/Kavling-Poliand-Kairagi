<template>
  <section class="mk-section">
    <nav class="mk-tabs" role="tablist" aria-label="Pembayaran dan jadwal">
      <button type="button" role="tab" :aria-selected="tab === 'payments'" @click="tab = 'payments'">{{ isHead ? 'Pembayaran' : 'Riwayat' }}</button>
      <button type="button" role="tab" :aria-selected="tab === 'schedules'" @click="tab = 'schedules'">Jadwal cicilan</button>
    </nav>

    <label v-if="isHead" class="mk-field mk-narrow">
      <span>Pemasar</span>
      <AppSelect v-model="marketingId" class="mk-input">
        <option value="">Semua</option>
        <option v-for="m in members" :key="m.id" :value="m.id">{{ m.full_name }}</option>
      </AppSelect>
    </label>

    <label v-if="!loading && !error" class="mk-field mk-narrow">
        <span>Cari</span>
        <input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Klien, kaveling, atau pemasar" />
      </label>

    <SkeletonRowList v-if="loading" :rows="5" :fields="3" :badges="[3]" label="Memuat data pembayaran" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Data belum dapat dimuat" :on-action="() => load()" />

    <!-- Pembayaran -->
    <template v-else-if="tab === 'payments'">
      <div class="mk-grid">
        <StatCard label="Menunggu verifikasi" :value="sumLabel(paymentsBy('Pending'))" :hint="`${paymentsBy('Pending').length} pembayaran`" clickable v-bind="picked(payStatus === 'Pending')" @open="payStatus = 'Pending'" />
        <StatCard label="Terkonfirmasi" :value="sumLabel(paymentsBy('Confirmed'))" :hint="`${paymentsBy('Confirmed').length} pembayaran`" accent clickable v-bind="picked(payStatus === 'Confirmed')" @open="payStatus = 'Confirmed'" />
        <StatCard label="Ditolak atau unggah ulang" :value="String(paymentsBy('Rejected').length)" clickable v-bind="picked(payStatus === 'Rejected')" @open="payStatus = 'Rejected'" />
        <StatCard label="Semua" :value="String(scopedPayments.length)" clickable v-bind="picked(payStatus === '')" @open="payStatus = ''" />
      </div>
      <StatusIllustration v-if="!visiblePayments.length" variant="no-result" size="sm" title="Tidak ada pembayaran" :description="search ? 'Coba kata kunci lain.' : isHead ? 'Pilih kartu lain untuk melihat data.' : 'Pilih filter lain di atas.'" />
      <div v-else class="mk-table-wrap">
        <table class="mk-table mk-table--stack">
          <thead><tr><th>Klien</th><th v-if="isHead">Pemasar</th><th>Jenis</th><th>Kaveling</th><th>Tanggal transfer</th><th class="num">Nominal</th><th>Status</th></tr></thead>
          <tbody>
            <tr v-for="p in visiblePayments" :id="`notif-payment-${p.id}`" :key="p.id" :class="{ 'mk-row-link': p.customer_id, 'notif-target': focusedId === p.id }" @click="p.customer_id && emit('open-client', p.customer_id)">
              <td class="mk-cell-main"><button v-if="p.customer_id" type="button" class="mk-cell-link" @click.stop="emit('open-client', p.customer_id)">{{ p.customer_name }}</button><template v-else>{{ p.customer_name }}</template><span v-if="p.review_note" class="mk-muted mk-block">{{ p.review_note }}</span></td>
              <td v-if="isHead" data-label="Pemasar">{{ memberName(p.owner_id) }}</td>
              <td data-label="Jenis">{{ p.installment_label || paymentCategoryLabel(p.payment_category) }}</td>
              <td data-label="Kaveling">{{ p.lot?.lot_number || '-' }}</td>
              <td data-label="Tanggal transfer">{{ formatDate(p.transfer_date || p.submitted_at) }}</td>
              <td data-label="Nominal" class="num">{{ formatRupiah(p.amount) }}</td>
              <td data-label="Status"><StatusBadge :label="paymentStatusLabel(p.status)" :tone="paymentStatusTone(p.status)" /></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mk-muted">Admin yang memverifikasi. Hanya yang terkonfirmasi dihitung sebagai kas.</p>
    </template>

    <!-- Jadwal -->
    <template v-else>
      <div class="mk-grid">
        <StatCard label="Jatuh tempo ≤ 7 hari" :value="String(dueSoon.length)" clickable v-bind="picked(schedFilter === 'soon')" @open="schedFilter = 'soon'" />
        <StatCard label="Terlambat" :value="String(overdue.length)" :hint="formatRupiah(overdue.reduce((a, s) => a + Number(s.amount), 0))" clickable v-bind="picked(schedFilter === 'overdue')" @open="schedFilter = 'overdue'" />
        <StatCard label="Belum jatuh tempo" :value="String(scopedSchedules.filter((s) => s.status !== 'Paid' && !isLate(s)).length)" clickable v-bind="picked(schedFilter === 'open')" @open="schedFilter = 'open'" />
        <StatCard label="Lunas" :value="String(scopedSchedules.filter((s) => s.status === 'Paid').length)" clickable v-bind="picked(schedFilter === 'paid')" @open="schedFilter = 'paid'" />
        <StatCard v-if="!isHead" label="Semua" :value="String(scopedSchedules.length)" clickable v-bind="picked(schedFilter === 'all')" @open="schedFilter = 'all'" />
      </div>
      <div v-if="isHead" class="mk-chips" role="group" aria-label="Filter jadwal">
        <button v-for="opt in schedOptions" :key="opt.value" type="button" class="mk-chip" :aria-pressed="schedFilter === opt.value" @click="schedFilter = opt.value">{{ opt.label }}</button>
      </div>
      <StatusIllustration v-if="!visibleSchedules.length" variant="no-result" size="sm" title="Tidak ada jadwal" :description="search ? 'Coba kata kunci lain.' : 'Pilih filter lain.'" />
      <div v-else class="mk-table-wrap">
        <table class="mk-table mk-table--stack">
          <thead><tr><th>Klien</th><th v-if="isHead">Pemasar</th><th>Kaveling</th><th>Cicilan</th><th>Jatuh tempo</th><th class="num">Nominal</th><th>Status</th><th class="num">Denda</th></tr></thead>
          <tbody>
            <tr v-for="s in visibleSchedules" :key="s.id" :class="{ 'mk-row-link': s.customer_id }" @click="s.customer_id && emit('open-client', s.customer_id)">
              <td class="mk-cell-main"><button v-if="s.customer_id" type="button" class="mk-cell-link" @click.stop="emit('open-client', s.customer_id)">{{ s.customer_name }}</button><template v-else>{{ s.customer_name }}</template></td>
              <td v-if="isHead" data-label="Pemasar">{{ memberName(s.owner_id) }}</td>
              <td data-label="Kaveling">{{ s.lot?.lot_number || '-' }}</td>
              <td data-label="Cicilan">Ke-{{ s.installment_number }}{{ s.transaction?.months ? ` dari ${s.transaction.months}` : '' }}</td>
              <td data-label="Jatuh tempo">{{ s.due_date_official === false ? 'Mengikuti PPJB' : formatDate(s.due_date) }}<span v-if="isLate(s)" class="mk-danger-text mk-block">{{ daysLate(s) }} hari terlambat</span></td>
              <td data-label="Nominal" class="num">{{ formatRupiah(s.amount) }}</td>
              <td data-label="Status"><StatusBadge :label="scheduleStatusLabel(s.status, officialDue(s))" :tone="scheduleStatusTone(s.status, officialDue(s))" /></td>
              <td data-label="Denda" class="num">{{ s.penalty && !['Waived', 'Closed'].includes(s.penalty.status) ? formatRupiah(s.penalty.amount) : '-' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mk-muted">Jadwal dibuat saat Admin mengonfirmasi SPK.</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue';
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import { computed, onMounted, ref, watch } from 'vue'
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

const picked = (on: boolean) => (isHead.value ? {} : { 'aria-pressed': on, class: { 'is-selected': on } })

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
const schedFilter = ref<'all' | 'soon' | 'overdue' | 'open' | 'paid'>('all')
const today = todayIso()

const schedOptions = [
  { value: 'all' as const, label: 'Semua' },
  { value: 'soon' as const, label: 'Segera jatuh tempo' },
  { value: 'overdue' as const, label: 'Terlambat' },
  { value: 'open' as const, label: 'Belum jatuh tempo' },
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
const dueSoon = computed(() => scopedSchedules.value.filter((s) => s.status === 'Pending' && s.due_date_official !== false && s.due_date >= today && s.due_date <= soonLimit))
const overdue = computed(() => scopedSchedules.value.filter(isLate))
const visibleSchedules = computed(() => scheduleBase.value.filter(matchesSearch))
const scheduleBase = computed(() => {
  switch (schedFilter.value) {
    case 'soon': return dueSoon.value
    case 'overdue': return overdue.value
    case 'open': return scopedSchedules.value.filter((s) => s.status !== 'Paid' && !isLate(s))
    case 'paid': return scopedSchedules.value.filter((s) => s.status === 'Paid')
    default: return scopedSchedules.value
  }
})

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

/* Marketing: kolom filter aktif dan nominal sebagai angka kunci. */
.pl-marketing .mk-grid > .ui-stat.ui-stat.is-selected.is-selected { background: var(--green-50); box-shadow: inset 0 -3px 0 var(--poliland-green); }
.pl-marketing .mk-table td[data-label='Nominal'] { align-items: baseline; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.pl-marketing .mk-table td.mk-cell-main { font-size: 0.9375rem; }
</style>
