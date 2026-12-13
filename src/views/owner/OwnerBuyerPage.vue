<template>
  <MarketingPageLayout title="Detail pembeli" tab-variant="owner" show-back back-route="/owner/data/pembeli" @refresh="load()">
    <div v-if="loading && !detail" class="mk-section" role="status" aria-label="Memuat detail pembeli">
      <Skeleton height="180px" border-radius="14px" />
      <Skeleton height="260px" border-radius="14px" />
    </div>
    <StatusIllustration v-else-if="error && !detail" :variant="resolveErrorVariant(error)" title="Detail pembeli belum dapat dimuat" :on-action="() => load()" />

    <template v-else-if="detail">
      <Reveal :order="1">
        <section class="mk-section" aria-labelledby="ob-buyer">
          <div class="mk-section-head"><div><h2 id="ob-buyer">{{ detail.customer.full_name || 'Tanpa nama' }}</h2></div></div>
          <dl class="ob-list">
            <div v-for="row in profile" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
          </dl>
        </section>
      </Reveal>

      <Reveal :order="2">
        <section class="mk-section" aria-labelledby="ob-spk">
          <div class="mk-section-head"><div><h2 id="ob-spk">SPK yang diajukan</h2></div></div>
          <p v-if="!orders.length" class="mk-muted">Belum ada SPK untuk pembeli ini.</p>
          <article v-for="order in orders" :key="order.id" class="ob-order">
            <header>
              <div>
                <h3>{{ order.lot }}</h3>
                <p>{{ order.meta }}</p>
              </div>
              <StatusBadge size="sm" :tone="spkTone(order.status)" :label="spkLabel(order.status)" />
            </header>
            <dl class="ob-bar">
              <div><dt>Cara bayar</dt><dd>{{ order.method }}</dd></div>
              <div><dt>Total tagihan</dt><dd>{{ formatRupiah(order.total) }}</dd></div>
            </dl>
            <dl class="ob-list">
              <div v-for="row in order.plan" :key="row.label"><dt>{{ row.label }}</dt><dd>{{ row.value }}</dd></div>
            </dl>
            <AppNotice v-if="order.status === 'Rejected'" tone="error" title="Alasan penolakan">
              <p>{{ order.rejectionReason || 'Tidak dicantumkan' }}</p>
            </AppNotice>
          </article>
        </section>
      </Reveal>

      <Reveal v-if="transactions.length" :order="3">
        <section class="mk-section" aria-labelledby="ob-paid">
          <div class="mk-section-head"><div><h2 id="ob-paid">Pembayaran berjalan</h2></div></div>
          <article v-for="tx in transactions" :key="tx.id" class="ob-order">
            <header>
              <div><h3>Kaveling {{ tx.lot?.lot_number || '-' }}</h3></div>
              <StatusBadge size="sm" :tone="tx.balance.remaining <= 0 ? 'success' : 'gold'" :label="tx.balance.remaining <= 0 ? 'Lunas' : 'Belum lunas'" />
            </header>
            <dl class="ob-bar">
              <div><dt>Total tagihan</dt><dd>{{ formatRupiah(tx.balance.obligation) }}</dd></div>
              <div><dt>Sudah dibayar</dt><dd>{{ formatRupiah(tx.balance.principalPaid) }}</dd></div>
              <div><dt>Sisa tagihan</dt><dd>{{ formatRupiah(tx.balance.remaining) }}</dd></div>
            </dl>
          </article>
        </section>
      </Reveal>
    </template>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import Reveal from '@/components/ui/Reveal.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { getClientDetail, type ClientDetail } from '@/services/marketing/marketingCrmService'
import { formatDate, formatRupiah, paymentStatusLabel, spkLabel, spkTone } from '@/utils/marketingStatus'
import { purchasePlanLabel } from '@/utils/ownerReport'

/* Dibaca sekali: Ionic menyimpan halaman ini saat rute lain dibuka. */
const customerId = Number(useRoute().params.id)
const detail = ref<ClientDetail | null>(null)
const loading = ref(true)
const error = ref('')

async function load({ silent = false }: LoadOptions = {}) {
  if (!silent) {
    loading.value = true
    error.value = ''
  }
  try {
    detail.value = await getClientDetail(customerId)
    error.value = ''
  } catch (cause) {
    console.error('[Detail Pembeli Owner] Gagal dimuat:', cause)
    if (!silent) error.value = cause instanceof Error ? cause.message : 'Data belum dapat dimuat.'
  } finally {
    loading.value = false
  }
}
onMounted(() => void load())
useRealtimeRefresh(['spk_requests', 'payments', 'lot_transactions'], () => load({ silent: true }))

const profile = computed(() => {
  const customer = detail.value?.customer
  if (!customer) return []
  const address =
    [customer.street_address, customer.village_name, customer.district_name, customer.city_name, customer.province_name]
      .filter(Boolean)
      .join(', ') || customer.address
  return [
    { label: 'Telepon', value: customer.phone },
    { label: 'WhatsApp', value: customer.whatsapp_phone },
    { label: 'Email', value: customer.email },
    { label: 'Alamat', value: address },
    { label: 'Pemasar', value: detail.value?.marketing?.full_name || 'Tanpa pemasar' },
  ].map((row) => ({ label: row.label, value: row.value || 'Belum diisi' }))
})

const orders = computed(() =>
  (detail.value?.spks ?? []).map((spk) => {
    const installment = spk.payment_method === 'Installment'
    const fee = detail.value?.payments.find(
      (payment) => Number(payment.spk_request_id) === Number(spk.id) && payment.payment_category === 'Booking',
    )
    const block = Array.isArray(spk.lot?.blocks) ? spk.lot.blocks[0] : spk.lot?.blocks
    const plan = [
      { label: 'Harga kaveling', value: formatRupiah(spk.lot_price_snapshot) },
      ...(installment
        ? [
            { label: 'Uang muka', value: formatRupiah(spk.down_payment_snapshot ?? spk.down_payment_amount) },
            { label: 'Angsuran per bulan', value: spk.monthly_payment ? formatRupiah(spk.monthly_payment) : 'Belum diatur' },
            { label: 'Margin', value: spk.margin_percent_snapshot == null ? 'Belum diatur' : `${Number(spk.margin_percent_snapshot).toLocaleString('id-ID')}%` },
          ]
        : []),
      {
        label: 'Tanda jadi',
        value: `${formatRupiah(spk.booking_fee_snapshot)} · ${fee ? paymentStatusLabel(fee.status) : 'Belum ada pembayaran'}`,
      },
      ...(spk.notes ? [{ label: 'Catatan pengajuan', value: spk.notes }] : []),
      ...(spk.admin_note ? [{ label: 'Catatan Admin', value: spk.admin_note }] : []),
    ]
    return {
      id: spk.id,
      status: spk.status as string,
      lot: [`Kaveling ${spk.lot?.lot_number || '-'}`, block?.name || block?.code].filter(Boolean).join(' · '),
      meta: `${spk.spk_number} · ${formatDate(spk.submitted_at)}`,
      method: purchasePlanLabel(spk.payment_method, spk.months),
      total: spk.total_payment_snapshot ?? spk.lot_price_snapshot,
      rejectionReason: spk.rejection_reason as string | null,
      plan,
    }
  }),
)

const transactions = computed(() => (detail.value?.transactions ?? []).filter((tx) => tx.status !== 'Cancelled'))
</script>

<style scoped>
.ob-list { margin: 0; }
.ob-list div { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 12px; padding: 10px 0; border-top: 1px solid var(--border-default); font-size: var(--text-sm); }
.ob-list div:first-child { border-top: 0; }
.ob-list dt { color: var(--text-secondary); }
.ob-list dd { margin: 0; font-weight: 600; text-align: right; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }

.ob-order { display: grid; gap: 12px; padding: 14px; border: 1px solid var(--border-default); border-radius: 12px; }
.ob-order header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.ob-order h3 { margin: 0; font-size: var(--text-md); font-weight: 700; }
.ob-order header p { margin: 2px 0 0; color: var(--text-secondary); font-size: var(--text-xs); overflow-wrap: anywhere; }

/* Dua angka kunci dalam satu bar: nilai di atas label. */
.ob-bar { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; border: 1px solid var(--border-default); border-radius: 12px; }
.ob-bar div { display: flex; flex-direction: column-reverse; justify-content: flex-end; gap: 3px; padding: 10px 12px; }
.ob-bar div + div { border-left: 1px solid var(--border-default); }
.ob-bar dt { color: var(--text-secondary); font-size: var(--text-xs); }
.ob-bar dd { margin: 0; color: var(--poliland-green); font-family: var(--font-display); font-size: 1.0625rem; font-weight: 650; line-height: 1.25; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
</style>
