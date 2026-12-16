<template>
  <section class="block">
    <SectionHeader title="Perlu ditindaklanjuti">
      <span v-if="!buyerDataLoading && actionTasks.length" class="block__meta">{{ actionTasks.length }} tugas</span>
    </SectionHeader>

    <div v-if="buyerDataLoading" class="skel-list" role="status" aria-label="Memuat tugas operasional">
      <Skeleton v-for="n in 3" :key="n" height="72px" border-radius="12px" />
    </div>

    <template v-else>
      <AppNotice v-if="buyerDataError || spkError" tone="error" title="Daftar tugas belum lengkap">
        <p>{{ buyerDataError || spkError }}</p>
        <AppButton size="small" @click="loadBuyerData()">Coba lagi</AppButton>
      </AppNotice>

      <div v-if="actionTasks.length" class="task-list">
        <ul class="rows">
          <li v-for="task in taskPager.items" :key="task.id">
            <button type="button" class="row" @click="openTask(task)">
              <span class="row__icon" :class="{ 'row__icon--danger': task.isLate, 'row__icon--gold': task.type === 'spk' }">
                <IonIcon :icon="task.type === 'spk' ? documentTextOutline : (task.isLate ? timeOutline : walletOutline)" aria-hidden="true" />
              </span>
              <span class="row__copy">
                <strong>{{ task.title }}</strong>
                <small>{{ task.detail }}</small>
                <small>{{ task.customerName }}</small>
                <StatusBadge v-if="task.isLate" class="row__badge" size="sm" tone="danger" label="Lewat 30 hari" />
              </span>
              <IonIcon class="row__chev" :icon="chevronForwardOutline" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <AppPagination v-model:page="taskPager.page" :total-pages="taskPager.totalPages" :total="taskPager.total" :page-size="taskPager.pageSize" scroll-to=".task-list" label="Halaman tugas" />
      </div>

      <EmptyState
        v-else-if="!buyerDataError && !spkError"
        kind="generic"
        compact
        title="Tidak ada tugas saat ini"
        description="Tugas baru muncul ketika ada pembayaran atau pengajuan SPK yang menunggu."
      />
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { IonIcon } from '@ionic/vue'
import { chevronForwardOutline, documentTextOutline, timeOutline, walletOutline } from 'ionicons/icons'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { usePagination } from '@/composables/usePagination'
import { formatCurrency } from '@/composables/useAdminBuyerData'
import { formatInstallmentRange } from '@/utils/installmentFormat'
import { useAdminDashboardContext } from './adminDashboardContext'

type ActionTask = {
  id: string
  type: 'payment' | 'spk'
  title: string
  detail: string
  customerName: string
  isLate: boolean
  targetId: number
}

const router = useRouter()
const { buyerDataLoading, buyerDataError, spkError, pendingSpks, pendingPayments, installmentInfo, loadBuyerData } = useAdminDashboardContext()

const LATE_AFTER_MS = 1000 * 60 * 60 * 24 * 30

function paymentTaskTitle(payment: any) {
  switch (payment.payment_category) {
    case 'Booking':
      return 'Verifikasi tanda jadi SPK'
    case 'Down Payment':
      return 'Verifikasi uang muka'
    case 'Installment': {
      const info = installmentInfo.value.get(Number(payment.id))
      const range = info ? formatInstallmentRange(info.numbers, info.total) : ''
      return range ? `Verifikasi ${range.charAt(0).toLowerCase()}${range.slice(1)}` : 'Verifikasi cicilan'
    }
    case 'Cash Purchase':
      return 'Verifikasi pelunasan tunai'
    default:
      return 'Verifikasi pembayaran lainnya'
  }
}

function lotLabel(customer: any, payment: any) {
  const lot = Array.isArray(payment.lots) ? payment.lots[0] : payment.lots
  const transaction = (customer.lot_transactions ?? []).find((item: any) => item.lot_id === payment.lot_id)
  const number = lot?.lot_number ?? transaction?.lots?.lot_number
  return number ? `Kaveling ${number}` : 'Kaveling belum tercatat'
}

const actionTasks = computed<ActionTask[]>(() => [
  ...pendingPayments.value.map(({ customer, payment }) => ({
    id: `payment-${payment.id}`,
    type: 'payment' as const,
    title: paymentTaskTitle(payment),
    detail: `${formatCurrency(Number(payment.amount ?? 0))} · ${lotLabel(customer, payment)}`,
    customerName: customer.full_name,
    isLate: new Date(payment.created_at ?? payment.payment_date).getTime() < Date.now() - LATE_AFTER_MS,
    targetId: Number(payment.id),
  })),
  ...pendingSpks.value.map((spk) => ({
    id: `spk-${spk.id}`,
    type: 'spk' as const,
    title: 'Proses pengajuan SPK',
    detail: `Kaveling ${spk.lot_number} · ${spk.spk_number}`,
    customerName: spk.customer_full_name,
    isLate: false,
    targetId: spk.id,
  })),
])
const taskPager = usePagination(actionTasks, { pageSize: 5 })

function openTask(task: ActionTask) {
  // nt memicu halaman tujuan yang masih tersimpan di tumpukan Ionic untuk membuka ulang targetnya.
  const nt = String(Date.now())
  if (task.type === 'spk') {
    void router.push({ path: '/admin/spk', query: { spkId: String(task.targetId), nt } })
    return
  }
  void router.push({ path: '/admin/keuangan', query: { tab: 'verification', status: 'pending', paymentId: String(task.targetId), nt } })
}
</script>

<style scoped src="./adminWidgets.css"></style>
