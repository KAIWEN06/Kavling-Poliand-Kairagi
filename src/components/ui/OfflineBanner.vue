<template>
  <Transition name="offline">
    <div v-if="!online" class="offline-bar" role="alert">
      <svg class="offline-bar__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        <path d="M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
      <span class="offline-bar__text">Tidak ada koneksi. Data yang tampil mungkin belum terbaru.</span>
      <button class="offline-bar__btn" type="button" :disabled="checking" @click="recheck">
        {{ checking ? 'Memeriksa' : 'Coba lagi' }}
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { useNetworkStatus } from '@/composables/useNetworkStatus'
import { useToast } from '@/composables/useToast'

const { online, checking, recheck } = useNetworkStatus()
const toast = useToast()

watch(online, (now, before) => {
  if (now && !before) toast.success('Terhubung kembali.', { key: 'network-restored' })
})
</script>

<style scoped>
.offline-bar {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 20000;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: calc(var(--safe-top, 0px) + 8px) 16px 8px;
  background: var(--surface-forest, #1f3519);
  color: var(--on-forest, #fff);
  font: 600 13px/1.35 var(--font-ui);
}
.offline-bar__icon { flex: none; width: 20px; height: 20px; color: var(--poliland-gold-soft, #f4d69a); }
.offline-bar__text { flex: 1; min-width: 0; }
.offline-bar__btn {
  flex: none;
  min-height: 44px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: var(--poliland-gold);
  color: var(--ink, #1b2a17);
  font: 700 13px var(--font-ui);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-fast, 120ms) var(--ease-out, ease-out);
}
.offline-bar__btn:active { transform: scale(0.96); }
.offline-bar__btn:disabled { opacity: 0.7; }
.offline-bar__btn:focus-visible { outline: 2px solid var(--on-forest, #fff); outline-offset: 2px; }

.offline-enter-active, .offline-leave-active {
  transition: transform var(--dur-base, 220ms) var(--ease-out, ease-out), opacity var(--dur-base, 220ms) var(--ease-out, ease-out);
}
.offline-enter-from, .offline-leave-to { transform: translateY(-100%); opacity: 0; }
@media (prefers-reduced-motion: reduce) {
  .offline-enter-active, .offline-leave-active { transition: opacity 120ms linear; }
  .offline-enter-from, .offline-leave-to { transform: none; }
}
</style>
