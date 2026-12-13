<template>
  <section class="mk-section">
    <div v-choice-group class="mk-chips spk-bar" role="radiogroup" aria-label="Filter status SPK">
      <button v-for="opt in statusOptions" :key="opt.value" type="button" class="mk-chip" role="radio" :aria-checked="status === opt.value" @click="status = opt.value">
        {{ opt.label }} <span class="spk-count">{{ count(opt.value) }}</span>
      </button>
    </div>
    <div class="mk-filters">
      <label v-if="isHead" class="mk-field">
        <span>Pemasar</span>
        <AppSelect v-model="marketingId" class="mk-input">
          <option value="">Semua pemasar</option>
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.full_name }}</option>
        </AppSelect>
      </label>
      <label class="mk-field"><span>Cari</span><input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Klien, nomor SPK, kaveling" /></label>
    </div>

    <SkeletonRowList v-if="loading" :rows="5" :fields="3" :badges="[3]" label="Memuat pengajuan SPK" />
    <StatusIllustration
      v-else-if="error"
      :variant="resolveErrorVariant(error)"
      title="Pengajuan SPK belum dapat dimuat"
      :on-action="() => load()"
    />
    <StatusIllustration
      v-else-if="!filtered.length"
      :variant="rows.length ? 'no-result' : 'empty-document'"
      :title="rows.length ? 'Tidak ada yang cocok' : 'Belum ada pengajuan'"
      :description="rows.length ? 'Ubah pencarian atau filter status.' : isHead ? 'Pengajuan SPK klien muncul di sini.' : 'Mulai dari kaveling yang tersedia untuk klien Anda.'"
      :action-label="!rows.length && !isHead ? 'Lihat kaveling' : undefined"
      :on-action="!rows.length && !isHead ? () => emit('browse') : undefined"
    />

    <div v-else class="mk-table-wrap">
      <table class="mk-table mk-table--stack mk-compact mk-spk">
        <thead>
          <tr>
            <th>Klien</th><th v-if="isHead">Pemasar</th><th>Kaveling</th><th>Diajukan</th>
            <th v-if="!isHead" class="num">Nominal SPK</th><th>Status SPK</th><th>Tahapan proses</th><th>Tanda jadi</th><th v-if="!isHead">Pembayaran klien</th><th>Catatan Admin</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in pager.items" :id="`notif-spk-${row.id}`" :key="row.id" :class="{ 'mk-row-link': row.customer_id, 'notif-target': focusedId === row.id }" @click="row.customer_id && emit('open-client', row.customer_id)">
            <td class="mk-cell-main">
              <button v-if="row.customer_id" type="button" class="mk-cell-link" @click.stop="emit('open-client', row.customer_id)">{{ row.customer_name }}</button>
              <template v-else>{{ row.customer_name }}</template>
              <span class="mk-muted mk-block"><CopyCode :value="row.spk_number" /><template v-if="!isHead"> · {{ row.submission_source }}</template></span>
            </td>
            <td v-if="isHead" class="mk-spk-owner" data-label="Pemasar"><MarketingLink :id="row.owner_id" :name="memberName(row.owner_id)" /></td>
            <td data-label="Kaveling">{{ row.lot?.lot_number || '-' }}</td>
            <td data-label="Diajukan">{{ formatDate(row.submitted_at) }}</td>
            <td v-if="!isHead" data-label="Nominal SPK" class="num">{{ formatRupiah(row.booking_fee_snapshot) }}</td>
            <td data-label="Status SPK"><StatusBadge :label="spkLabel(row.status)" :tone="spkTone(row.status)" /></td>
            <td data-label="Tahapan proses" :class="{ 'is-empty': !spkStage(row.status, row.notary_status) }">
              <StatusBadge v-if="spkStage(row.status, row.notary_status)" :label="SPK_STAGE_LABEL[spkStage(row.status, row.notary_status)!]" :tone="SPK_STAGE_TONE[spkStage(row.status, row.notary_status)!]" />
              <span v-else class="mk-muted">-</span>
            </td>
            <td data-label="Tanda jadi">
              <StatusBadge v-if="row.booking_payment_status" :label="paymentStatusLabel(row.booking_payment_status)" :tone="paymentStatusTone(row.booking_payment_status)" />
              <span v-else class="mk-muted">Belum ada</span>
            </td>
            <td v-if="!isHead" data-label="Pembayaran klien" :class="{ 'is-empty': !row.progress }">
              <span v-if="row.progress" class="spk-progress">
                <strong>{{ row.progress.percent }}%</strong>
                <progress :value="row.progress.percent" max="100" :aria-label="`Terbayar ${row.progress.percent}%`" />
                <span class="mk-muted">{{ formatRupiah(row.progress.paid) }} dari {{ formatRupiah(row.progress.due) }}</span>
              </span>
              <span v-else class="mk-muted">-</span>
            </td>
            <td data-label="Catatan Admin" :class="{ 'is-empty': row.status !== 'Rejected' && !row.admin_note }">
              <template v-if="row.status === 'Rejected'"><span class="mk-danger-text">{{ row.rejection_reason || 'Ditolak tanpa alasan' }}</span></template>
              <template v-else>{{ row.admin_note || '-' }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <AppPagination v-if="!loading && !error" v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman daftar SPK" />
    <p v-if="!isHead" class="mk-muted">SPK dikonfirmasi atau ditolak oleh Admin.</p>
  </section>
</template>

<script setup lang="ts">
import MarketingLink from '@/components/ui/MarketingLink.vue'
import { vChoiceGroup } from '@/directives/choiceGroup'
import CopyCode from '@/components/ui/CopyCode.vue'
import AppSelect from '@/components/ui/AppSelect.vue';
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import AppPagination from '@/components/ui/AppPagination.vue'
import { usePagination } from '@/composables/usePagination'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useRowFocus } from '@/composables/useRowFocus'
import { getTeamMembers, listSpkRequests, type TeamMember } from '@/services/marketing/marketingCrmService'
import { formatDate, formatRupiah, paymentStatusLabel, paymentStatusTone, spkLabel, spkTone } from '@/utils/marketingStatus'
import { sortByRunningStage, spkStage, SPK_STAGE_LABEL } from '@/utils/spkStage'

const props = defineProps<{ role: 'marketing' | 'head'; focusId?: number; focusStamp?: string }>()
const { focusedId, focusRow } = useRowFocus()
const emit = defineEmits<{ 'open-client': [id: number]; browse: [] }>()
const isHead = computed(() => props.role === 'head')

const rows = ref<any[]>([])
const members = ref<TeamMember[]>([])
const loading = ref(true)
const loaded = ref(false)
const error = ref('')
const status = ref<'all' | 'pending' | 'approved' | 'rejected'>('all')
const search = ref('')
const marketingId = ref('')

const SPK_STAGE_TONE = { running: 'gold', 'not-started': 'neutral', done: 'success' } as const

const statusOptions = [
  { value: 'all' as const, label: 'Semua' },
  { value: 'pending' as const, label: 'Menunggu' },
  { value: 'approved' as const, label: 'Terkonfirmasi' },
  { value: 'rejected' as const, label: 'Ditolak' },
]

function matchStatus(row: any, value: typeof status.value) {
  if (value === 'all') return true
  if (value === 'pending') return row.status === 'Submitted' || row.status === 'Under Review'
  if (value === 'approved') return row.status === 'Approved'
  return row.status === 'Rejected'
}
const base = computed(() => rows.value.filter((row) => {
  if (marketingId.value && row.owner_id !== marketingId.value) return false
  const q = search.value.toLowerCase()
  if (q && ![row.customer_name, row.spk_number, row.lot?.lot_number].filter(Boolean).join(' ').toLowerCase().includes(q)) return false
  return true
}))
const filtered = computed(() => {
  const matches = base.value.filter((row) => matchStatus(row, status.value))
  return status.value === 'all' ? sortByRunningStage(matches, (row) => [row.status, row.notary_status]) : matches
})
const pager = usePagination(filtered, { pageSize: 5, resetOn: [status, search, marketingId] })
function count(value: typeof status.value) {
  return base.value.filter((row) => matchStatus(row, value)).length
}
function memberName(id: string | null) {
  return members.value.find((m) => m.id === id)?.full_name ?? '-'
}

async function load({ silent = false }: LoadOptions = {}) {
  if (!loaded.value) loading.value = true
  error.value = ''
  try {
    const [spks, team] = await Promise.all([listSpkRequests(), getTeamMembers()])
    // Hanya SPK yang dapat diatribusikan ke tim Marketing (RLS sudah membatasi baris).
    rows.value = spks.filter((row) => row.owner_id && team.some((m) => m.id === row.owner_id))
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
  if (!id || !rows.value.some((row) => row.id === id)) return
  status.value = 'all'
  search.value = ''
  marketingId.value = ''
  await nextTick()
  pager.setPage(Math.floor(filtered.value.findIndex((row) => row.id === id) / pager.pageSize) + 1)
  await focusRow(id, `notif-spk-${id}`)
}
onMounted(() => load().then(applyFocus))
watch(() => props.focusStamp, () => void load().then(applyFocus))
defineExpose({ reload: load })

useRealtimeRefresh(
  ['spk_requests', 'spk_process_steps', 'payments', 'customers', 'profiles'],
  () => load({ silent: true }),
)

</script>

<style scoped>
.mk-block { display: block; margin-top: 2px; }
.spk-progress { display: inline-grid; gap: 4px; min-width: 140px; font-variant-numeric: tabular-nums; }
.spk-progress progress { width: 100%; height: 6px; overflow: hidden; border: 0; border-radius: 999px; background: var(--green-50); appearance: none; }
.spk-progress progress::-webkit-progress-bar { background: var(--green-50); }
.spk-progress progress::-webkit-progress-value { background: var(--poliland-green); }
.spk-progress progress::-moz-progress-bar { background: var(--poliland-green); }

/* Bar angka seperti beranda, nilai di atas label. */
.spk-bar { gap: 0; padding: 4px; border: 1px solid var(--border-default); border-radius: 12px; box-shadow: var(--shadow-sm); }
.spk-bar .mk-chip.mk-chip { display: flex; flex: 1 0 76px; flex-direction: column-reverse; align-items: center; justify-content: flex-end; gap: 2px; min-height: 58px; padding: 8px 4px; border: 0; border-radius: 9px; font-size: 0.75rem; line-height: 1.3; }
.spk-bar .mk-chip + .mk-chip { box-shadow: -1px 0 0 var(--border-default); }
.spk-bar .mk-chip.mk-chip[aria-checked='true'] { background: var(--green-50); color: var(--poliland-green); box-shadow: inset 0 -3px 0 var(--poliland-green); }
.spk-bar .mk-chip:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
.spk-bar .spk-count { color: var(--poliland-green); font-family: var(--font-display); font-size: 1.25rem; font-weight: 650; line-height: 1.1; font-variant-numeric: tabular-nums; }

/* Di ponsel: klien dan nominal, kaveling dan status, lalu tahapan dan pembayaran. */
@media (max-width: 719px) {
  .mk-spk.mk-table--stack tr { grid-template-columns: auto minmax(0, 1fr) auto; grid-template-areas: 'name name amount' 'lot date status' 'stage stage stage' 'booking booking booking' 'progress progress progress' 'note note note' 'owner owner owner'; }
  .mk-spk td[data-label='Nominal SPK'] { grid-area: amount; justify-self: end; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; }
  .mk-spk td[data-label='Kaveling'] { grid-area: lot; }
  .mk-spk td[data-label='Diajukan'] { grid-area: date; }
  .mk-spk td[data-label='Status SPK'] { grid-area: status; justify-self: end; }
  .mk-spk td[data-label='Tahapan proses'] { grid-area: stage; }
  .mk-spk td[data-label='Tanda jadi'] { grid-area: booking; }
  .mk-spk td[data-label='Pembayaran klien'] { grid-area: progress; }
  .mk-spk td[data-label='Catatan Admin'] { grid-area: note; }
  .mk-spk td.mk-spk-owner { grid-area: owner; }
  .mk-spk .spk-progress { display: grid; min-width: 0; margin-top: 4px; }
  .mk-spk.mk-table--stack td[data-label='Kaveling']::before { content: 'Kaveling '; }
  .mk-spk.mk-table--stack td[data-label='Diajukan']::before { content: '· '; }
  .mk-spk.mk-table--stack td[data-label='Tahapan proses']::before { content: 'Proses '; margin-right: 4px; }
  .mk-spk.mk-table--stack td[data-label='Tanda jadi']::before { content: 'Tanda jadi '; margin-right: 4px; }
  .mk-spk.mk-table--stack td[data-label='Catatan Admin']::before { content: 'Catatan: '; }
  .mk-spk.mk-table--stack td.mk-spk-owner::before { content: 'Pemasar: '; }
}
</style>
