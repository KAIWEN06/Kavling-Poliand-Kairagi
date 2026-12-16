<template>
  <ScrollReveal>
    <section class="mk-section">
      <SectionHeader title="Perkembangan klien">
        <button type="button" class="mk-link" @click="go('/kepala-marketing/clients')">Semua klien</button>
      </SectionHeader>
      <p class="mk-muted">{{ s.total_clients }} klien tim pemasaran, {{ s.new_clients }} baru pada periode ini.</p>
      <ul class="hd-list">
        <li v-for="stage in stages" :key="stage.label">
          <button type="button" class="hd-stage" @click="go('/kepala-marketing/clients', { crm: stage.filter })">
            <span>{{ stage.label }}</span>
            <strong>{{ stage.count }}</strong>
            <span class="hd-track" aria-hidden="true">
              <span :style="{ transform: `scaleX(${stage.count / largestStage})` }" />
            </span>
          </button>
        </li>
      </ul>
    </section>
  </ScrollReveal>
</template>

<script setup lang="ts">
import ScrollReveal from '@/components/ui/ScrollReveal.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useHeadDashboardContext } from './headDashboardContext'

const { s, stages, largestStage, go } = useHeadDashboardContext()
</script>

<style scoped src="./headWidgets.css"></style>
