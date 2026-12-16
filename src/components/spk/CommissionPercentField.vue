<template>
  <div class="cpf">
    <label class="cpf-label" :for="inputId">Persen dari harga pokok kavling {{ formatRupiah(total) }}</label>
    <div class="cpf-row">
      <div class="cpf-input">
        <input :id="inputId" v-model="text" type="text" inputmode="decimal" autocomplete="off" placeholder="2,5" @input="error = ''" />
        <span aria-hidden="true">%</span>
      </div>
      <AppButton size="small" :loading="saving" :disabled="!valid || value === percent" @click="save">Simpan</AppButton>
    </div>
    <p v-if="valid" class="cpf-amount">Komisi <strong>{{ formatRupiah(Math.round(total * value / 100)) }}</strong></p>
    <p class="cpf-hint">{{ lockHint }}</p>
    <AppNotice v-if="error" tone="error">{{ error }}</AppNotice>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import { setSPKCommission } from '@/services/Admin/spkAdminService'
import { formatRupiah } from '@/utils/marketingStatus'

const props = defineProps<{ spkId: number; total: number; percent: number | null; lockHint: string }>()
const emit = defineEmits<{ saved: [percent: number] }>()

const inputId = computed(() => `commission-percent-${props.spkId}`)
const text = ref('')
const saving = ref(false)
const error = ref('')
const value = computed(() => Number(text.value.trim().replace(',', '.')))
const valid = computed(() => value.value > 0 && value.value <= 100)

watch(() => [props.spkId, props.percent], () => {
  text.value = props.percent == null ? '' : String(props.percent).replace('.', ',')
  error.value = ''
}, { immediate: true })

async function save() {
  if (!valid.value || saving.value) return
  saving.value = true
  error.value = ''
  try {
    await setSPKCommission(props.spkId, value.value)
    emit('saved', value.value)
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'Komisi gagal disimpan.'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.cpf { display: grid; gap: 8px; }
.cpf-label { color: var(--text-secondary); font-size: 0.8125rem; }
.cpf-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.cpf-input { display: flex; flex: 1 1 140px; align-items: center; gap: 6px; padding-right: 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); color: var(--text-secondary); }
.cpf-input:focus-within { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
.cpf-input input { width: 100%; min-width: 0; min-height: 44px; padding: 0 12px; border: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 1rem; font-variant-numeric: tabular-nums; outline: none; }
.cpf-amount { margin: 0; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.cpf-amount strong { color: var(--poliland-green); }
.cpf-hint { margin: 0; color: var(--text-secondary); font-size: 0.75rem; line-height: 1.5; }
</style>
