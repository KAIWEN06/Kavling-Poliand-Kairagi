<script setup lang="ts">
// Asal angka tagihan satu transaksi, urut seperti hitungannya.
import { computed } from 'vue'
import { formatRupiah } from '@/utils/marketingStatus'

const props = defineProps<{ price: number; total: number; paid: number; remaining: number }>()
const margin = computed(() => props.total - props.price)
</script>

<template>
  <details class="bill">
    <summary>Asal angka tagihan</summary>
    <dl>
      <div><dt>Harga kaveling</dt><dd>{{ formatRupiah(price) }}</dd></div>
      <div v-if="margin"><dt>Margin cicilan</dt><dd>+ {{ formatRupiah(margin) }}</dd></div>
      <div class="bill-sum"><dt>Total tagihan</dt><dd>{{ formatRupiah(total) }}</dd></div>
      <div><dt>Sudah dibayar</dt><dd>- {{ formatRupiah(paid) }}</dd></div>
      <div class="bill-sum"><dt>Sisa tagihan</dt><dd>{{ formatRupiah(remaining) }}</dd></div>
    </dl>
    <p>Tanda jadi dibayar terpisah dan tidak mengurangi tagihan.</p>
  </details>
</template>

<style scoped>
.bill { border-top: 1px solid var(--border-default); font-size: var(--text-sm); }
summary { display: flex; min-height: 44px; align-items: center; color: var(--poliland-green); font-weight: 700; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
summary:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
dl { margin: 0; }
dl div { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; }
dt { color: var(--text-secondary); }
dd { margin: 0; color: var(--text-primary); font-variant-numeric: lining-nums tabular-nums; text-align: right; }
.bill-sum { border-top: 1px solid var(--border-default); }
.bill-sum dt, .bill-sum dd { color: var(--text-primary); font-weight: 700; }
p { margin: 4px 0 8px; color: var(--text-secondary); font-size: var(--text-xs); }
</style>
