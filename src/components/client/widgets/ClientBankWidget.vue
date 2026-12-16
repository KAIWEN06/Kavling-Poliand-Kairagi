<template>
  <Reveal v-if="overview && remaining > 0" :order="4">
    <section class="bank" aria-label="Rekening tujuan transfer">
      <SectionHeader title="Rekening transfer" />

      <div v-if="banksState === 'loading'" class="skel" role="status" aria-label="Memuat rekening tujuan">
        <Skeleton height="132px" border-radius="14px" />
      </div>

      <div v-else-if="banksState === 'error'" class="bank__empty" role="alert">
        <span>Rekening belum dapat dimuat.</span>
        <AppButton size="small" fill="outline" @click="loadBankAccounts()">Coba lagi</AppButton>
      </div>

      <p v-else-if="!bankAccounts.length" class="bank__empty">
        Admin belum mencantumkan rekening. Tanyakan dulu sebelum mentransfer.
      </p>

      <ul v-else class="list">
        <li v-for="account in bankAccounts" :key="account.id" class="bank__item">
          <span class="bank__name">{{ account.bank_name }}</span>
          <strong class="bank__number t-figure">{{ formatAccountNumber(account.account_number) }}</strong>
          <small>a.n. {{ account.account_holder }}</small>
          <small v-if="account.description">{{ account.description }}</small>
          <button
            type="button"
            class="bank__copy"
            :class="{ 'is-copied': copiedAccountId === account.id }"
            :aria-label="`Salin nomor rekening ${account.bank_name}`"
            @click="copyAccountNumber(account)"
          >
            <IonIcon :icon="copiedAccountId === account.id ? checkmarkOutline : copyOutline" aria-hidden="true" />
            {{ copiedAccountId === account.id ? 'Tersalin' : 'Salin nomor' }}
          </button>
        </li>
      </ul>
      <span class="sr-only" aria-live="polite">{{ copiedAccountId ? 'Nomor rekening tersalin' : '' }}</span>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmarkOutline, copyOutline } from 'ionicons/icons'
import AppButton from '@/components/ui/AppButton.vue'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { useToast } from '@/composables/useToast'
import { bankAccountService, type BankAccountRecord } from '@/services/Finance/bankAccountService'
import { useClientDashboardContext } from './clientDashboardContext'

const { overview, remaining, refreshTick } = useClientDashboardContext()
const toast = useToast()

// Rekening hanya diambil di sini, jadi hanya jalan bila widget ini dirender untuk role yang diizinkan.
const bankAccounts = ref<BankAccountRecord[]>([])
const banksState = ref<'loading' | 'ready' | 'error'>('loading')
const copiedAccountId = ref<string | null>(null)
let copiedTimer: number | undefined

async function loadBankAccounts({ silent = false }: LoadOptions = {}) {
  if (!silent && !bankAccounts.value.length) banksState.value = 'loading'
  try {
    bankAccounts.value = await bankAccountService.getActiveBankAccounts()
    banksState.value = 'ready'
  } catch (error) {
    console.error('[Beranda Klien] Gagal memuat rekening tujuan:', error)
    if (!silent && !bankAccounts.value.length) banksState.value = 'error'
  }
}

function formatAccountNumber(value: string) {
  return value.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim()
}

async function copyAccountNumber(account: BankAccountRecord) {
  try {
    await navigator.clipboard.writeText(account.account_number.replace(/\s+/g, ''))
    copiedAccountId.value = account.id
    window.clearTimeout(copiedTimer)
    copiedTimer = window.setTimeout(() => (copiedAccountId.value = null), 1800)
  } catch {
    toast.error('Nomor rekening belum dapat disalin. Salin manual dari angka yang tertera.')
  }
}

onMounted(() => void loadBankAccounts())
watch(refreshTick, () => void loadBankAccounts({ silent: banksState.value === 'ready' }))
useRealtimeRefresh(['bank_accounts'], () => loadBankAccounts({ silent: true }))
onBeforeUnmount(() => window.clearTimeout(copiedTimer))
</script>

<style scoped src="./clientWidgets.css"></style>
