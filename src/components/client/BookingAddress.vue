<template>
  <div class="booking-address">
    <p v-if="loading" class="hint" role="status" data-missing="Alamat masih dimuat">Memuat alamat…</p>
    <AppNotice v-else-if="loadError" tone="error" data-missing="Alamat belum termuat">
      {{ loadError }}
      <button type="button" class="mk-link" @click="refresh">Coba lagi</button>
    </AppNotice>
    <AppNotice
      v-else-if="customerId === null"
      tone="warning"
      title="Data diri belum tersimpan"
      data-missing="Simpan data diri dulu"
      message="Simpan data diri di halaman Akun sebelum memesan."
      action-label="Buka Akun"
      @action="emit('openAccount')"
    />
    <LockedAddress v-else-if="locked" :value="value" />
    <template v-else>
      <AddressFields v-model="value" complete />
      <p class="hint">Periksa lagi. Setelah SPK dikirim, alamat terkunci selama SPK berjalan.</p>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * Alamat pada formulir SPK Client. Susunannya sama dengan halaman Akun, karena
 * create_client_spk_request menyalin alamat dari baris customers.
 * modelValue berisi alamat lengkap, atau kosong selama masih ada isian yang kurang.
 */
import { onMounted, ref, watch } from 'vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import AddressFields from '@/components/marketing/shared/AddressFields.vue'
import LockedAddress from '@/components/client/LockedAddress.vue'
import { supabase } from '@/services/config/supabase'
import { isMyAddressLocked } from '@/services/address/addressService'
import {
  addressColumns, addressFromRecord, composeFullAddress, emptyAddress, missingAddressFields,
} from '@/utils/address'

const props = defineProps<{ modelValue: string; draft?: ReturnType<typeof emptyAddress> | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; openAccount: []; 'update:draft': [value: ReturnType<typeof emptyAddress>] }>()

const value = ref(emptyAddress())
const customerId = ref<number | null>(null)
const locked = ref(false)
const loading = ref(true)
const loadError = ref('')
let storedAddress = ''

function publish() {
  if (customerId.value === null) emit('update:modelValue', '')
  else if (locked.value) emit('update:modelValue', storedAddress)
  else emit('update:modelValue', missingAddressFields(value.value).length ? '' : composeFullAddress(value.value))
}

async function refresh() {
  loading.value = true
  loadError.value = ''
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const userId = sessionData.session?.user.id
    if (!userId) throw new Error('Anda sudah keluar. Silakan masuk lagi.')
    const { data, error } = await supabase
      .from('customers')
      .select('id, address, country_code, country_name, province_code, province_name, city_code, city_name, district_code, district_name, village_code, village_name, street_address')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    customerId.value = data ? Number(data.id) : null
    value.value = data ? addressFromRecord(data) : emptyAddress()
    locked.value = data ? await isMyAddressLocked(data) : false
    storedAddress = data?.address || composeFullAddress(value.value)
    // Isian yang belum tersimpan menimpa data akun, kecuali alamat sudah dikunci.
    if (data && !locked.value && props.draft) value.value = { ...props.draft }
  } catch (error) {
    console.error('[SPK Klien] Gagal memuat alamat:', error)
    customerId.value = null
    loadError.value = 'Alamat gagal dimuat.'
  } finally {
    loading.value = false
    publish()
  }
}

/** Dipanggil sebelum SPK dibuat: menyimpan alamat yang baru dilengkapi. */
async function save(): Promise<void> {
  if (locked.value) return
  const missing = missingAddressFields(value.value)
  if (customerId.value === null || missing.length) {
    throw new Error(`Lengkapi alamat: ${missing.join(', ') || 'simpan data diri di Akun'}.`)
  }
  const columns = addressColumns(value.value)
  const { error } = await supabase.from('customers').update(columns).eq('id', customerId.value).select('id').single()
  if (error) throw error
}

/* Kembali dari halaman Akun: baris pembeli baru ada, atau alamat sudah dilengkapi di sana. */
function refreshIfOpen() {
  if (!loading.value && !locked.value) void refresh()
}

watch(value, () => {
  publish()
  if (!loading.value && !locked.value) emit('update:draft', { ...value.value })
}, { deep: true })
onMounted(refresh)
defineExpose({ save, refreshIfOpen })
</script>

<style scoped>
.booking-address { display: grid; gap: 8px; min-width: 0; }
.hint { margin: 0; color: var(--text-secondary); font-size: 12px; font-weight: 500; }
</style>
