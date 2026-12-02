<template>
  <Transition name="coach-fade">
    <div v-if="active" class="coach" role="dialog" aria-modal="true" :aria-label="step?.title">
      <!-- Spotlight: tombol itu sendiri, mengetuknya sama dengan Lanjut. -->
      <button
        v-if="rect"
        type="button"
        class="coach-spot"
        :style="spotStyle"
        :aria-label="`${step?.title}. Ketuk untuk lanjut`"
        @click="next"
      />
      <div v-else class="coach-dim" />

      <div ref="cardEl" class="coach-card" :class="{ 'is-center': !rect }" :style="cardStyle" :key="index">
        <p class="coach-count tabular-nums">{{ index + 1 }} dari {{ total }}</p>
        <h2 class="coach-title">{{ index === 0 && !rect ? greeting : step?.title }}</h2>
        <p class="coach-body">{{ step?.body }}</p>

        <div class="coach-dots" aria-hidden="true">
          <span v-for="n in total" :key="n" :class="{ on: n - 1 === index, done: n - 1 < index }" />
        </div>

        <div class="coach-actions">
          <button v-if="!isLast" type="button" class="coach-skip" @click="skip">Lewati</button>
          <button v-else-if="index > 0" type="button" class="coach-skip" @click="back">Kembali</button>
          <button ref="nextBtn" type="button" class="coach-next" @click="next">
            {{ isLast ? 'Mulai' : 'Lanjut' }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCoachMarks } from '@/composables/useCoachMarks'
import { useCurrentUser } from '@/composables/useCurrentUser'

const { active, index, step, total, isLast, next, back, skip } = useCoachMarks()
const { firstName } = useCurrentUser()

const rect = ref<DOMRect | null>(null)
const vw = ref(window.innerWidth)
const vh = ref(window.innerHeight)
const nextBtn = ref<HTMLButtonElement | null>(null)

const PAD = 6
const greeting = computed(() => `Halo, ${firstName.value}`)

function findTarget(selector?: string): DOMRect | null {
  if (!selector) return null
  // Beberapa halaman bisa tertumpuk di router: ambil elemen yang benar-benar terlihat.
  for (const el of Array.from(document.querySelectorAll<HTMLElement>(selector))) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight) return r
  }
  return null
}

function measure() {
  vw.value = window.innerWidth
  vh.value = window.innerHeight
  rect.value = findTarget(step.value?.target)
}

const spotStyle = computed(() => {
  const r = rect.value
  if (!r) return {}
  return {
    width: `${r.width + PAD * 2}px`,
    height: `${r.height + PAD * 2}px`,
    transform: `translate(${r.left - PAD}px, ${r.top - PAD}px)`,
  }
})

const cardStyle = computed(() => {
  const r = rect.value
  if (!r) return {}
  const width = Math.min(vw.value - 32, 340)
  const center = r.left + r.width / 2
  const left = Math.min(Math.max(16, center - width / 2), vw.value - width - 16)
  const below = r.top < vh.value / 2
  return {
    width: `${width}px`,
    left: `${left}px`,
    ...(below ? { top: `${r.bottom + PAD + 14}px` } : { bottom: `${vh.value - r.top + PAD + 14}px` }),
    '--coach-arrow': `${Math.min(Math.max(22, center - left), width - 22)}px`,
  }
})

watch(
  [active, index],
  async () => {
    if (!active.value) return
    await nextTick()
    measure()
    nextBtn.value?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)

function onKey(e: KeyboardEvent) {
  if (!active.value) return
  if (e.key === 'Escape') skip()
  else if (e.key === 'ArrowRight' || e.key === 'Enter') next()
  else if (e.key === 'ArrowLeft') back()
}

onMounted(() => {
  window.addEventListener('resize', measure)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', measure)
  window.removeEventListener('keydown', onKey)
})
</script>

<style scoped>
.coach {
  position: fixed;
  inset: 0;
  z-index: 20000;
  touch-action: manipulation;
}

.coach-dim {
  position: absolute;
  inset: 0;
  background: rgb(9 36 24 / 0.72);
}

.coach-spot {
  position: absolute;
  top: 0;
  left: 0;
  padding: 0;
  border: 2px solid var(--poliland-gold);
  border-radius: 16px;
  background: transparent;
  box-shadow: 0 0 0 100vmax rgb(9 36 24 / 0.72);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 380ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    width 380ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)),
    height 380ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1));
}

.coach-spot::after {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: inherit;
  border: 2px solid var(--poliland-gold);
  opacity: 0;
  animation: coach-pulse 1.6s var(--ease-out, ease-out) 3;
}

.coach-spot:active {
  filter: brightness(1.1);
}

.coach-card {
  position: absolute;
  padding: 16px 16px 14px;
  border: 1px solid var(--border-default);
  border-radius: 16px;
  background: var(--surface-primary);
  box-shadow: var(--shadow-md);
  animation: coach-card-in 320ms var(--ease-out, cubic-bezier(0.23, 1, 0.32, 1)) both;
}

.coach-card.is-center {
  top: 50%;
  left: 50%;
  width: min(calc(100vw - 40px), 340px);
  margin: 0;
  translate: -50% -50%;
  animation-name: coach-card-in-center;
}

.coach-count {
  margin: 0 0 4px;
  font: 600 11px/1.2 var(--font-ui);
  color: var(--text-secondary);
}

.coach-title {
  position: relative;
  margin: 0 0 6px;
  padding-bottom: 8px;
  font: 600 20px/1.2 var(--font-display);
  color: var(--text-primary);
}

.coach-title::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  width: 28px;
  height: 3px;
  border-radius: 2px;
  background: var(--poliland-gold);
}

.coach-body {
  margin: 0;
  font: 400 14px/1.5 var(--font-ui);
  color: var(--text-secondary);
}

.coach-dots {
  display: flex;
  gap: 5px;
  margin: 14px 0 12px;
}

.coach-dots span {
  width: 6px;
  height: 6px;
  border-radius: 3px;
  background: var(--border-default);
  transition:
    width 260ms var(--ease-out, ease-out),
    background-color 260ms var(--ease-out, ease-out);
}

.coach-dots span.done {
  background: var(--green-50);
  box-shadow: inset 0 0 0 1px var(--poliland-green);
}

.coach-dots span.on {
  width: 18px;
  background: var(--poliland-green);
}

.coach-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.coach-skip,
.coach-next {
  min-width: 44px;
  min-height: 44px;
  padding: 0 18px;
  border: 0;
  border-radius: 12px;
  font: 600 14px/1 var(--font-ui);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 140ms var(--ease-out, ease-out);
}

.coach-skip {
  background: transparent;
  color: var(--text-secondary);
}

.coach-next {
  margin-left: auto;
  background: var(--poliland-green);
  color: #fff;
}

.coach-skip:active,
.coach-next:active {
  transform: scale(0.95);
}

.coach-skip:focus-visible,
.coach-next:focus-visible,
.coach-spot:focus-visible {
  outline: 3px solid var(--poliland-gold);
  outline-offset: 2px;
}

.coach-fade-enter-active,
.coach-fade-leave-active {
  transition: opacity 240ms var(--ease-out, ease-out);
}

.coach-fade-enter-from,
.coach-fade-leave-to {
  opacity: 0;
}

@keyframes coach-pulse {
  0% { opacity: 0.9; transform: scale(1); }
  100% { opacity: 0; transform: scale(1.18); }
}

@keyframes coach-card-in {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: none; }
}

@keyframes coach-card-in-center {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .coach-spot,
  .coach-dots span { transition: none; }
  .coach-spot::after { animation: none; }
  .coach-card { animation: coach-fade-only 160ms linear both; }
  @keyframes coach-fade-only { from { opacity: 0; } to { opacity: 1; } }
}
</style>
