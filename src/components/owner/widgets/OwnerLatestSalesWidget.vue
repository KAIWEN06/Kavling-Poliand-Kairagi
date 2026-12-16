<template>
  <section class="ow-block" aria-label="Penjualan terbaru">
    <SectionHeader title="Penjualan terbaru">
      <button type="button" class="mk-link" @click="go('/owner/penjualan')">Lihat semua</button>
    </SectionHeader>
    <OwnerSalesTable :rows="latestSales" empty-text="Belum ada penjualan. Transaksi baru akan muncul di sini." />
  </section>
</template>

<script setup lang="ts">
import OwnerSalesTable from '@/components/owner/OwnerSalesTable.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useOwnerDashboardContext } from './ownerDashboardContext'

const { latestSales, go } = useOwnerDashboardContext()
</script>

<style scoped>
.ow-block { padding: 24px 20px 0; }
.mk-link { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.mk-link:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
</style>
