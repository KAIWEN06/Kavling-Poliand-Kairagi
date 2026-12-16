<template>
  <Reveal :order="3">
    <section class="mk-section">
      <SectionHeader title="Perlu perhatian" />
      <p v-if="!alerts.length" class="mk-card hd-calm">
        <IonIcon :icon="checkmarkCircleOutline" aria-hidden="true" /> Tidak ada yang tertunda saat ini.
      </p>
      <ul v-else class="hd-list">
        <li v-for="item in alerts" :key="item.label">
          <button type="button" class="hd-row" @click="go(item.path, item.query)">
            <strong :class="['hd-count', { 'is-urgent': item.urgent }]">{{ item.count }}</strong>
            <span><b>{{ item.label }}</b><small>{{ item.hint }}</small></span>
            <IonIcon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </section>
  </Reveal>
</template>

<script setup lang="ts">
import { IonIcon } from '@ionic/vue'
import { checkmarkCircleOutline, chevronForwardOutline } from 'ionicons/icons'
import Reveal from '@/components/ui/Reveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useHeadDashboardContext } from './headDashboardContext'

const { alerts, go } = useHeadDashboardContext()
</script>

<style scoped src="./headWidgets.css"></style>
