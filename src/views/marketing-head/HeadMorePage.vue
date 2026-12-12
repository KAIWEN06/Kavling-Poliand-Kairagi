<template>
  <MoreMenu
    tab-variant="head"
    heading="Menu kepala marketing lainnya"
    :groups="groups"
    logout-message="Anda perlu masuk lagi untuk membuka panel kepala pemasaran."
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import MoreMenu, { type MoreMenuItem } from '@/components/marketing/shared/MoreMenu.vue'
import { useMarketingTaskBadges } from '@/composables/useMarketingTaskBadges'

const { counts: badgeCounts } = useMarketingTaskBadges()

const GROUPS: { title: string; items: MoreMenuItem[] }[] = [
  {
    title: 'Transaksi',
    items: [
      { id: 'spk', label: 'Status SPK', gold: true, route: '/kepala-marketing/spk' },
      { id: 'pembayaran', label: 'Pembayaran', route: '/kepala-marketing/pembayaran' },
      { id: 'komisi', label: 'Komisi', gold: true, route: '/kepala-marketing/komisi' },
    ],
  },
  {
    title: 'Pantauan',
    items: [
      { id: 'lokasi', label: 'Asal konsumen', gold: true, route: '/kepala-marketing/laporan?tab=regions' },
      { id: 'minat', label: 'Performa', route: '/kepala-marketing/laporan?tab=performance' },
      { id: 'denah', label: 'Denah', route: '/kepala-marketing/siteplan' },
    ],
  },
  {
    title: 'Akun dan bantuan',
    items: [{ id: 'pengaturan', label: 'Pengaturan', route: '/pengaturan' }],
  },
]

const groups = computed(() =>
  GROUPS.map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, badge: badgeCounts.value[item.id as keyof typeof badgeCounts.value] })),
  })),
)
</script>
