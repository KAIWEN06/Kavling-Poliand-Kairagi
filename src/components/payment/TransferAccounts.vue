<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmarkOutline, copyOutline } from 'ionicons/icons'
import AppNotice from '@/components/ui/AppNotice.vue'
import { useToast } from '@/composables/useToast'
import { bankAccountService, type BankAccountRecord } from '@/services/Finance/bankAccountService'

/** refreshKey naik saat halaman menerima pembaruan data, termasuk perubahan rekening. */
const props = defineProps<{ refreshKey?: number }>()

const toast = useToast()
const accounts = ref<BankAccountRecord[]>([])
const state = ref<'loading' | 'ready' | 'error'>('loading')
const copiedId = ref<BankAccountRecord['id'] | null>(null)
let timer: number | undefined

async function load() {
  try {
    accounts.value = await bankAccountService.getActiveBankAccounts()
    state.value = 'ready'
  } catch (error) {
    console.error('[Rekening tujuan] Gagal memuat:', error)
    // Daftar yang sudah tampil dipertahankan kalau pembaruan gagal.
    if (!accounts.value.length) state.value = 'error'
  }
}

function retry() {
  state.value = 'loading'
  void load()
}

function formatAccountNumber(value: string) {
  return value.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}

async function copyNumber(account: BankAccountRecord) {
  try {
    await navigator.clipboard.writeText(account.account_number.replace(/\s+/g, ''))
    copiedId.value = account.id
    window.clearTimeout(timer)
    timer = window.setTimeout(() => (copiedId.value = null), 1800)
  } catch {
    toast.error('Nomor rekening belum dapat disalin. Salin manual dari angka yang tertera.')
  }
}

onMounted(load)
watch(() => props.refreshKey, load)
onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
  <section class="accounts" aria-label="Rekening tujuan transfer">
    <h3>Rekening tujuan transfer</h3>
    <p v-if="state === 'loading'" class="accounts__note" role="status">Memuat rekening tujuan...</p>
    <AppNotice
      v-else-if="state === 'error'"
      tone="error"
      message="Rekening belum dapat dimuat. Jangan mentransfer sebelum nomornya tampil."
      action-label="Coba lagi"
      @action="retry"
    />
    <AppNotice v-else-if="!accounts.length" tone="warning">
      Admin belum mencantumkan rekening. Tanyakan dulu sebelum mentransfer.
    </AppNotice>
    <ul v-else>
      <li v-for="account in accounts" :key="account.id">
        <div>
          <span class="accounts__bank">{{ account.bank_name }}</span>
          <strong>{{ formatAccountNumber(account.account_number) }}</strong>
          <small>a.n. {{ account.account_holder }}</small>
          <small v-if="account.description">{{ account.description }}</small>
        </div>
        <button type="button" :aria-label="`Salin nomor rekening ${account.bank_name}`" @click="copyNumber(account)">
          <IonIcon :icon="copiedId === account.id ? checkmarkOutline : copyOutline" aria-hidden="true" />
          {{ copiedId === account.id ? 'Tersalin' : 'Salin' }}
        </button>
      </li>
    </ul>
    <span class="accounts__sr" aria-live="polite">{{ copiedId ? 'Nomor rekening tersalin' : '' }}</span>
  </section>
</template>

<style scoped>
.accounts { display: grid; gap: 8px; }
h3 { margin: 0; color: var(--text-primary); font-size: 0.875rem; font-weight: 700; }
ul { margin: 0; padding: 0; list-style: none; border: 1px solid var(--border-default); border-radius: 12px; background: var(--surface-primary); }
li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px; }
li + li { border-top: 1px solid var(--border-default); }
li div { display: grid; min-width: 0; gap: 2px; }
.accounts__bank { color: var(--text-primary); font-size: 0.8125rem; font-weight: 700; }
strong { color: var(--poliland-green); font-size: 1.0625rem; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
small, .accounts__note { color: var(--text-secondary); font-size: 0.75rem; }
.accounts__note { margin: 0; }
button { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; gap: 6px; min-height: 44px; min-width: 88px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--poliland-green); font: inherit; font-size: 0.8125rem; font-weight: 700; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
button:active { transform: scale(0.96); }
button:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.accounts__sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
