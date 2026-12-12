<template>
  <MoreMenu
    tab-variant="owner"
    heading="Menu pemilik lainnya"
    :groups="GROUPS"
    logout-message="Anda perlu masuk lagi untuk membuka panel pemilik."
  />
</template>

<script setup lang="ts">
import MoreMenu, { type MoreMenuItem } from '@/components/marketing/shared/MoreMenu.vue'

// Owner hanya memantau; hak aksesnya diatur di router/access.ts.
const GROUPS: { title: string; items: MoreMenuItem[] }[] = [
  {
    title: 'Data',
    items: [{ id: 'pembeli', label: 'Data pembeli', gold: true, route: '/owner/data/pembeli' }],
  },
  {
    title: 'Tim dan akun',
    items: [
      { id: 'tim', label: 'Akses tim', route: '/admin/akses-tim' },
      { id: 'pengaturan', label: 'Pengaturan', route: '/pengaturan' },
    ],
  },
]
</script>
