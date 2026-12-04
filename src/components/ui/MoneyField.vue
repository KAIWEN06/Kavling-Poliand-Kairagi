<script setup lang="ts">
// Isian rupiah dengan pemisah ribuan, supaya jumlah nol mudah diperiksa.
defineProps<{ modelValue: number | null }>()
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>()

const format = (value: number | null) => (value === null || value === undefined ? '' : Number(value).toLocaleString('id-ID'))
function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digits = input.value.replace(/\D/g, '').slice(0, 13)
  const value = digits ? Number(digits) : null
  input.value = format(value)
  emit('update:modelValue', value)
}
</script>

<template>
  <span class="money">
    <span aria-hidden="true">Rp</span>
    <input type="text" inputmode="numeric" autocomplete="off" :value="format(modelValue)" @input="onInput" />
  </span>
</template>

<style scoped>
.money { display: flex; align-items: center; gap: 6px; min-width: 0; padding-left: 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--text-secondary); font-weight: 400; }
.money:focus-within { outline: 2px solid var(--poliland-green); outline-offset: 2px; }
input { flex: 1; width: 100%; min-width: 0; min-height: 42px; padding: 0 12px 0 0; border: 0; outline: 0; background: none; color: var(--text-primary); font: inherit; font-size: 16px; font-variant-numeric: tabular-nums; }
</style>
