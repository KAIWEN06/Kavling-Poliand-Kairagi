<template>
  <section class="link-mk" aria-labelledby="link-mk-title">
    <h2 id="link-mk-title">Hubungkan pemasar</h2>
    <p>Komisi pembelian klien ini masuk ke akun yang dipilih.</p>

    <AppNotice v-if="error" tone="error">
      {{ error }}
      <button v-if="!people.length" type="button" class="mk-link" @click="load">Muat ulang</button>
    </AppNotice>

    <p v-if="loading" role="status">Memuat daftar akun...</p>
    <p v-else-if="!people.length && !error">Belum ada akun pemasar. Tambahkan lewat menu Tim.</p>
    <template v-else-if="people.length">
      <label for="link-mk-select">Nama pemasar</label>
      <AppSelect id="link-mk-select" v-model="selected" :disabled="saving">
        <option value="" disabled>Pilih pemasar</option>
        <option v-for="person in people" :key="person.id" :value="person.id">{{ person.full_name || 'Tanpa nama' }}</option>
      </AppSelect>
      <AppButton size="small" variant="primary" :disabled="!selected || saving" @click="submit">
        {{ saving ? 'Menghubungkan...' : 'Hubungkan' }}
      </AppButton>
    </template>
  </section>
</template>

<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue';
import { onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { supabase } from '@/services/config/supabase'

const props = defineProps<{ customerId: number; customerName: string }>()
const emit = defineEmits<{ linked: [] }>()

const { confirm } = useConfirm()
const toast = useToast()
const people = ref<Array<{ id: string; full_name: string | null }>>([])
const selected = ref('')
const loading = ref(true)
const saving = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  const { data, error: cause } = await supabase
    .from('profiles')
    .select('id, full_name')
    .eq('role', 'marketing')
    .order('full_name')
  loading.value = false
  if (cause) {
    console.error('Gagal memuat akun pemasar:', cause)
    error.value = 'Daftar akun gagal dimuat.'
    return
  }
  people.value = data ?? []
}

async function submit() {
  const person = people.value.find((item) => item.id === selected.value)
  if (!person) return
  const ok = await confirm({
    title: 'Hubungkan klien?',
    message: `${props.customerName} akan terhubung dengan ${person.full_name || 'pemasar ini'}, termasuk komisinya. Pilihan ini tidak bisa diubah dari halaman ini.`,
    confirmText: 'Hubungkan',
  })
  if (!ok) return

  saving.value = true
  error.value = ''
  const { error: cause } = await supabase.rpc('admin_link_customer_marketing', {
    p_customer_id: props.customerId,
    p_marketing_id: person.id,
  })
  saving.value = false
  if (cause) {
    console.error('Gagal menghubungkan pemasar:', cause)
    error.value = cause.message
    return
  }
  toast.success('Klien sudah terhubung.')
  emit('linked')
}

onMounted(load)
</script>

<style scoped>
.link-mk { display: grid; gap: 8px; min-width: 0; margin-top: 12px; padding: 16px; border: 1px solid var(--border-default); border-radius: var(--radius-card); }
h2 { margin: 0; font-family: var(--font-display); font-size: 1.05rem; color: var(--text-primary); }
p { margin: 0; color: var(--text-secondary); font-size: 0.8125rem; }
label { color: var(--text-secondary); font-size: 0.75rem; font-weight: 600; }
:deep(select) { width: 100%; min-height: 44px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); color: var(--text-primary); font: inherit; font-size: 16px; }
</style>
