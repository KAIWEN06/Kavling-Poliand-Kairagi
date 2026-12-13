<template>
  <!-- Menu Lainnya Kepala Marketing dan Pemilik: grid ikon yang sama dengan Lainnya Admin. -->
  <MarketingPageLayout title="Lainnya" :tab-variant="tabVariant" :refreshable="false" bare>
    <h1 class="sr-only">{{ heading }}</h1>

    <div class="more">
      <section v-for="group in groups" :key="group.title" :aria-label="group.title">
        <SectionHeader :title="group.title" />
        <HomeMenu class="more__menu" align-start :play="menuPlay" :items="group.items" :label="`Menu ${group.title.toLowerCase()}`" @select="open" />
      </section>
    </div>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useIonRouter } from '@ionic/vue'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'

export type MoreMenuItem = { id: MenuIllustrationName; label: string; route: string; gold?: boolean; badge?: number }

const props = defineProps<{
  tabVariant: 'head' | 'owner'
  heading: string
  groups: { title: string; items: MoreMenuItem[] }[]
}>()

const router = useIonRouter()
const menuPlay = ref(false)
let menuFrame = 0

function open(id: MenuIllustrationName) {
  const action = props.groups.flatMap((group) => group.items).find((item) => item.id === id)
  if (action) router.push(action.route)
}

onMounted(() => {
  // Satu frame setelah tampil, agar menu punya keadaan awal untuk dianimasikan.
  menuFrame = requestAnimationFrame(() => {
    menuFrame = requestAnimationFrame(() => { menuPlay.value = true })
  })
})
onBeforeUnmount(() => cancelAnimationFrame(menuFrame))
</script>

<style scoped>
.more { display: grid; gap: 12px; min-width: 0; }
.more section { min-width: 0; }
.more :deep(.sec-head) { margin-bottom: 0; }
/* Menu selebar layar, melewati jarak samping 20px milik halaman. */
.more__menu { margin: 0 -20px; }
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
</style>
