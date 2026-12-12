<template>
  <section class="mk-section">
    <template v-if="loading">
      <SkeletonStatGrid :count="4" label="Memuat komisi" />
      <SkeletonRowList :rows="4" :fields="3" :badges="[3]" />
    </template>
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Komisi belum dapat dimuat" :on-action="() => load()" />

    <template v-else>
      <label v-if="isHead" class="mk-field">
        <span>Pemasar</span>
        <AppSelect v-model="marketingId" class="mk-input">
          <option value="">Semua pemasar</option>
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.full_name }}</option>
        </AppSelect>
      </label>

      <div class="mk-grid">
        <StatCard
          v-for="opt in STATUS_CARDS"
          :key="opt.value"
          :label="opt.label"
          :value="formatRupiahShort(total(byStatus(opt.value)))"
          :hint="`${byStatus(opt.value).length} komisi`"
          :accent="!isHead && opt.value === ''"
          :clickable="isHead"
          v-bind="isHead ? { 'aria-pressed': status === opt.value, class: { 'is-selected': status === opt.value } } : {}"
          @open="status = opt.value"
        />
      </div>

      <!-- Ringkasan per Marketing (Kepala Bagian) -->
      <div v-if="isHead" class="mk-table-wrap">
        <table class="mk-table mk-table--stack">
          <thead><tr><th>Pemasar</th><th class="num">Transaksi</th><th class="num">Total</th><th class="num">Menunggu</th><th class="num">Diproses</th><th class="num">Dibayarkan</th></tr></thead>
          <tbody>
            <tr v-for="m in memberPager.items" :key="m.id">
              <td class="mk-cell-main">{{ m.full_name }}</td>
              <td data-label="Transaksi" class="num">{{ m.count }}</td>
              <td data-label="Total" class="num">{{ formatRupiah(m.total) }}</td>
              <td data-label="Menunggu" class="num">{{ formatRupiah(m.pending) }}</td>
              <td data-label="Diproses" class="num">{{ formatRupiah(m.approved) }}</td>
              <td data-label="Dibayarkan" class="num">{{ formatRupiah(m.paid) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <AppPagination v-if="isHead" v-model:page="memberPager.page" :total-pages="memberPager.totalPages" :total="memberPager.total" :page-size="memberPager.pageSize" label="Halaman ringkasan pemasar" />

      <SectionHeader title="Riwayat" />
      <label v-if="rows.length" class="mk-field">
        <span>Cari</span>
        <input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Klien, kaveling, atau pemasar" />
      </label>
      <StatusIllustration v-if="!rows.length" variant="empty-transaction" size="sm" title="Belum ada komisi" description="Muncul setelah SPK klien disetujui." />
      <StatusIllustration v-else-if="!shownRows.length" variant="no-result" size="sm" title="Komisi tidak ditemukan" description="Coba kata kunci atau pilihan lain." />
      <div v-else class="mk-table-wrap">
        <table class="mk-table mk-table--stack mk-compact mk-com">
          <thead><tr><th>Klien / kaveling</th><th v-if="isHead">Pemasar</th><th>Jenis</th><th class="num">Dasar hitung</th><th class="num">Tarif</th><th class="num">Komisi</th><th>Status</th><th>Jadwal cair</th><th>Dibayar</th><th>Bukti</th></tr></thead>
          <tbody>
            <tr v-for="r in pager.items" :id="`notif-commission-${r.id}`" :key="r.id" :class="{ 'notif-target': focusedId === r.id }">
              <td class="mk-cell-main">{{ r.customer_name }}<span class="mk-muted mk-block">{{ r.lot?.lot_number || '-' }}</span></td>
              <td v-if="isHead" class="mk-com-owner" data-label="Pemasar">{{ memberName(r.marketing_id) }}</td>
              <td data-label="Jenis">{{ r.commission_type === 'Booking Fee' ? 'Tanda jadi' : 'Penjualan' }}</td>
              <td data-label="Dasar hitung" class="num" :class="{ 'is-empty': r.commission_rate == null }">{{ formatRupiah(r.base_amount) }}</td>
              <td data-label="Tarif" class="num">{{ r.commission_rate != null ? `${Number(r.commission_rate)}%` : 'Nominal tetap' }}</td>
              <td data-label="Komisi" class="num">{{ formatRupiah(r.commission_amount) }}</td>
              <td data-label="Status"><StatusBadge :label="commissionStatusLabel(r.status)" :tone="commissionStatusTone(r.status)" /></td>
              <td data-label="Jadwal cair" :class="{ 'is-empty': r.paid_at || releaseLabel(r) === '-' }">{{ releaseLabel(r) }}</td>
              <td data-label="Dibayar" :class="{ 'is-empty': !r.paid_at }">{{ r.paid_at ? formatDate(r.paid_at) : '-' }}</td>
              <td data-label="Bukti" :class="{ 'is-empty': !r.proof_path && !r.bank_reference && !r.payout_note }">
                <button v-if="r.proof_path" type="button" class="mk-proof" @click="openProof(r)">Lihat bukti</button>
                <span v-else>-</span>
                <span v-if="r.bank_reference" class="mk-muted mk-block">Ref. {{ r.bank_reference }}</span>
                <span v-if="r.payout_note" class="mk-muted mk-block">{{ r.payout_note }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman riwayat komisi" />
      <p class="mk-muted">Komisi tanda jadi bisa cair setelah SPK disetujui. Komisi penjualan klien tunai: cair 7 hari setelah tanda tangan AJB. Klien cicilan: 7 hari setelah pembayaran mencapai 50% dari total harga, di luar tanda jadi.</p>
    </template>
    <DocumentViewerModal
      :open="viewing !== null"
      :url="viewUrl"
      :file-name="viewing ? `Bukti-komisi-${viewing.lot?.lot_number ?? viewing.id}.${viewing.proof_path?.split('.').pop() ?? 'jpg'}` : ''"
      :subtitle="viewing ? `${viewing.customer_name}, ${formatRupiah(viewing.commission_amount)}` : ''"
      :loading="viewLoading"
      :error="viewError"
      can-retry
      @close="viewing = null"
      @retry="viewing && openProof(viewing)"
    />
  </section>
</template>

<script setup lang="ts">
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonStatGrid from '@/components/ui/skeletons/SkeletonStatGrid.vue'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import { usePagination } from '@/composables/usePagination'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import StatCard from '@/components/ui/StatCard.vue'
import DocumentViewerModal from '@/components/ui/DocumentViewerModal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useRowFocus } from '@/composables/useRowFocus'
import { getCommissionProofUrl } from '@/services/Admin/spkReviewService'
import { getTeamMembers, listCommissions, type TeamMember } from '@/services/marketing/marketingCrmService'
import { commissionStatusLabel, commissionStatusTone, formatDate, formatRupiah, formatRupiahShort } from '@/utils/marketingStatus'

const props = defineProps<{ role: 'marketing' | 'head'; focusId?: number; focusStamp?: string }>()
const { focusedId, focusRow } = useRowFocus()
const isHead = computed(() => props.role === 'head')

const all = ref<any[]>([])
const members = ref<TeamMember[]>([])
const loading = ref(true)
const loaded = ref(false)
const error = ref('')

const marketingId = ref('')
const status = ref<'' | 'Pending' | 'Processing' | 'Paid'>('')
const STATUS_CARDS = [
  { value: '' as const, label: 'Total' },
  { value: 'Pending' as const, label: 'Menunggu' },
  { value: 'Processing' as const, label: 'Diproses' },
  { value: 'Paid' as const, label: 'Dibayarkan' },
]
const rows = computed(() => all.value.filter((r) => r.status !== 'Cancelled' && (!marketingId.value || r.marketing_id === marketingId.value)))
/* 'Eligible' dan 'Processing' sama-sama dibaca sebagai Diproses. */
const byStatus = (value: typeof status.value) =>
  rows.value.filter((r) => !value || (r.status === 'Eligible' ? 'Processing' : r.status) === value)
const search = ref('')
const shownRows = computed(() => {
  const q = search.value.toLowerCase()
  const list = byStatus(status.value)
  if (!q) return list
  return list.filter((r) => [r.customer_name, r.lot?.lot_number, memberName(r.marketing_id)].filter(Boolean).join(' ').toLowerCase().includes(q))
})
const pager = usePagination(shownRows, { pageSize: 5, resetOn: [search, status, marketingId] })
const total = (list: any[]) => list.reduce((a, r) => a + Number(r.commission_amount || 0), 0)
const perMember = computed(() => members.value.filter((m) => !marketingId.value || m.id === marketingId.value).map((m) => {
  const mine = rows.value.filter((r) => r.marketing_id === m.id)
  return {
    id: m.id,
    full_name: m.full_name,
    count: new Set(mine.map((r) => r.transaction_id)).size,
    total: total(mine),
    pending: total(mine.filter((r) => r.status === 'Pending')),
    approved: total(mine.filter((r) => r.status === 'Eligible' || r.status === 'Processing')),
    paid: total(mine.filter((r) => r.status === 'Paid')),
  }
}).sort((a, b) => b.total - a.total))
const memberPager = usePagination(perMember, { pageSize: 5 })

const viewing = ref<any | null>(null)
const viewUrl = ref('')
const viewLoading = ref(false)
const viewError = ref('')
async function openProof(row: any) {
  viewing.value = row
  viewUrl.value = ''
  viewError.value = ''
  viewLoading.value = true
  try {
    const url = await getCommissionProofUrl(row.proof_path)
    if (viewing.value === row) viewUrl.value = url
  } catch (cause) {
    // Storage menjawab "Object not found" untuk file yang hilang maupun yang tidak boleh diakses.
    const missing = cause instanceof Error && /not found/i.test(cause.message)
    if (viewing.value === row) viewError.value = missing ? 'File bukti tidak ditemukan. Hubungi admin.' : 'Bukti belum bisa dibuka. Coba lagi.'
  } finally {
    if (viewing.value === row) viewLoading.value = false
  }
}

function releaseLabel(row: any) {
  if (row.release_date) return formatDate(row.release_date)
  if (row.status !== 'Pending') return '-'
  if (row.commission_type === 'Booking Fee') return 'Menunggu tanda jadi'
  return row.transaction?.payment_type === 'Cash' ? 'Menunggu AJB' : 'Menunggu 50%'
}

function memberName(id: string) {
  return members.value.find((m) => m.id === id)?.full_name ?? '-'
}

async function load({ silent = false }: LoadOptions = {}) {
  if (!loaded.value) loading.value = true
  error.value = ''
  try {
    const [comm, team] = await Promise.all([listCommissions(), getTeamMembers()])
    all.value = comm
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
  if (!id || !rows.value.some((r) => r.id === id)) return
  search.value = ''
  status.value = ''
  marketingId.value = ''
  await nextTick()
  pager.setPage(Math.floor(shownRows.value.findIndex((row) => row.id === id) / pager.pageSize) + 1)
  await focusRow(id, `notif-commission-${id}`)
}
onMounted(() => load().then(applyFocus))
watch(() => props.focusStamp, () => void load().then(applyFocus))
defineExpose({ reload: load })

useRealtimeRefresh(
  ['marketing_commissions', 'lot_transactions', 'spk_requests', 'profiles'],
  () => load({ silent: true }),
)

</script>

<style scoped>
.mk-block { display: block; margin-top: 2px; }
.mk-proof { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 600; text-decoration: underline; cursor: pointer; touch-action: manipulation; }
.mk-proof:active { transform: scale(0.96); }

/* Marketing: nominal komisi jadi angka kunci tiap baris. */
.pl-marketing .mk-table td[data-label='Komisi'] { align-items: baseline; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.pl-marketing .mk-table td.mk-cell-main { font-size: 0.9375rem; }

/* Di ponsel: klien dan komisi, jenis dan status, dasar hitungan, lalu jadwal dan bukti. */
@media (max-width: 719px) {
  .mk-com.mk-table--stack tr { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'name name amount' 'type type status' 'rate base base' 'date date date' 'proof proof proof' 'owner owner owner'; }
  .mk-com td[data-label='Komisi'] { grid-area: amount; justify-self: end; }
  .mk-com td[data-label='Jenis'] { grid-area: type; color: var(--text-primary); }
  .mk-com td[data-label='Status'] { grid-area: status; justify-self: end; }
  .mk-com td[data-label='Tarif'] { grid-area: rate; }
  .mk-com td[data-label='Dasar hitung'] { grid-area: base; }
  .mk-com td[data-label='Jadwal cair'], .mk-com td[data-label='Dibayar'] { grid-area: date; }
  .mk-com td[data-label='Bukti'] { grid-area: proof; }
  .mk-com td.mk-com-owner { grid-area: owner; }
  .mk-com.mk-table--stack td[data-label='Dasar hitung']::before { content: 'dari '; }
  .mk-com.mk-table--stack td[data-label='Jadwal cair']::before { content: 'Cair: '; }
  .mk-com.mk-table--stack td[data-label='Dibayar']::before { content: 'Dibayar '; }
  .mk-com.mk-table--stack td.mk-com-owner::before { content: 'Pemasar: '; }
}
</style>
