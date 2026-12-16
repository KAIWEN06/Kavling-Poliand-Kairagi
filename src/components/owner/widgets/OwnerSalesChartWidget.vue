<template>
  <div class="ow-block">
    <BarChart title="Penjualan per bulan" :subtitle="`${yearSummary.units} transaksi di ${year}`" orientation="vertical" :items="monthlySales" label-header="Bulan" value-header="Transaksi" show-values />
  </div>
</template>

<script setup lang="ts">
import BarChart from '@/components/marketing/shared/BarChart.vue'
import { useOwnerDashboardContext } from './ownerDashboardContext'

const { year, yearSummary, monthlySales } = useOwnerDashboardContext()
</script>

<style scoped>
.ow-block { padding: 24px 20px 0; }
</style>
