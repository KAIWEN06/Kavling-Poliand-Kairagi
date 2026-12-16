<template>
  <Reveal v-if="overview && overview.schedules.length" :order="3">
    <button
      v-if="nextSchedule"
      type="button"
      class="card next"
      :class="{ 'next--late': isOverdue(nextSchedule) }"
      @click="openPayments()"
    >
      <span class="next__label">Pembayaran berikutnya</span>
      <strong class="next__date t-figure">{{ nextSchedule.dueDate ? formatDay(nextSchedule.dueDate) : 'Mengikuti PPJB' }}</strong>
      <span class="next__row">
        <span class="t-num">{{ formatInstallmentRange([nextSchedule.installmentNumber], overview?.schedules.length) }} · {{ formatRupiah(nextSchedule.amount) }}</span>
        <StatusBadge size="sm" :tone="isOverdue(nextSchedule) ? 'danger' : 'warning'" :label="isOverdue(nextSchedule) ? 'Terlambat' : 'Belum dibayar'" />
      </span>
    </button>
    <div v-else class="card next next--done">
      <span class="next__label">Pembayaran berikutnya</span>
      <strong class="next__date t-figure">Semua cicilan lunas</strong>
    </div>
  </Reveal>
</template>

<script setup lang="ts">
import Reveal from '@/components/ui/Reveal.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatInstallmentRange } from '@/utils/installmentFormat'
import { isOverdue } from '@/utils/purchaseSelection'
import { useClientDashboardContext } from './clientDashboardContext'
import { formatDay, formatRupiah } from './clientDashboardFormat'

const { overview, nextSchedule, openPayments } = useClientDashboardContext()
</script>

<style scoped src="./clientWidgets.css"></style>
