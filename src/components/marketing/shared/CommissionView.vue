<template>
  <section class="mk-section">
    <template v-if="loading">
      <SkeletonStatGrid :count="4" label="Memuat komisi" />
      <SkeletonRowList :rows="4" :fields="3" :badges="[3]" />
    </template>
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Komisi belum dapat dimuat" :on-action="() => load()" />

    <template v-else>
      <div class="mk-grid">
        <StatCard label="Total" :value="formatRupiahShort(total(rows))" :hint="`${rows.length} komisi`" accent />
        <StatCard label="Menunggu" :value="formatRupiahShort(total(rows.filter((r) => r.status === 'Pending')))" />
        <StatCard label="Diproses" :value="formatRupiahShort(total(rows.filter((r) => r.status === 'Eligible' || r.status === 'Processing')))" />
        <StatCard label="Dibayarkan" :value="formatRupiahShort(total(rows.filter((r) => r.status === 'Paid')))" />
      </div>

      <!-- Ringkasan per Marketing (Kepala Bagian) -->
      <div v-if="isHead" class="mk-table-wrap">
        <table class="mk-table mk-table--stack">
          <thead><tr><th>Pemasar</th><th class="num">Transaksi</th><th class="num">Total</th><th class="num">Menunggu</th><th class="num">Disetujui</th><th class="num">Dibayarkan</th></tr></thead>
          <tbody>
            <tr v-for="m in perMember" :key="m.id">
              <td class="mk-cell-main">{{ m.full_name }}</td>
              <td data-label="Transaksi" class="num">{{ m.count }}</td>
              <td data-label="Total" class="num">{{ formatRupiah(m.total) }}</td>
              <td data-label="Menunggu" class="num">{{ formatRupiah(m.pending) }}</td>
              <td data-label="Disetujui" class="num">{{ formatRupiah(m.approved) }}</td>
              <td data-label="Dibayarkan" class="num">{{ formatRupiah(m.paid) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 v-if="isHead" class="mk-subhead">Riwayat</h2>
      <SectionHeader v-else title="Riwayat" />
      <template v-if="rows.length">
      <label class="mk-field mk-narrow">
        <span>Cari</span>
        <input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Klien, kaveling, atau pemasar" />
      </label>
      </template>
      <StatusIllustration v-if="!rows.length" variant="empty-transaction" size="sm" title="Belum ada komisi" description="Muncul setelah SPK klien disetujui." />
      <StatusIllustration v-else-if="!shownRows.length" variant="no-result" size="sm" title="Komisi tidak ditemukan" description="Coba kata kunci lain." />
      <div v-else class="mk-table-wrap">
        <table class="mk-table mk-table--stack">
          <thead><tr><th>Klien / kaveling</th><th v-if="isHead">Pemasar</th><th>Jenis</th><th class="num">Dasar hitung</th><th class="num">Tarif</th><th class="num">Komisi</th><th>Status</th><th>Jadwal cair</th><th>Dibayar</th><th>Bukti</th></tr></thead>
          <tbody>
            <tr v-for="r in shownRows" :id="`notif-commission-${r.id}`" :key="r.id" :class="{ 'notif-target': focusedId === r.id }">
              <td class="mk-cell-main">{{ r.customer_name }}<span class="mk-muted mk-block">{{ r.lot?.lot_number || '-' }}</span></td>
              <td v-if="isHead" data-label="Pemasar">{{ memberName(r.marketing_id) }}</td>
              <td data-label="Jenis">{{ r.commission_type === 'Booking Fee' ? 'Tanda jadi' : 'Penjualan' }}</td>
              <td data-label="Dasar hitung" class="num">{{ formatRupiah(r.base_amount) }}</td>
              <td data-label="Tarif" class="num">{{ r.commission_rate != null ? `${Number(r.commission_rate)}%` : 'Nominal tetap' }}</td>
              <td data-label="Komisi" class="num">{{ formatRupiah(r.commission_amount) }}</td>
              <td data-label="Status"><StatusBadge :label="commissionStatusLabel(r.status)" :tone="commissionStatusTone(r.status)" /></td>
              <td data-label="Jadwal cair">{{ releaseLabel(r) }}</td>
              <td data-label="Dibayar">{{ r.paid_at ? formatDate(r.paid_at) : '-' }}</td>
              <td data-label="Bukti">
                <button v-if="r.proof_path" type="button" class="mk-proof" :disabled="openingId === r.id" @click="openProof(r)">Lihat bukti</button>
                <span v-else>-</span>
                <span v-if="r.bank_reference" class="mk-muted mk-block">Ref. {{ r.bank_reference }}</span>
                <span v-if="r.payout_note" class="mk-muted mk-block">{{ r.payout_note }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="mk-muted">Komisi tanda jadi bisa cair setelah SPK disetujui. Komisi penjualan klien tunai: cair 7 hari setelah tanda tangan AJB. Klien cicilan: 7 hari setelah pembayaran mencapai 50% dari total harga, di luar tanda jadi.</p>
      <p v-if="proofError" class="mk-muted" role="alert">{{ proofError }}</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonStatGrid from '@/components/ui/skeletons/SkeletonStatGrid.vue'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import { computed, onMounted, ref, watch } from 'vue'
import StatCard from '@/components/ui/StatCard.vue'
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

const rows = computed(() => all.value.filter((r) => r.status !== 'Cancelled'))
const search = ref('')
const shownRows = computed(() => {
  const q = search.value.toLowerCase()
  if (!q) return rows.value
  return rows.value.filter((r) => [r.customer_name, r.lot?.lot_number, memberName(r.marketing_id)].filter(Boolean).join(' ').toLowerCase().includes(q))
})
const total = (list: any[]) => list.reduce((a, r) => a + Number(r.commission_amount || 0), 0)
const perMember = computed(() => members.value.map((m) => {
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

const openingId = ref<number | null>(null)
const proofError = ref('')
async function openProof(row: any) {
  openingId.value = row.id
  proofError.value = ''
  try {
    window.open(await getCommissionProofUrl(row.proof_path), '_blank', 'noopener')
  } catch (cause) {
    proofError.value = cause instanceof Error ? cause.message : 'Bukti transfer tidak dapat dibuka.'
  } finally {
    openingId.value = null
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
.mk-subhead { margin: 4px 0 0; font-size: 1rem; }
.mk-proof { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 600; text-decoration: underline; cursor: pointer; touch-action: manipulation; }
.mk-proof:active { transform: scale(0.96); }
.mk-proof:disabled { opacity: 0.6; }

/* Marketing: nominal komisi jadi angka kunci tiap baris. */
.pl-marketing .mk-table td[data-label='Komisi'] { align-items: baseline; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.125rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.pl-marketing .mk-table td.mk-cell-main { font-size: 0.9375rem; }
</style>
