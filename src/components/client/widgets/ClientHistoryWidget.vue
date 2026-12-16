<template>
  <Reveal :order="5">
    <section aria-label="Riwayat pembayaran">
      <SectionHeader title="Riwayat pembayaran">
        <button type="button" class="link" @click="openPayments(recentPayments[0]?.id)">Lihat semua</button>
      </SectionHeader>

      <ul v-if="recentPayments.length" class="list">
        <li v-for="payment in recentPayments" :key="payment.id" class="pay">
          <span class="pay__copy">
            <strong>{{ payment.installmentNumbers.length ? formatInstallmentRange(payment.installmentNumbers, overview?.schedules.length) : payment.category }}</strong>
            <small class="t-num">{{ formatDay(payment.date) }} · {{ payment.method }}</small>
          </span>
          <span class="pay__side">
            <strong class="t-num">{{ formatRupiah(payment.amount) }}</strong>
            <StatusBadge size="sm" :tone="paymentTone(payment.status)" :label="paymentLabel(payment.status)" />
          </span>
        </li>
      </ul>

      <EmptyState
        v-else
        kind="payments"
        compact
        title="Belum ada pembayaran"
        description="Pembayaran yang Anda kirim akan tercatat di sini setelah diverifikasi Admin."
      >
        <AppButton size="small" @click="openPayments()">Buka halaman pembayaran</AppButton>
      </EmptyState>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import AppButton from '@/components/ui/AppButton.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatInstallmentRange } from '@/utils/installmentFormat'
import { useClientDashboardContext } from './clientDashboardContext'
import { formatDay, formatRupiah, paymentLabel, paymentTone } from './clientDashboardFormat'

const { overview, recentPayments, openPayments } = useClientDashboardContext()
</script>

<style scoped src="./clientWidgets.css"></style>
