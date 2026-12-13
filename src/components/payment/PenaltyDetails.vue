<script setup lang="ts">
// Rincian denda cicilan, dipakai halaman Klien dan Admin supaya angkanya dijelaskan sama.
import { computed } from 'vue'
import { formatRupiah } from '@/utils/installmentFormat'
import type { PenaltyRow } from '@/utils/penalty'

const props = defineProps<{ rows: PenaltyRow[]; audience: 'client' | 'admin' }>()

const sum = (state: PenaltyRow['state']) => props.rows.filter((row) => row.state === state).reduce((total, row) => total + row.amount, 0)
const unpaid = computed(() => sum('unpaid'))
const estimate = computed(() => sum('estimate'))

const stateLabel = { estimate: 'Menunggu pembayaran dan verifikasi', unpaid: 'Belum dibayar', paid: 'Sudah dibayar', waived: 'Dihapuskan' }

function day(value: string) {
  return value
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
    : '-'
}
</script>

<template>
  <section v-if="rows.length" class="penalty" aria-label="Denda keterlambatan">
    <h3>Denda keterlambatan</h3>
    <dl v-if="unpaid || estimate" class="penalty-totals">
      <div v-if="unpaid"><dt>Belum dibayar</dt><dd>{{ formatRupiah(unpaid) }}</dd></div>
      <div v-if="estimate"><dt>Ditambahkan saat membayar</dt><dd>{{ formatRupiah(estimate) }}</dd></div>
    </dl>
    <ul>
      <li v-for="row in rows" :key="row.key">
        <div class="penalty-line">
          <strong>Cicilan ke-{{ row.installmentNumber }}</strong>
          <strong>{{ formatRupiah(row.amount) }}</strong>
        </div>
        <span>Jatuh tempo {{ day(row.dueDate) }}, {{ row.state === 'estimate' ? 'dihitung sampai' : 'ditransfer' }} {{ day(row.paidDate) }}</span>
        <span>{{ row.days }} hari &times; Rp20.000 = {{ formatRupiah(row.days * 20000) }}<template v-if="row.days * 20000 > row.amount">, dibatasi {{ formatRupiah(row.amount) }}</template></span>
        <span class="penalty-state">{{ stateLabel[row.state] }}</span>
      </li>
    </ul>
    <p>Denda Rp20.000 per hari setelah jatuh tempo, paling banyak Rp1.800.000 per cicilan. Hari dihitung sampai tanggal transfer di bukti bayar, bukan tanggal verifikasi.</p>
    <p v-if="audience === 'client'">Denda dibayar sekaligus saat Anda membayar cicilan yang terlambat: transfer nominal cicilan ditambah dendanya.</p>
    <p v-else>Denda dibayar sekaligus dengan cicilan yang terlambat, dan tercatat terpisah di buku kas.</p>
  </section>
</template>

<style scoped>
.penalty { display: grid; gap: 10px; margin: 0; padding: 14px; border: 1px solid var(--border-default); border-radius: var(--radius-card, 14px); background: var(--surface-primary); color: var(--text-primary); font-family: var(--font-ui); }
.penalty h3 { margin: 0; font-size: 0.9375rem; font-weight: 700; color: var(--text-primary); }
.penalty-totals { display: flex; flex-wrap: wrap; gap: 8px 24px; margin: 0; }
.penalty-totals dt { color: var(--text-secondary); font-size: 0.75rem; }
.penalty-totals dd { margin: 0; font-family: var(--font-display); font-size: 1.375rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.penalty ul { display: grid; margin: 0; padding: 0; list-style: none; }
.penalty li { display: grid; gap: 3px; padding: 10px 0; border-top: 1px solid var(--border-default); font-size: 0.8125rem; line-height: 1.45; }
.penalty li span { color: var(--text-secondary); }
.penalty-line { display: flex; justify-content: space-between; gap: 12px; font-variant-numeric: tabular-nums; }
.penalty li .penalty-state { color: var(--text-primary); font-weight: 600; font-size: 0.75rem; }
.penalty p { margin: 0; color: var(--text-secondary); font-size: 0.75rem; line-height: 1.5; }
</style>
