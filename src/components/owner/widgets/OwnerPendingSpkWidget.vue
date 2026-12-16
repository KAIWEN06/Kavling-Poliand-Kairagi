<template>
  <div v-if="pendingSpk" class="ow-pad">
    <button type="button" class="ow-task" @click="go('/owner/data/pembeli', { spk: 'menunggu' })">
      <span><strong>{{ pendingSpk }} SPK</strong> menunggu keputusan Admin</span>
      <span aria-hidden="true">›</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { useOwnerDashboardContext } from './ownerDashboardContext'

const { pendingSpk, go } = useOwnerDashboardContext()
</script>

<style scoped>
.ow-pad { margin: 0; padding: 10px 12px 0; }
.ow-task { display: flex; width: 100%; min-height: 52px; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border: 1px solid var(--border-default); border-radius: 12px; background: var(--gold-50); color: var(--text-primary); font: 500 var(--text-sm)/1.4 var(--font-ui); text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
.ow-task:active { transform: scale(0.98); }
.ow-task:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
</style>
