<template>
  <figure class="mk-chart">
    <figcaption class="mk-chart__head">
      <div>
        <strong>{{ title }}</strong>
        <span v-if="subtitle">{{ subtitle }}</span>
      </div>
      <button type="button" class="mk-link" :aria-pressed="showTable" @click="showTable = !showTable">
        {{ showTable ? 'Lihat grafik' : 'Lihat tabel' }}
      </button>
    </figcaption>

    <p v-if="!items.length || max === 0" class="mk-chart__empty">Belum ada data pada periode ini.</p>

    <!-- Kolom vertikal (perubahan waktu). Ketuk kolom untuk membaca nilainya. -->
    <template v-else-if="!showTable && orientation === 'vertical'">
      <p v-if="selected" class="mk-readout" aria-live="polite">
        <span>{{ selected.label }}</span>
        <strong>{{ format(selected.value) }}</strong>
        <button v-if="selected.details?.length" type="button" class="mk-link" @click="open(selected)">Lihat rincian</button>
      </p>
      <div class="mk-plot">
        <div class="mk-axis" aria-hidden="true">
          <span v-for="tick in ticks" :key="tick" :style="{ bottom: pct(tick) }">{{ format(tick) }}</span>
        </div>
        <div v-choice-group aria-label="Pilih kolom" role="radiogroup" class="mk-cols">
          <div class="mk-grid-lines" aria-hidden="true">
            <i v-for="tick in ticks" :key="tick" :style="{ bottom: pct(tick) }" />
          </div>
          <button
            v-for="(item, index) in items"
            :key="item.label + index"
            type="button"
            class="mk-col"
            role="radio" :aria-checked="selectedIndex === index"
            :aria-label="`${item.label}: ${format(item.value)}`"
            @click="picked = index"
          >
            <span class="mk-col__track">
              <span v-if="showValues && item.value" class="mk-col__value" :style="{ bottom: pct(item.value) }" aria-hidden="true">{{ format(item.value) }}</span>
              <span class="mk-col__bar" :style="{ height: pct(item.value) }" />
            </span>
            <span class="mk-col__label" :class="{ 'mk-col__label--hidden': !showTick(index) }">{{ item.short ?? item.label }}</span>
          </button>
        </div>
      </div>
    </template>

    <!-- Batang horizontal (perbandingan) -->
    <ul v-else-if="!showTable" class="mk-rows">
      <li v-for="(item, index) in items" :key="item.label + index">
        <component
          :is="item.details?.length ? 'button' : 'div'"
          :type="item.details?.length ? 'button' : undefined"
          class="mk-rows__item"
          @click="open(item)"
        >
          <span class="mk-rows__label">{{ item.label }}</span>
          <span class="mk-rows__track">
            <span class="mk-rows__bar" :style="{ width: pct(item.value) }" />
          </span>
          <span class="mk-rows__value">{{ format(item.value) }}</span>
          <span v-if="item.note" class="mk-rows__note">{{ item.note }}</span>
        </component>
      </li>
    </ul>

    <table v-else class="mk-table">
      <thead><tr><th>{{ labelHeader }}</th><th class="num">{{ valueHeader }}</th></tr></thead>
      <tbody>
        <tr v-for="(item, index) in tableItems" :key="item.label + index" :class="{ 'mk-tr--open': item.details?.length }" @click="open(item)">
          <td>
            <button v-if="item.details?.length" type="button" class="mk-row-button">{{ item.label }}</button>
            <template v-else>{{ item.label }}</template>
          </td>
          <td class="num">{{ format(item.value) }}<span v-if="item.details?.length" class="mk-chevron" aria-hidden="true">›</span></td>
        </tr>
      </tbody>
    </table>

    <AppModal v-model="detailOpen" :title="detail ? `${title}: ${detail.label}` : title" variant="bottom-sheet" :show-footer="false">
      <template v-if="detail">
        <p class="mk-detail__total"><span>{{ detail.details?.length }} transaksi</span><strong>{{ format(detail.value) }}</strong></p>
        <ul class="mk-detail">
          <li v-for="row in detail.details" :key="row.key">
            <span><strong>{{ row.title }}</strong><small>{{ row.meta }}</small></span>
            <b v-if="row.amount">{{ row.amount }}</b>
          </li>
        </ul>
      </template>
    </AppModal>
  </figure>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { computed, ref, watch } from 'vue'
import AppModal from '@/components/ui/AppModal.vue'

export interface BarDetail { key: string; title: string; meta: string; amount?: string }
export interface BarItem { label: string; value: number; short?: string; note?: string; details?: BarDetail[] }

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    items: BarItem[]
    orientation?: 'vertical' | 'horizontal'
    formatter?: (value: number) => string
    labelHeader?: string
    valueHeader?: string
    /** Angka selalu tampil di atas kolom. Untuk angka pendek saja. */
    showValues?: boolean
  }>(),
  { subtitle: '', orientation: 'horizontal', formatter: undefined, labelHeader: 'Kategori', valueHeader: 'Nilai', showValues: false },
)

const showTable = ref(false)
const picked = ref<number | null>(null)
watch(() => props.items.map((i) => i.label).join(), () => (picked.value = null))
const max = computed(() => Math.max(0, ...props.items.map((i) => Number(i.value) || 0)))

// Tanpa pilihan, tunjukkan periode terakhir yang ada isinya.
const selectedIndex = computed(() => {
  if (picked.value !== null) return picked.value
  for (let i = props.items.length - 1; i >= 0; i--) if (props.items[i].value) return i
  return 0
})
const selected = computed(() => props.items[selectedIndex.value])
const tableItems = computed(() => (props.orientation === 'vertical' ? props.items.filter((i) => i.value) : props.items))

// Garis skala: puncak dan tengah. Tengah dilewati bila jumlah hitungan jadi pecahan.
const ticks = computed(() => (props.formatter || max.value % 2 === 0 ? [max.value / 2, max.value] : [max.value]))

const detailOpen = ref(false)
const detailLabel = ref('')
const detail = computed(() => props.items.find((i) => i.label === detailLabel.value))
function open(item: BarItem) {
  if (!item.details?.length) return
  detailLabel.value = item.label
  detailOpen.value = true
}

function pct(value: number) {
  if (!max.value) return '0%'
  const v = Math.max(0, Number(value) || 0)
  return v === 0 ? '0%' : `${Math.max(2, (v / max.value) * 100)}%`
}

function format(value: number) {
  return props.formatter ? props.formatter(Number(value) || 0) : (Number(value) || 0).toLocaleString('id-ID')
}

// Label sumbu maks. ~6 agar tanggal terbaca utuh.
function showTick(index: number) {
  return index % Math.ceil(props.items.length / 6) === 0
}
</script>

<style scoped>
.mk-chart {
  margin: 0;
  padding: var(--space-4);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-md);
  background: var(--surface-primary);
  display: grid;
  gap: var(--space-4);
  min-width: 0;
}
.mk-chart__head { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-3); }
.mk-chart__head strong { display: block; font-size: var(--text-md); font-weight: 700; }
.mk-chart__head span { display: block; margin-top: 2px; color: var(--text-secondary); font-size: var(--text-xs); }
.mk-chart__empty { margin: 0; padding: var(--space-6) 0; text-align: center; color: var(--text-secondary); font-size: var(--text-sm); }

.mk-readout { display: flex; flex-wrap: wrap; align-items: center; gap: 0 var(--space-3); margin: 0; min-height: 44px; }
.mk-readout span { color: var(--text-secondary); font-size: var(--text-sm); }
.mk-readout strong { font-size: var(--text-md); font-variant-numeric: lining-nums tabular-nums; }
.mk-readout button { margin-left: auto; min-height: 44px; }

.mk-plot { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--space-2); }
/* Tinggi area batang = 180 - 28 (ruang atas) - 24 (label sumbu). */
.mk-axis { position: relative; height: 128px; margin-top: 28px; min-width: 48px; }
.mk-axis span { position: absolute; right: 0; transform: translateY(50%); color: var(--text-secondary); font-size: var(--text-2xs); white-space: nowrap; font-variant-numeric: lining-nums tabular-nums; }
.mk-cols { display: flex; gap: 2px; height: 180px; padding: 28px 10px 0 0; position: relative; }
.mk-grid-lines { position: absolute; top: 28px; left: 0; right: 0; height: 128px; pointer-events: none; }
.mk-grid-lines i { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--border-default); }
.mk-col { flex: 1 1 0; min-width: 0; height: 100%; display: grid; grid-template-rows: 128px 18px; gap: 6px; position: relative; padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.mk-col__value { position: absolute; left: 50%; transform: translate(-50%, -2px); color: var(--text-primary); font-size: var(--text-xs); font-weight: 700; font-variant-numeric: lining-nums tabular-nums; white-space: nowrap; }
.mk-col__track { position: relative; display: flex; align-items: flex-end; border-bottom: 1px solid var(--border-default); }
.mk-col__bar { width: 100%; max-width: 28px; margin: 0 auto; background: var(--green-700); border-radius: 4px 4px 0 0; transform-origin: bottom; animation: bar-grow var(--dur-slow) var(--ease-out) both; }
.mk-col[aria-checked='true'] .mk-col__bar { background: var(--gold-700); }
.mk-col[aria-checked='true'] .mk-col__track { background: var(--gold-50); }
.mk-col:focus-visible { box-shadow: var(--ring-focus); border-radius: var(--radius-xs); }
.mk-col__label { justify-self: center; font-size: var(--text-2xs); color: var(--text-secondary); white-space: nowrap; }
.mk-col__label--hidden { visibility: hidden; }

.mk-rows { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--space-2); }
.mk-rows__item { display: grid; width: 100%; min-height: 44px; grid-template-columns: minmax(90px, 32%) 1fr auto; align-items: center; gap: var(--space-1) var(--space-3); padding: 0; border: 0; border-radius: var(--radius-xs); background: none; color: var(--text-primary); font: inherit; text-align: left; }
button.mk-rows__item { cursor: pointer; }
button.mk-rows__item:active { background: var(--green-50); }
.mk-rows__item:focus-visible { box-shadow: var(--ring-focus); }
.mk-rows__label { font-size: var(--text-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.mk-rows__track { height: 10px; background: var(--surface-muted); border-radius: var(--radius-pill); overflow: hidden; }
.mk-rows__bar { display: block; height: 100%; background: var(--green-700); border-radius: var(--radius-pill); transform-origin: left; animation: bar-grow-x var(--dur-slow) var(--ease-out) both; }
.mk-rows__value { font-size: var(--text-sm); font-weight: 600; font-variant-numeric: lining-nums tabular-nums; white-space: nowrap; }
.mk-rows__note { grid-column: 1 / -1; color: var(--text-secondary); font-size: var(--text-xs); }

.mk-tr--open { cursor: pointer; }
.mk-tr--open td { vertical-align: middle; }
.mk-tr--open:active { background: var(--green-50); }
.mk-row-button { min-height: 44px; padding: 0; border: 0; background: none; color: var(--poliland-green); font: inherit; font-weight: 700; cursor: pointer; }
.mk-chevron { margin-left: var(--space-2); color: var(--poliland-green); font-weight: 700; }

.mk-detail__total { display: flex; justify-content: space-between; gap: var(--space-3); margin: 0 0 var(--space-3); color: var(--text-secondary); font-size: var(--text-sm); }
.mk-detail__total strong { color: var(--poliland-green); font-size: var(--text-md); }
.mk-detail { list-style: none; margin: 0; padding: 0; }
.mk-detail li { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--space-3); padding: var(--space-3) 0; border-top: 1px solid var(--border-default); }
.mk-detail li > span { display: grid; gap: 2px; min-width: 0; }
.mk-detail strong, .mk-detail b { font-size: var(--text-sm); }
.mk-detail b { white-space: nowrap; font-variant-numeric: lining-nums tabular-nums; }
.mk-detail small { color: var(--text-secondary); font-size: var(--text-xs); }

@keyframes bar-grow { from { transform: scaleY(0); } }
@keyframes bar-grow-x { from { transform: scaleX(0); } }
</style>
