<template>
  <section class="ow-block" aria-label="Keuangan">
    <SectionHeader :title="`Keuangan ${year}`" />
    <div class="mk-grid">
      <StatCard label="Uang masuk" :value="cashIn === null ? '–' : formatRupiahShort(cashIn)" :hint="cashError || 'sudah diverifikasi'" clickable @open="go('/owner/penjualan', { tab: 'payments' })" />
      <StatCard label="Total tagihan" :value="formatRupiahShort(yearSummary.contractValue)" clickable @open="go('/owner/penjualan')" />
      <StatCard label="Sisa tagihan" :value="formatRupiahShort(outstanding)" hint="semua tahun" clickable @open="go('/owner/penjualan', { tab: 'payments' })" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { financialLedgerService } from '@/services/Finance/financialLedgerService'
import { summarizeCashflow } from '@/utils/financialCashflow'
import { formatRupiahShort } from '@/utils/marketingStatus'
import { useOwnerDashboardContext } from './ownerDashboardContext'

const { year, yearRange, yearSummary, outstanding, refreshTick, go } = useOwnerDashboardContext()

// Riwayat uang hanya diambil di sini, jadi hanya jalan bila widget ini dirender untuk role yang diizinkan.
const cashIn = ref<number | null>(null)
const cashError = ref('')
async function loadCash() {
  try {
    const entries = await financialLedgerService.listBetween(yearRange.from, yearRange.to)
    cashIn.value = summarizeCashflow(entries).grossIncome
    cashError.value = ''
  } catch (cause) {
    console.error('[Beranda Owner] Riwayat uang gagal dimuat:', cause)
    if (cashIn.value === null) cashError.value = 'Belum dapat dimuat. Tarik layar untuk mencoba lagi.'
  }
}

onMounted(() => void loadCash())
watch(refreshTick, () => void loadCash())
useRealtimeRefresh(['payments', 'lot_transactions'], loadCash)
</script>

<style scoped>
.ow-block { padding: 24px 20px 0; }
</style>
