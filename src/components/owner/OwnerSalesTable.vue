<template>
  <div class="mk-table-wrap">
    <table class="mk-table mk-table--duo">
      <thead>
        <tr><th scope="col">Pembeli</th><th scope="col" class="num">Total tagihan</th></tr>
      </thead>
      <tbody>
        <tr v-if="!rows.length"><td colspan="2" class="mk-muted">{{ emptyText }}</td></tr>
        <tr v-for="sale in rows" :key="sale.id" class="mk-row-link" @click="open(sale.customerId)">
          <td>
            <button type="button" class="mk-row-open" :aria-label="`Lihat detail ${sale.customerName}`" @click.stop="open(sale.customerId)">{{ sale.customerName }}<span aria-hidden="true">›</span></button>
            <small>Kaveling {{ sale.lotNumber }}</small>
            <small>{{ formatDate(sale.date) }}</small>
            <StatusBadge size="sm" :tone="isSettled(sale) ? 'success' : 'gold'" :label="isSettled(sale) ? 'Lunas' : 'Belum lunas'" />
          </td>
          <td class="num">
            <strong>{{ formatRupiah(sale.contractValue) }}</strong>
            <small v-if="sale.remaining > 0">Sisa {{ formatRupiah(sale.remaining) }}</small>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { useIonRouter } from '@ionic/vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import { formatDate, formatRupiah } from '@/utils/marketingStatus'
import { isSettled, type OwnerSale } from '@/utils/ownerReport'

defineProps<{ rows: OwnerSale[]; emptyText: string }>()

const router = useIonRouter()
const open = (customerId: number) => router.push(`/owner/data/pembeli/${customerId}`)
</script>
