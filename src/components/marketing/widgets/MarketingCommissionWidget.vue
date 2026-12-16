<template>
  <button type="button" class="commission" aria-label="Lihat detail komisi" @click="goTo('/marketing/komisi')">
    <span>
      <strong>{{ formatRupiahShort(Number(s.commission_total ?? 0)) }}</strong>
      <small>Komisi bulan ini</small>
    </span>
    <span>
      <strong>{{ formatRupiahShort(s.commission_pending) }}</strong>
      <small>Menunggu</small>
    </span>
    <span>
      <strong>{{ formatRupiahShort(s.commission_paid) }}</strong>
      <small>Dibayarkan</small>
    </span>
  </button>
</template>

<script setup lang="ts">
import { formatRupiahShort } from '@/utils/marketingStatus'
import { useMarketingDashboardContext } from './marketingDashboardContext'

const { s, goTo } = useMarketingDashboardContext()
</script>

<style scoped src="./marketingWidgets.css"></style>
