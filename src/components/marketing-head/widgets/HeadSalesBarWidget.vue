<template>
  <Reveal :order="2">
    <section class="hd-bar" aria-label="Penjualan pada periode">
      <button type="button" @click="go('/kepala-marketing/spk')">
        <strong>{{ s.spk_approved }}</strong><span>SPK terkonfirmasi</span>
      </button>
      <button type="button" @click="go('/kepala-marketing/laporan', { tab: 'sales' })">
        <strong>{{ s.units_sold }}</strong><span>Kaveling terjual</span>
      </button>
      <button type="button" @click="go('/kepala-marketing/komisi')">
        <strong>{{ formatRupiahShort(s.commission_total) }}</strong><span>Komisi tim</span>
      </button>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import Reveal from '@/components/ui/Reveal.vue'
import { formatRupiahShort } from '@/utils/marketingStatus'
import { useHeadDashboardContext } from './headDashboardContext'

const { s, go } = useHeadDashboardContext()
</script>

<style scoped src="./headWidgets.css"></style>
