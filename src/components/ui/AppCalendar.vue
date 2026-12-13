<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
// Satu-satunya tampilan kalender di aplikasi. Tanggal selalu berformat YYYY-MM-DD.
import { computed, ref, watch } from 'vue'
import { IonIcon } from '@ionic/vue'
import { chevronBack, chevronForward } from 'ionicons/icons'
import { currentMakassarDay } from '@/utils/financialCashflow'

const props = defineProps<{
  modelValue?: string | null
  min?: string
  max?: string
  isDisabled?: (iso: string) => boolean
}>()
const emit = defineEmits<{ pick: [iso: string] }>()

const weekDays = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
const months = Array.from({ length: 12 }, (_, m) =>
  new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, m, 1))),
)
const dayFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const today = currentMakassarDay()

/** Bulan dihitung sebagai tahun * 12 + indeks bulan. */
const monthIndex = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1
const minMonth = computed(() => monthIndex(props.min || '1900-01-01'))
const maxMonth = computed(() => monthIndex(props.max || `${Number(today.slice(0, 4)) + 10}-12-31`))
const clamp = (value: number) => Math.min(Math.max(value, minMonth.value), maxMonth.value)

const view = ref(0)
watch(() => props.modelValue, (value) => { view.value = clamp(monthIndex(value || today)) }, { immediate: true })

const year = computed(() => Math.floor(view.value / 12))
const month = computed(() => view.value % 12)
const years = computed(() => {
  const first = Math.floor(minMonth.value / 12)
  return Array.from({ length: Math.floor(maxMonth.value / 12) - first + 1 }, (_, i) => first + i)
})
const offset = computed(() => new Date(Date.UTC(year.value, month.value, 1)).getUTCDay())
const days = computed(() => {
  const count = new Date(Date.UTC(year.value, month.value + 1, 0)).getUTCDate()
  const prefix = `${year.value}-${String(month.value + 1).padStart(2, '0')}-`
  return Array.from({ length: count }, (_, i) => ({ day: i + 1, iso: prefix + String(i + 1).padStart(2, '0') }))
})

const blocked = (iso: string) =>
  Boolean((props.min && iso < props.min) || (props.max && iso > props.max) || props.isDisabled?.(iso))
const label = (iso: string) => dayFmt.format(new Date(`${iso}T00:00:00Z`))
const selected = (event: Event) => Number((event.target as HTMLSelectElement).value)
</script>

<template>
  <div class="cal">
    <div class="cal__head">
      <button type="button" class="cal__nav" aria-label="Bulan sebelumnya" :disabled="view <= minMonth" @click="view = clamp(view - 1)">
        <ion-icon :icon="chevronBack" aria-hidden="true" />
      </button>
      <div class="cal__period" data-discard-ignore>
        <AppSelect aria-label="Bulan" :model-value="month" @change="view = clamp(year * 12 + selected($event))">
          <option v-for="(name, i) in months" :key="name" :value="i">{{ name }}</option>
        </AppSelect>
        <AppSelect aria-label="Tahun" :model-value="year" @change="view = clamp(selected($event) * 12 + month)">
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </AppSelect>
      </div>
      <button type="button" class="cal__nav" aria-label="Bulan berikutnya" :disabled="view >= maxMonth" @click="view = clamp(view + 1)">
        <ion-icon :icon="chevronForward" aria-hidden="true" />
      </button>
    </div>
    <div class="cal__grid cal__weekdays" aria-hidden="true">
      <span v-for="d in weekDays" :key="d">{{ d }}</span>
    </div>
    <div v-choice-group.manual aria-label="Tanggal" role="radiogroup" class="cal__grid">
      <span v-for="b in offset" :key="`b${b}`" />
      <button
        v-for="d in days"
        :key="d.iso"
        type="button"
        class="cal__day"
        :class="{ 'is-selected': d.iso === modelValue, 'is-today': d.iso === today }"
        :disabled="blocked(d.iso)"
        :aria-label="label(d.iso)"
        role="radio" :aria-checked="d.iso === modelValue"
        data-discard-change
        @click="emit('pick', d.iso)"
      >{{ d.day }}</button>
    </div>
    <div class="cal__footer">
      <button type="button" class="cal__action" :disabled="blocked(today)" data-discard-change @click="emit('pick', today)">Hari ini</button>
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.cal { padding: 14px; border: 1px solid var(--border-default); border-radius: var(--radius-card, 14px); background: var(--surface-primary); font-family: var(--font-ui); text-align: center; }
.cal__head { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 10px; }
.cal__period { display: flex; min-width: 0; gap: 4px; }
.cal__period :deep(select) { width: auto; min-width: 0; min-height: 44px; margin: 0; padding: 0 4px; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--surface-primary); color: var(--text-primary); font: inherit; font-size: 1rem; font-weight: 700; }
.cal__nav { display: grid; flex: none; place-items: center; width: 44px; height: 44px; padding: 0; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--surface-primary); color: var(--poliland-green); font-size: 1.125rem; }
.cal__grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 4px; }
.cal__weekdays { margin-bottom: 4px; color: var(--text-secondary); font-size: 0.6875rem; font-weight: 700; }
.cal__day { display: grid; place-items: center; width: 100%; min-height: 40px; aspect-ratio: 1; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.875rem; }
.cal__day.is-today { box-shadow: inset 0 0 0 2px var(--poliland-gold); }
.cal__day.is-selected { background: var(--poliland-green); color: #fff; font-weight: 700; box-shadow: none; }
.cal__day:disabled, .cal__nav:disabled { opacity: .4; }
.cal__footer { display: flex; justify-content: space-between; gap: 8px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--border-default); }
.cal__action, .cal__footer :slotted(.cal__action) { min-height: 44px; padding: 0 14px; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--surface-primary); color: var(--poliland-green); font-family: var(--font-ui); font-size: 0.8125rem; font-weight: 700; }
.cal__action:disabled { opacity: .4; }
.cal button, .cal :slotted(button) { touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: transform var(--dur-fast, 160ms) var(--ease-spring, ease-out); }
.cal button:active:not(:disabled), .cal :slotted(button:active) { transform: scale(.94); }
.cal :focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 2px; }
@media (hover: hover) and (pointer: fine) { .cal__day:hover:not(:disabled):not(.is-selected) { background: var(--green-50); } }
@media (prefers-reduced-motion: reduce) { .cal button, .cal :slotted(button) { transition: none; } }
</style>
