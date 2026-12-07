<script setup lang="ts">
import { DEFAULT_SPK_BOOKING_FEE } from '@/services/Finance/paymentService'
import { NOTARY_FEE } from '@/services/payment/paymentCalculator'
import { formatCurrency } from '@/utils/siteplan'
</script>

<template>
  <dl class="spk-fee-summary">
    <div>
      <dt>Tanda jadi wajib saat pengajuan SPK</dt>
      <dd class="spk-fee-amount">{{ formatCurrency(DEFAULT_SPK_BOOKING_FEE) }}</dd>
      <dd class="spk-fee-note">Terpisah dari uang muka. Uang muka atau pelunasan dibayar setelah SPK disetujui.</dd>
    </div>
    <div>
      <dt>Biaya notaris (ditanggung pembeli)</dt>
      <dd class="spk-fee-amount">{{ formatCurrency(NOTARY_FEE) }}</dd>
      <dd class="spk-fee-note">Di luar harga kaveling dan tidak ikut dalam transfer tanda jadi.</dd>
    </div>
  </dl>
</template>

<style scoped>
.spk-fee-summary { margin: 0; border: 1px solid var(--border-default); border-radius: 12px; background: var(--surface-primary); }
.spk-fee-summary > div { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px 12px; align-items: baseline; padding: 14px 12px; }
.spk-fee-summary > div + div { border-top: 1px solid var(--border-default); }
dt { color: var(--text-primary); font-size: 0.875rem; font-weight: 600; line-height: 1.4; }
dd { margin: 0; }
.spk-fee-amount { color: var(--poliland-green); font-size: 0.9375rem; font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.spk-fee-note { grid-column: 1 / -1; color: var(--text-secondary); font-size: 0.8125rem; line-height: 1.5; }
</style>
