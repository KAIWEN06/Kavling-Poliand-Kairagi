<template>
  <section class="block">
    <SectionHeader title="Klien">
      <button type="button" class="see-all" @click="router.push({ name: 'AdminPembeli' })">Lihat semua</button>
    </SectionHeader>

    <div v-if="buyerDataLoading" role="status" aria-label="Memuat statistik pembeli">
      <Skeleton height="96px" border-radius="12px" />
    </div>
    <AppNotice v-else-if="buyerDataError" tone="error" title="Statistik belum dapat dimuat">
      <p>{{ buyerDataError }}</p>
      <AppButton size="small" @click="loadBuyerData()">Coba lagi</AppButton>
    </AppNotice>
    <template v-else>
      <div class="bar">
        <dl class="bar__cols">
          <div v-for="column in clientColumns" :key="column.label" class="bar__col">
            <dt>{{ column.label }}</dt>
            <dd class="bar__value">{{ column.value.toLocaleString('id-ID') }}</dd>
            <dd class="bar__note">{{ column.hint }}</dd>
          </div>
        </dl>
      </div>
      <p class="block__foot">{{ dashboardCustomers.length.toLocaleString('id-ID') }} klien terdaftar</p>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { useAdminDashboardContext } from './adminDashboardContext'

const router = useRouter()
const { buyerDataLoading, buyerDataError, dashboardCustomers, loadBuyerData } = useAdminDashboardContext()

const buyerStats = computed(() => ({
  prospects: dashboardCustomers.value.filter((customer) => !customer.lot_transactions?.some((transaction: any) => transaction.status === 'Sold') && !(customer.customer_notes?.length ?? 0) && !(customer.customer_interests?.length ?? 0)).length,
  buyers: dashboardCustomers.value.filter((customer) => customer.lot_transactions?.some((transaction: any) => transaction.status === 'Sold')).length,
  followUps: dashboardCustomers.value.filter((customer) => !customer.lot_transactions?.some((transaction: any) => transaction.status === 'Sold') && ((customer.customer_notes?.length ?? 0) > 0 || (customer.customer_interests?.length ?? 0) > 0)).length,
}))

const clientColumns = computed(() => [
  { label: 'Prospek aktif', hint: 'Belum membeli', value: buyerStats.value.prospects },
  { label: 'Pembeli', hint: 'Transaksi terjual', value: buyerStats.value.buyers },
  { label: 'Tindak lanjut', hint: 'Ada catatan atau minat', value: buyerStats.value.followUps },
])
</script>

<style scoped src="./adminWidgets.css"></style>
