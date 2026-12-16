<template>
  <Reveal :order="2">
    <section aria-labelledby="purchase-title">
      <AppNotice v-if="purchaseError" tone="error" title="Data pembelian belum dapat dimuat">
        <p>{{ purchaseError }}</p>
        <AppButton size="small" @click="loadPurchase()">Coba lagi</AppButton>
      </AppNotice>

      <div v-else-if="!overview" class="card">
        <h2 id="purchase-title" class="sr-only">Status pembelian</h2>
        <EmptyState
          kind="lots"
          title="Belum ada pembelian kaveling"
          description="Setelah Anda memesan kaveling, ringkasan pembelian dan jadwal pembayaran muncul di sini."
        >
          <AppButton @click="goTo('/client/kavling')">Lihat kaveling</AppButton>
        </EmptyState>
      </div>

      <div v-else class="hero">
        <div class="hero__top">
          <div class="hero__lot">
            <h2 id="purchase-title" class="hero__title t-figure">{{ overview.lotLabel }}</h2>
            <span class="hero__meta">
              <span v-if="overview.area">{{ overview.area }} m²</span>
              <span>{{ schemeLabel }}</span>
              <span>Dipesan {{ formatDay(overview.bookingDate) }}</span>
            </span>
          </div>
          <StatusBadge :tone="transactionBadge.tone" :label="transactionBadge.label" />
        </div>

        <div class="hero__money">
          <div>
            <small>Total dibayar</small>
            <strong class="t-figure">{{ formatRupiah(overview.paidTotal) }}</strong>
          </div>
          <div>
            <small>Sisa pembayaran</small>
            <strong class="t-figure hero__remaining">{{ formatRupiah(remaining) }}</strong>
          </div>
        </div>

        <div
          class="hero__bar"
          role="progressbar"
          aria-label="Progres pembayaran"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="progressPercent"
        >
          <span class="hero__fill" :style="{ transform: `translateX(${progressPercent - 100}%)` }"></span>
        </div>

        <div class="hero__foot">
          <span v-if="overview.finalPrice > 0 && remaining === 0" class="t-num">100% terbayar</span>
          <span v-else class="t-num">{{ progressPercent }}% dari {{ formatRupiah(overview.finalPrice) }}</span>
          <span v-if="overview.schedules.length" class="t-num">{{ paidInstallments }} dari {{ overview.schedules.length }} lunas</span>
        </div>

        <div class="hero__actions">
          <StatusBadge :tone="paymentStateBadge.tone" :label="paymentStateBadge.label" />
          <span v-if="overview.pendingCount" class="hero__note">{{ overview.pendingCount }} pembayaran menunggu verifikasi Admin</span>
          <button type="button" class="hero__link" @click="openPayments()">
            Lihat pembayaran <IonIcon :icon="chevronForward" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue'
import { chevronForward } from 'ionicons/icons'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import Reveal from '@/components/ui/Reveal.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { useClientDashboardContext } from './clientDashboardContext'
import { formatDay, formatRupiah } from './clientDashboardFormat'

const {
  overview, remaining, progressPercent, paidInstallments, schemeLabel,
  transactionBadge, paymentStateBadge, purchaseError, loadPurchase, openPayments, goTo,
} = useClientDashboardContext()
</script>

<style scoped src="./clientWidgets.css"></style>
