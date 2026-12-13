<script setup lang="ts">
// Asal satu angka ringkasan: tiap baris menyumbang ke total di bawahnya.
// Baris yang punya data bisa diketuk untuk melihat daftarnya.
export interface FigureSource {
  key: string
  label: string
  hint?: string
  value: string
  pickable?: boolean
}

defineProps<{ title: string; rows: FigureSource[]; totalLabel: string; total: string; active?: string }>()
const emit = defineEmits<{ pick: [key: string] }>()
</script>

<template>
  <div class="figure-sources">
    <h3>{{ title }}</h3>
    <ul>
      <li v-for="row in rows" :key="row.key">
        <component
          :is="row.pickable === false ? 'div' : 'button'"
          :type="row.pickable === false ? undefined : 'button'"
          class="fs-row"
          :aria-pressed="row.pickable === false ? undefined : active === row.key"
          @click="row.pickable === false || emit('pick', row.key)"
        >
          <span><b>{{ row.label }}</b><small v-if="row.hint">{{ row.hint }}</small></span>
          <strong>{{ row.value }}</strong>
          <i aria-hidden="true">{{ row.pickable === false ? '' : '›' }}</i>
        </component>
      </li>
    </ul>
    <p class="fs-total"><span>{{ totalLabel }}</span><strong>{{ total }}</strong></p>
  </div>
</template>

<style scoped>
.figure-sources { border: 1px solid var(--border-default); border-radius: 12px; overflow: hidden; }
h3 { margin: 0; padding: 12px; font-size: var(--text-sm); font-weight: 700; color: var(--text-primary); }
ul { list-style: none; margin: 0; padding: 0; }
li { border-top: 1px solid var(--border-default); }
.fs-row { display: grid; width: 100%; min-height: 52px; grid-template-columns: minmax(0, 1fr) auto 12px; align-items: center; gap: 8px; padding: 8px 12px; border: 0; background: none; color: var(--text-primary); font: inherit; font-size: var(--text-sm); text-align: left; }
button.fs-row { cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
button.fs-row:active, .fs-row[aria-pressed='true'] { background: var(--green-50); }
.fs-row:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
.fs-row span { display: flex; min-width: 0; flex-direction: column; }
.fs-row b { font-weight: 600; }
.fs-row small { color: var(--text-secondary); font-size: var(--text-xs); }
.fs-row strong, .fs-total strong { font-variant-numeric: lining-nums tabular-nums; text-align: right; }
.fs-row i { color: var(--poliland-green); font-style: normal; font-weight: 700; }
.fs-total { display: flex; justify-content: space-between; gap: 12px; margin: 0; padding: 12px 32px 12px 12px; border-top: 2px solid var(--poliland-green); font-size: var(--text-sm); font-weight: 700; }
.fs-total strong { color: var(--poliland-green); }
</style>
