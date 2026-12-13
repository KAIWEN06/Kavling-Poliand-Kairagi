<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmarkOutline, copyOutline } from 'ionicons/icons'
import { useToast } from '@/composables/useToast'
import { DEFAULT_SPK_BOOKING_FEE } from '@/services/Finance/paymentService'
import { formatCurrency } from '@/utils/siteplan'

/** reused: tanda jadi lama dipakai lagi, jadi tidak ada yang ditransfer. */
defineProps<{ reused?: boolean }>()

const toast = useToast()
const copied = ref(false)
let timer: number | undefined

async function copyAmount() {
  try {
    await navigator.clipboard.writeText(String(DEFAULT_SPK_BOOKING_FEE))
    copied.value = true
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (copied.value = false), 1800)
  } catch {
    toast.error('Nominal belum dapat disalin. Ketik manual sesuai angka yang tertera.')
  }
}
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <div class="spk-fee-summary">
    <div class="spk-fee-now" role="status">
      <template v-if="reused">
        <strong class="spk-fee-amount">Tidak perlu transfer</strong>
        <p>Tanda jadi sebelumnya dipakai untuk pengajuan ini.</p>
      </template>
      <template v-else>
        <span class="spk-fee-label">Transfer sekarang (tanda jadi)</span>
        <strong class="spk-fee-amount">{{ formatCurrency(DEFAULT_SPK_BOOKING_FEE) }}</strong>
        <button type="button" data-discard-change @click="copyAmount">
          <IonIcon :icon="copied ? checkmarkOutline : copyOutline" aria-hidden="true" />
          {{ copied ? 'Tersalin' : 'Salin nominal' }}
        </button>
        <p>Transfer persis sejumlah ini. Jangan digabung dengan harga kaveling atau uang muka.</p>
      </template>
    </div>
  </div>
</template>

<style scoped>
.spk-fee-summary { overflow: hidden; border: 1px solid var(--border-default); border-radius: 12px; background: var(--surface-primary); }
.spk-fee-now { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; padding: 14px 12px; background: var(--green-50); }
.spk-fee-label { grid-column: 1 / -1; color: var(--text-primary); font-size: 0.875rem; font-weight: 700; }
.spk-fee-amount { color: var(--poliland-green); font-size: 1.5rem; font-weight: 800; line-height: 1.25; font-variant-numeric: tabular-nums; }
.spk-fee-now p { grid-column: 1 / -1; margin: 4px 0 0; color: var(--text-primary); font-size: 0.8125rem; line-height: 1.5; }
button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 44px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--poliland-green); font: inherit; font-size: 0.8125rem; font-weight: 700; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
button:active { transform: scale(0.96); }
button:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
</style>
