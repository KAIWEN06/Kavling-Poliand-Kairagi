<template>
  <MarketingPageLayout title="Klien" tab-variant="head" :show-back="fromLink" back-route="/beranda-kepala-marketing" @refresh="list?.reload()">
    <ClientListView
      ref="list"
      role="head"
      :sender-name="profileName"
      :initial-filters="initialFilters"
      @open="(id) => router.push(`/kepala-marketing/clients/${id}`)"
    />
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { onIonViewWillEnter, useIonRouter } from '@ionic/vue'
import { useOwnRouteQuery } from '@/composables/useOwnRouteQuery'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import ClientListView from '@/components/marketing/shared/ClientListView.vue'
import { getStaffProfile } from '@/services/marketing/marketingCrmService'

const query = useOwnRouteQuery()
const router = useIonRouter()
const list = ref<InstanceType<typeof ClientListView> | null>(null)
const profileName = ref('')

const q = (key: string) => {
  const value = query.value[key]
  return typeof value === 'string' ? value : null
}
/* Datang dari tautan ringkasan: sediakan jalan kembali ke halaman asal. */
const fromLink = computed(() => Boolean(q('marketing') || q('crm') || q('city')))
const initialFilters = computed(() => ({
  crmStatus: q('crm'),
  marketingId: q('marketing'),
  from: q('from'),
  to: q('to'),
  city: q('city'),
  province: q('province'),
}))

/* Halaman tersimpan di tumpukan Ionic: muat ulang saat kembali, karena data bisa berubah selama berpindah halaman. */
let entered = false
onIonViewWillEnter(() => {
  if (entered) void list.value?.reload()
  entered = true
})

onMounted(async () => {
  try { profileName.value = (await getStaffProfile()).full_name } catch { /* nama pengirim WA opsional */ }
})
</script>
