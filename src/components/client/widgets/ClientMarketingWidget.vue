<template>
  <MyMarketingCard ref="card" />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import MyMarketingCard from '@/components/client/MyMarketingCard.vue'
import { useClientDashboardContext } from './clientDashboardContext'

const { refreshTick } = useClientDashboardContext()
const card = ref<InstanceType<typeof MyMarketingCard> | null>(null)

watch(refreshTick, () => void card.value?.refresh())
</script>
