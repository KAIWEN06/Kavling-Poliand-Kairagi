<template>
  <AppNotice v-if="loadError" tone="warning" :message="loadError" action-label="Muat ulang" @action="load" />
  <section v-else-if="sales.length" class="link-legacy">
    <h2>Kaitkan ke akun</h2>
    <p>Untuk pemasar yang dulu belum punya akun. Pembeli menjadi miliknya hanya bila belum punya pemasar lain.</p>

    <label class="mk-field"><span>Nama pada data lama</span>
      <AppSelect v-model="name" class="mk-input" @change="picked = []">
        <option value="" disabled>Pilih nama</option>
        <option v-for="item in names" :key="item" :value="item">{{ item }}</option>
      </AppSelect>
    </label>

    <template v-if="name">
      <fieldset>
        <legend>Penjualan miliknya</legend>
        <label v-for="sale in matches" :key="sale.transaction_id" class="check">
          <input v-model="picked" type="checkbox" :value="sale.transaction_id" />
          <span>{{ sale.lot_number }} · {{ sale.customer_name }}</span>
        </label>
      </fieldset>
      <div class="mk-field">
        <span>Akun pemasar</span>
        <SearchSelect
          :model-value="marketingId || null"
          :options="marketers.map((person) => ({ value: person.id, label: person.full_name || 'Tanpa nama' }))"
          title="Pilih akun pemasar" search-placeholder="Cari nama pemasar"
          @update:model-value="marketingId = String($event ?? '')"
        />
      </div>
      <AppButton :disabled="saving || !picked.length || !marketingId" @click="submit">
        {{ saving ? 'Mengaitkan…' : 'Kaitkan penjualan' }}
      </AppButton>
    </template>
  </section>
</template>

<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue';
import { computed, onMounted, ref } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import SearchSelect from '@/components/ui/SearchSelect.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { linkLegacyMarketing, listUnlinkedLegacySales, type UnlinkedLegacySale } from '@/services/Admin/legacySaleService'

const props = defineProps<{ marketers: Array<{ id: string; full_name: string | null }> }>()

const { confirm } = useConfirm()
const toast = useToast()
const sales = ref<UnlinkedLegacySale[]>([])
const loadError = ref('')
const name = ref('')
const picked = ref<number[]>([])
const marketingId = ref('')
const saving = ref(false)

const names = computed(() => [...new Set(sales.value.map((sale) => sale.marketing_name))])
const matches = computed(() => sales.value.filter((sale) => sale.marketing_name === name.value))

async function load() {
  loadError.value = ''
  try {
    sales.value = await listUnlinkedLegacySales()
  } catch (error) {
    loadError.value = `Daftar penjualan lama belum dapat dimuat. ${error instanceof Error ? error.message : ''}`
  }
}
onMounted(load)

async function submit() {
  const account = props.marketers.find((person) => person.id === marketingId.value)?.full_name || 'akun ini'
  const ok = await confirm({
    title: `Kaitkan ${picked.value.length} penjualan ke ${account}?`,
    message: 'Komisinya tercatat sudah dibayar. Pengaitan ini tidak bisa dibatalkan dari aplikasi.',
    confirmText: 'Kaitkan',
  })
  if (!ok) return
  saving.value = true
  try {
    await linkLegacyMarketing(marketingId.value, picked.value)
    toast.success('Penjualan sudah dikaitkan.')
    name.value = ''
    picked.value = []
    marketingId.value = ''
    await load()
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Pengaitan gagal.')
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.link-legacy { display: grid; gap: 12px; min-width: 0; margin-top: var(--space-4); padding: var(--space-4); border: 1px solid var(--border-default); border-radius: var(--radius-md); background: var(--surface-primary); box-shadow: var(--shadow-sm); }
h2::after { content: ''; display: block; width: 28px; height: 3px; margin-top: 6px; border-radius: 999px; background: var(--poliland-gold); }
h2 { margin: 0; font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; color: var(--text-primary); }
p { margin: 0; color: var(--text-secondary); font-size: 0.8125rem; }
fieldset { margin: 0; padding: 4px 12px; min-width: 0; border: 1px solid var(--border-default); border-radius: 12px; }
legend { padding: 0 4px; font-size: 0.8125rem; font-weight: 700; }
.check { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: var(--text-sm); color: var(--text-primary); touch-action: manipulation; }
.check input { width: 20px; height: 20px; flex: none; accent-color: var(--poliland-green); }
input:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
</style>
