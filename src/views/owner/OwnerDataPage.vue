<template>
  <MarketingPageLayout title="Data pembeli" tab-variant="owner" show-back back-route="/owner/lainnya" @refresh="load()">
    <Reveal :order="1">
      <div class="mk-section">
        <label class="mk-field">
          <span>Cari</span>
          <input v-model="search" class="mk-input" type="search" enterkeyhint="search" placeholder="Nama, kota, atau nomor kaveling" />
        </label>
        <div v-choice-group class="mk-chips" role="radiogroup" aria-label="Saring pembeli">
          <button type="button" class="mk-chip" role="radio" :aria-checked="!pendingOnly" @click="pendingOnly = false">Semua</button>
          <button type="button" class="mk-chip" role="radio" :aria-checked="pendingOnly" @click="pendingOnly = true">SPK menunggu</button>
        </div>
      </div>
    </Reveal>

    <div v-if="loading && !loaded" class="mk-section" role="status" aria-label="Memuat data pembeli">
      <Skeleton v-for="n in 5" :key="n" height="76px" border-radius="14px" />
    </div>
    <StatusIllustration v-else-if="error && !loaded" :variant="resolveErrorVariant(error)" title="Data pembeli belum dapat dimuat" :on-action="() => load()" />

    <Reveal v-else :order="2">
      <div class="mk-section">
        <div class="mk-table-wrap">
          <table class="mk-table mk-table--duo">
            <thead><tr><th scope="col">Pembeli</th><th scope="col" class="num">Kaveling</th></tr></thead>
            <tbody>
              <tr v-if="!pager.items.length">
                <td colspan="2" class="mk-muted">{{ emptyText }}</td>
              </tr>
              <tr v-for="buyer in pager.items" :key="buyer.id" class="mk-row-link" @click="open(buyer.id)">
                <td>
                  <button type="button" class="mk-row-open" :aria-label="`Lihat detail ${buyer.name}`" @click.stop="open(buyer.id)">{{ buyer.name }}<span aria-hidden="true">›</span></button>
                  <small>{{ buyer.city }}</small>
                  <small v-if="buyer.contact">{{ buyer.contact }}</small>
                  <template v-if="buyer.spk">
                    <small>{{ purchasePlanLabel(buyer.spk.payment_method, buyer.spk.months) }}</small>
                    <StatusBadge size="sm" :tone="spkTone(buyer.spk.status)" :label="`SPK ${spkLabel(buyer.spk.status).toLocaleLowerCase('id-ID')}`" />
                  </template>
                </td>
                <td class="num">
                  <div v-for="sale in buyer.sales" :key="sale.id">
                    <strong>{{ sale.lotNumber }}</strong>
                    <StatusBadge size="sm" :tone="sale.status === 'Sold' ? 'danger' : 'gold'" :label="sale.status === 'Sold' ? 'Lunas' : 'Dipesan'" />
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <AppPagination :page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman pembeli" @update:page="pager.setPage" />
      </div>
    </Reveal>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { computed, ref, watch } from 'vue'
import { useIonRouter } from '@ionic/vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import AppPagination from '@/components/ui/AppPagination.vue'
import Reveal from '@/components/ui/Reveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { useOwnerData } from '@/composables/useOwnerData'
import { useOwnRouteQuery } from '@/composables/useOwnRouteQuery'
import { usePagination } from '@/composables/usePagination'
import { spkLabel, spkTone } from '@/utils/marketingStatus'
import { isPendingSpk, purchasePlanLabel, type OwnerSale } from '@/utils/ownerReport'

const router = useIonRouter()
const query = useOwnRouteQuery()
const { clients, sales, loading, loaded, error, load } = useOwnerData()
const search = ref('')
const pendingOnly = ref(query.value.spk === 'menunggu')
watch(query, () => (pendingOnly.value = query.value.spk === 'menunggu'))
const open = (id: number) => router.push(`/owner/data/pembeli/${id}`)

/* Yang sudah membeli atau mengajukan SPK; calon pembeli lain adalah urusan pemasaran. */
const buyers = computed(() => {
  const salesByBuyer = new Map<number, OwnerSale[]>()
  sales.value.forEach((sale) => salesByBuyer.set(sale.customerId, [...(salesByBuyer.get(sale.customerId) ?? []), sale]))
  return clients.value
    .filter((client) => salesByBuyer.has(Number(client.id)) || client.spks?.length)
    .map((client) => {
      const id = Number(client.id)
      return {
        id,
        name: client.full_name || 'Tanpa nama',
        city: client.city_name || 'Kota belum diisi',
        contact: client.phone || client.email || '',
        /* SPK yang masih menunggu lebih penting daripada yang terbaru. */
        spk: client.spks?.find((item) => isPendingSpk(item.status)) ?? client.spks?.[0],
        sales: salesByBuyer.get(id) ?? [],
      }
    })
})
const rows = computed(() => {
  const needle = search.value.trim().toLocaleLowerCase('id-ID')
  return buyers.value.filter(
    (buyer) =>
      (!pendingOnly.value || isPendingSpk(buyer.spk?.status)) &&
      (!needle ||
        `${buyer.name} ${buyer.city} ${buyer.contact} ${buyer.sales.map((sale) => sale.lotNumber).join(' ')}`.toLocaleLowerCase('id-ID').includes(needle)),
  )
})
const emptyText = computed(() => {
  if (search.value.trim()) return 'Tidak ada pembeli yang cocok. Coba kata lain.'
  return pendingOnly.value ? 'Tidak ada SPK yang menunggu keputusan Admin.' : 'Belum ada pembeli.'
})
const pager = usePagination(rows, { pageSize: 10, resetOn: [search, pendingOnly] })
</script>
