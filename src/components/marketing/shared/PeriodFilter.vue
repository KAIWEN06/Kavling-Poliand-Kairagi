<template>
  <div class="mk-period">
    <div class="mk-period__row">
      <label class="mk-field">
        <span>Periode</span>
        <AppSelect v-model="preset" class="mk-input" @change="emitRange">
          <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
        </AppSelect>
      </label>
      <label v-if="members.length" class="mk-field">
        <span>Pemasar</span>
        <AppSelect v-model="marketing" class="mk-input" @change="emitRange">
          <option value="">{{ allLabel }}</option>
          <option v-for="member in members" :key="member.id" :value="member.id">{{ member.full_name }}</option>
        </AppSelect>
      </label>
    </div>

    <div v-if="preset === 'custom'" class="mk-period__row">
      <label class="mk-field">
        <span>Dari</span>
        <DateField clearable v-model="customFrom" @change="emitRange" />
      </label>
      <label class="mk-field">
        <span>Sampai</span>
        <DateField clearable v-model="customTo" @change="emitRange" />
      </label>
    </div>

    <p class="mk-muted">Data {{ shownRange }}</p>
  </div>
</template>

<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue';
import DateField from '@/components/ui/DateField.vue'
import { computed, onMounted, ref } from 'vue'
import { PERIOD_OPTIONS, formatDate, periodRange, todayIso, type PeriodPreset } from '@/utils/marketingStatus'

const props = withDefaults(
  defineProps<{
    members?: Array<{ id: string; full_name: string }>
    initial?: PeriodPreset
    /** Tambahkan pilihan rentang terpanjang yang diterima laporan. */
    withAll?: boolean
    /** Teks pilihan tanpa saringan pemasar. */
    allLabel?: string
    /** Isi awal rentang tanggal, agar pilihan tidak hilang saat filter dipasang ulang. */
    initialFrom?: string
    initialTo?: string
  }>(),
  { members: () => [], initial: 'month', withAll: false, allLabel: 'Semua pemasar' },
)
const options = computed(() =>
  props.withAll ? [{ value: 'all' as const, label: '5 tahun terakhir' }, ...PERIOD_OPTIONS] : PERIOD_OPTIONS,
)
const emit = defineEmits<{ change: [value: { from: string; to: string; marketingId: string | null; preset: PeriodPreset }] }>()

const preset = ref<PeriodPreset>(props.initial)
const customFrom = ref(props.initialFrom || todayIso().slice(0, 8) + '01')
const customTo = ref(props.initialTo || todayIso())
const marketing = ref('')

const shownRange = computed(() => {
  const { from, to } = periodRange(preset.value, customFrom.value, customTo.value)
  return from === to ? formatDate(from) : `${formatDate(from)} sampai ${formatDate(to)}`
})

function emitRange() {
  const range = periodRange(preset.value, customFrom.value, customTo.value)
  emit('change', { ...range, marketingId: marketing.value || null, preset: preset.value })
}

onMounted(emitRange)
</script>

<style scoped>
.mk-period { display: grid; gap: 10px; }
.mk-period__row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 12px; }
.mk-period p { margin: 0; }
</style>
