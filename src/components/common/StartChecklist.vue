<script setup lang="ts">
import { computed } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmark, chevronForward } from 'ionicons/icons'

export interface StartStep {
  key: string
  title: string
  hint: string
  /** null: status belum diketahui. */
  done: boolean | null
  run: () => void
}

const props = defineProps<{ steps: StartStep[] }>()

const doneCount = computed(() => props.steps.filter((step) => step.done).length)
const currentKey = computed(() => props.steps.find((step) => step.done === false)?.key ?? null)
const percent = computed(() => Math.round((doneCount.value / Math.max(1, props.steps.length)) * 100))
</script>

<template>
  <section class="start" aria-labelledby="start-title">
    <header class="start__head">
      <h2 id="start-title">Mulai di sini</h2>
      <span class="start__count">{{ doneCount }} dari {{ steps.length }} selesai</span>
    </header>
    <div
      class="start__bar"
      role="progressbar"
      aria-label="Langkah awal selesai"
      :aria-valuenow="doneCount"
      aria-valuemin="0"
      :aria-valuemax="steps.length"
    >
      <span :style="{ transform: `scaleX(${percent / 100})` }" />
    </div>

    <ol class="start__list">
      <li v-for="(step, index) in steps" :key="step.key">
        <button
          type="button"
          class="start__item"
          :class="{ 'is-done': step.done, 'is-current': step.key === currentKey }"
          :aria-current="step.key === currentKey ? 'step' : undefined"
          @click="step.run"
        >
          <span class="start__mark" aria-hidden="true">
            <ion-icon v-if="step.done" :icon="checkmark" />
            <template v-else>{{ index + 1 }}</template>
          </span>
          <span class="start__text">
            <span class="start__title">
              {{ step.title }}<span v-if="step.done" class="sr-only">, selesai</span>
            </span>
            <span v-if="!step.done" class="start__hint">{{ step.hint }}</span>
          </span>
          <ion-icon v-if="!step.done" :icon="chevronForward" class="start__go" aria-hidden="true" />
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.start {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--border-default, #eae7e0);
  border-radius: var(--radius-card, 16px);
  background: var(--surface-primary, #fff);
  color: var(--text-primary, #252525);
}

.start__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 12px;
}

.start h2 {
  margin: 0;
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 1.125rem;
  font-weight: 700;
}

.start__count {
  color: var(--poliland-green, #355a2c);
  font-size: 0.8125rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.start__bar {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--green-50, #eef3ec);
}

.start__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--poliland-green, #355a2c);
  transform-origin: left center;
  transition: transform var(--dur-slow, 420ms) var(--ease-out, ease-out);
}

.start__list {
  display: grid;
  margin: 0;
  padding: 0;
  list-style: none;
}

.start__item {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 8px 4px;
  border: 0;
  border-radius: 12px;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 140ms var(--ease-out, ease-out),
    background-color 140ms var(--ease-out, ease-out);
}

.start__item:active { transform: scale(0.97); background: var(--green-50, #eef3ec); }
.start__item:focus-visible { outline: 3px solid var(--poliland-gold, #c99a3d); outline-offset: 2px; }

@media (hover: hover) and (pointer: fine) {
  .start__item:hover { background: var(--green-50, #eef3ec); }
}

.start__mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1.5px solid var(--border-default, #eae7e0);
  border-radius: 50%;
  color: var(--text-secondary, #5f5f66);
  font-size: 0.75rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  transition:
    background-color var(--dur-base, 240ms) var(--ease-out, ease-out),
    border-color var(--dur-base, 240ms) var(--ease-out, ease-out);
}

.start__mark ion-icon { font-size: 1rem; }

.start__text {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.start__title {
  font-size: 0.875rem;
  font-weight: 600;
}

.start__hint {
  color: var(--text-secondary, #5f5f66);
  font-size: 0.8125rem;
  line-height: 1.45;
}

.start__go {
  color: var(--text-secondary, #5f5f66);
  font-size: 1.125rem;
}

.is-current .start__mark {
  border: 2px solid var(--poliland-green, #355a2c);
  color: var(--poliland-green, #355a2c);
}

.is-current .start__title { font-weight: 800; }
.is-current .start__go { color: var(--poliland-green, #355a2c); }

.is-done .start__mark {
  border-color: var(--poliland-green, #355a2c);
  background: var(--poliland-green, #355a2c);
  color: #fff;
}

.is-done .start__title { color: var(--text-secondary, #5f5f66); }

@media (prefers-reduced-motion: reduce) {
  .start__bar span,
  .start__mark { transition: none; }
}
</style>
