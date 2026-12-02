<template>
  <section class="guide-card" aria-label="Pengaturan dan bantuan">
    <SectionHeader title="Pengaturan dan bantuan" />
    <p class="guide-desc">Kata sandi, hubungi kami, kebijakan privasi, dan versi aplikasi.</p>
    <button type="button" class="guide-btn" @click="router.push('/pengaturan')">
      <ion-icon :icon="settingsOutline" aria-hidden="true" />
      Buka pengaturan
    </button>
    <button type="button" class="guide-btn" @click="restart">
      <ion-icon :icon="compassOutline" aria-hidden="true" />
      Lihat panduan
    </button>
  </section>
</template>

<script setup lang="ts">
import { IonIcon, useIonRouter } from '@ionic/vue'
import { compassOutline, settingsOutline } from 'ionicons/icons'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { restartCoachMarks as restart } from '@/composables/useCoachMarks'

const router = useIonRouter()
</script>

<style scoped>
.guide-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.guide-desc {
  margin: 0;
  color: var(--text-secondary);
  font-size: 0.8125rem;
  line-height: 1.5;
}

.guide-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 48px;
  border: 1.5px solid var(--poliland-green);
  border-radius: var(--radius-control);
  background: var(--surface-primary);
  color: var(--poliland-green);
  font: 600 14px/1 var(--font-ui);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform 140ms var(--ease-out, ease-out), background-color 140ms var(--ease-out, ease-out);
}

.guide-btn ion-icon { font-size: 1.25rem; }
.guide-btn:active { transform: scale(0.97); background: var(--green-50); }
.guide-btn:focus-visible { outline: 3px solid var(--poliland-gold); outline-offset: 2px; }
</style>
