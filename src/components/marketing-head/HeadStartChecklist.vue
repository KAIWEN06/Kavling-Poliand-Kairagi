<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StartChecklist, { type StartStep } from '@/components/common/StartChecklist.vue'
import { restartCoachMarks, useTourSeen } from '@/composables/useCoachMarks'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useVisitedPages } from '@/composables/useVisitedPages'

/**
 * Kepala Marketing kebanyakan memantau, jadi langkahnya dicentang saat halaman kerja
 * pertama kali dibuka. Dicatat per akun di perangkat ini.
 */
const TRACKED = ['/kepala-marketing/perkembangan', '/kepala-marketing/spk', '/kepala-marketing/laporan'] as const

const router = useRouter()
const tourSeen = useTourSeen()
const { profile } = useCurrentUser()
const seen = useVisitedPages('head', TRACKED)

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
      key: 'progress',
      title: 'Cek progres tiap pemasar',
      hint: 'Lihat siapa yang perlu dibantu menindaklanjuti klien.',
      done: seen(TRACKED[0]),
      run: () => void router.push(TRACKED[0]),
    },
    {
      key: 'spk',
      title: 'Pantau pengajuan SPK',
      hint: 'Status SPK dari seluruh tim ada di satu daftar.',
      done: seen(TRACKED[1]),
      run: () => void router.push(TRACKED[1]),
    },
    {
      key: 'report',
      title: 'Buka laporan bulanan',
      hint: 'Rekap penjualan tim per periode.',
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
