<template>
  <section class="block">
    <SectionHeader title="Aktivitas terkini" />

    <div class="date-filter">
      <label class="date-filter__field">
        <span class="sr-only">Pilih tanggal aktivitas</span>
        <DateField clearable v-model="selectedActivityDate" />
      </label>
      <button v-if="selectedActivityDate" type="button" class="see-all" @click="selectedActivityDate = ''">
        Hapus filter
      </button>
    </div>

    <div v-if="buyerDataLoading" class="skel-list" role="status" aria-label="Memuat aktivitas">
      <Skeleton v-for="n in 4" :key="n" height="72px" border-radius="12px" />
    </div>
    <AppNotice v-else-if="buyerDataError" tone="error" title="Aktivitas belum dapat dimuat">
      <p>{{ buyerDataError }}</p>
      <AppButton size="small" @click="loadBuyerData()">Coba lagi</AppButton>
    </AppNotice>
    <div v-else-if="filteredActivities.length" class="activity-list">
      <ul class="rows">
        <li v-for="activity in activityPager.items" :key="activity.id">
          <button type="button" class="row" @click="openActivity(activity)">
            <span class="row__icon" :class="`row__icon--${activity.tone}`">
              <IonIcon :icon="activity.icon" aria-hidden="true" />
            </span>
            <span class="row__copy">
              <strong>{{ activity.label }}</strong>
              <small>{{ activity.detail }}</small>
              <time :datetime="activity.date">{{ formatActivityDate(activity.date) }}</time>
            </span>
            <IonIcon class="row__chev" :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </li>
      </ul>
      <AppPagination v-model:page="activityPager.page" :total-pages="activityPager.totalPages" :total="activityPager.total" :page-size="activityPager.pageSize" scroll-to=".activity-list" label="Halaman aktivitas terkini" />
    </div>
    <EmptyState
      v-else
      kind="notifications"
      compact
      :title="selectedActivityDate ? 'Tidak ada aktivitas pada tanggal ini' : 'Belum ada aktivitas'"
      :description="selectedActivityDate ? 'Pilih tanggal lain untuk melihat aktivitas.' : 'Aktivitas pembeli dan pembayaran akan muncul di sini.'"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { IonIcon } from '@ionic/vue'
import { checkmarkCircleOutline, chevronForwardOutline, peopleOutline, walletOutline } from 'ionicons/icons'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import DateField from '@/components/ui/DateField.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { usePagination } from '@/composables/usePagination'
import { formatCurrency } from '@/composables/useAdminBuyerData'
import { useAdminDashboardContext } from './adminDashboardContext'

const router = useRouter()
const { buyerDataLoading, buyerDataError, dashboardCustomers, loadBuyerData } = useAdminDashboardContext()

const selectedActivityDate = ref('')

const recentActivities = computed(() => {
  const activities = dashboardCustomers.value.flatMap((customer) => {
    const customerActivities = [{
      id: `customer-${customer.id}`,
      label: 'Pelanggan baru ditambahkan',
      detail: customer.full_name,
      date: customer.created_at,
      icon: peopleOutline,
      tone: 'green',
      route: `/admin/pembeli/${customer.id}`,
    }]

    const paymentActivities = (customer.payments ?? []).map((payment: any) => ({
      id: `payment-${payment.id}`,
      label: 'Pembayaran diterima',
      detail: `${customer.full_name} · ${formatCurrency(Number(payment.amount ?? 0))}`,
      date: payment.payment_date ?? payment.created_at,
      icon: walletOutline,
      tone: 'gold',
      route: '/admin/keuangan',
    }))

    const transactionActivities = (customer.lot_transactions ?? []).map((transaction: any) => ({
      id: `transaction-${transaction.id}`,
      label: transaction.status === 'Sold' ? 'Kaveling terjual' : 'Status kaveling diperbarui',
      detail: `${customer.full_name} · ${transaction.lots?.lot_number ?? `Kaveling #${transaction.lot_id}`}`,
      date: transaction.sold_date ?? transaction.created_at,
      icon: checkmarkCircleOutline,
      tone: transaction.status === 'Sold' ? 'green' : 'gold',
      route: '/admin/keuangan',
    }))

    return [...customerActivities, ...paymentActivities, ...transactionActivities]
  })

  return activities
    .filter((activity) => activity.date)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
})

const filteredActivities = computed(() => {
  if (!selectedActivityDate.value) return recentActivities.value
  return recentActivities.value.filter((activity) => activity.date.slice(0, 10) === selectedActivityDate.value)
})
const activityPager = usePagination(filteredActivities, { pageSize: 4, resetOn: selectedActivityDate })

function openActivity(activity: { route: string }) {
  void router.push(activity.route)
}

function formatActivityDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
}
</script>

<style scoped src="./adminWidgets.css"></style>
