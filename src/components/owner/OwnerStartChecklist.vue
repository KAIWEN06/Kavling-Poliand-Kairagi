<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StartChecklist, { type StartStep } from '@/components/common/StartChecklist.vue'
import { restartCoachMarks, useTourSeen } from '@/composables/useCoachMarks'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useVisitedPages } from '@/composables/useVisitedPages'

/**
 * Pemilik kebanyakan memantau, jadi langkahnya dicentang saat halaman kerja
 * pertama kali dibuka. Dicatat per akun di perangkat ini.
 */
const TRACKED = ['/owner/kavling', '/owner/penjualan', '/owner/data/pembeli'] as const

const router = useRouter()
const tourSeen = useTourSeen()
const { profile } = useCurrentUser()
const seen = useVisitedPages('owner', TRACKED)

const steps = computed<StartStep[]>(() => {
  return [
    {
      key: 'tour',
      title: 'Kenali menu utama',
      hint: 'Tur singkat, setengah menit.',
      done: tourSeen.value,
      run: restartCoachMarks,
    },
    {
      key: 'lots',
      title: 'Cek stok kaveling',
      hint: 'Mana yang Tersedia, Dipesan, dan Terjual.',
      done: seen(TRACKED[0]),
      run: () => void router.push(TRACKED[0]),
    },
    {
      key: 'sales',
      title: 'Lihat angka penjualan',
      hint: 'Grafik dan uang masuk terbaru.',
      done: seen(TRACKED[1]),
      run: () => void router.push(TRACKED[1]),
    },
    {
      key: 'buyers',
      title: 'Telusuri data pembeli',
      hint: 'Riwayat pembelian dan pembayaran tiap pembeli.',
      done: seen(TRACKED[2]),
      run: () => void router.push(TRACKED[2]),
    },
  ]
})

const visible = computed(() => Boolean(profile.value?.id) && steps.value.some((step) => !step.done))
</script>

<template>
  <StartChecklist v-if="visible" :steps="steps" />
</template>
