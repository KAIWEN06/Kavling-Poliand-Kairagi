<template>
  <div v-if="stale.length || error" class="spk-sync">
    <AppNotice v-if="stale.length" tone="warning" title="Alamat di SPK berbeda">
      <ul>
        <li v-for="spk in stale" :key="spk.id">
          <strong>{{ spk.spk_number || `SPK #${spk.id}` }}</strong>: {{ spk.customer_address || 'kosong' }}
        </li>
      </ul>
    </AppNotice>
    <AppButton v-if="stale.length" size="small" variant="primary" :disabled="saving" @click="sync">
      {{ saving ? 'Menyimpan...' : 'Samakan alamat SPK' }}
    </AppButton>
    <AppNotice v-if="error" tone="error">
      {{ error }}
      <button type="button" class="mk-link" @click="load">Muat ulang</button>
    </AppNotice>
  </div>
</template>

<script setup lang="ts">
/**
 * SPK menyimpan salinan alamat saat diajukan. Bila alamat pembeli dikoreksi sesudahnya,
 * Admin menyamakannya di sini. SPK ditolak atau dibatalkan dibiarkan sebagai riwayat.
 */
import { computed, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { supabase } from '@/services/config/supabase'

const props = defineProps<{ customerId: number; address: string }>()

interface SpkRow { id: number; spk_number: string | null; customer_address: string | null }

const { confirm } = useConfirm()
const toast = useToast()
const rows = ref<SpkRow[]>([])
const saving = ref(false)
const error = ref('')

const target = computed(() => props.address.trim())
const stale = computed(() => (target.value
  ? rows.value.filter((row) => (row.customer_address ?? '').trim() !== target.value)
  : []))

async function load() {
  error.value = ''
  const { data, error: cause } = await supabase
    .from('spk_requests')
    .select('id, spk_number, customer_address')
    .eq('customer_id', props.customerId)
    .in('status', ['Submitted', 'Under Review', 'Approved'])
  if (cause) {
    console.error('Gagal memeriksa alamat SPK:', cause)
    error.value = 'Alamat di SPK gagal diperiksa.'
    return
  }
  rows.value = (data ?? []) as SpkRow[]
}

async function sync() {
  const ids = stale.value.map((row) => row.id)
  const address = target.value
  const ok = await confirm({
    title: 'Samakan alamat SPK?',
    message: `${ids.length} SPK akan memakai alamat: ${address}. Dokumen yang sudah dicetak perlu dicetak ulang.`,
    confirmText: 'Samakan',
  })
  if (!ok) return

  saving.value = true
  error.value = ''
  try {
    const { data, error: cause } = await supabase
      .from('spk_requests')
      .update({ customer_address: address })
      .in('id', ids)
      .select('id')
    if (cause) throw cause
    // Tanpa izin, RLS tidak mengubah baris apa pun dan tidak memberi galat.
    if ((data?.length ?? 0) !== ids.length) throw new Error('Sebagian SPK tidak berubah.')
    await load()
    toast.success('Alamat SPK sudah disamakan.')
  } catch (cause) {
    console.error('Gagal menyamakan alamat SPK:', cause)
    await load()
    error.value = 'Alamat SPK gagal disamakan.'
  } finally {
    saving.value = false
  }
}

watch(() => [props.customerId, props.address], load, { immediate: true })
</script>

<style scoped>
.spk-sync { display: grid; gap: 8px; min-width: 0; margin-top: 12px; justify-items: start; }
.spk-sync > :deep(*) { max-width: 100%; }
ul { margin: 0; padding-left: 16px; overflow-wrap: anywhere; }
</style>
