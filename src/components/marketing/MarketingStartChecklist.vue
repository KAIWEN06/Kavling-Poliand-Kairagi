<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import StartChecklist, { type StartStep } from '@/components/common/StartChecklist.vue'
import { restartCoachMarks, useTourSeen } from '@/composables/useCoachMarks'
import { getMarketingStartProgress, type MarketingStartProgress } from '@/services/marketing/marketingCrmService'

/** Langkah awal pemasar baru. Hilang sendiri setelah semua langkah selesai. */
const router = useRouter()
const tourSeen = useTourSeen()
const progress = ref<MarketingStartProgress | null>(null)

async function refresh() {
  try {
    progress.value = await getMarketingStartProgress()
  } catch (error) {
    // Gagal memuat: kartu tidak ditampilkan, Beranda tetap jalan.
    console.error('[Beranda Marketing] Gagal memuat langkah awal:', error)
  }
}

const steps = computed<StartStep[]>(() => {
  const p = progress.value
  return [
    {
      key: 'tour',
      title: 'Kenali menu utama',
      hint: 'Tur singkat, setengah menit.',
      done: tourSeen.value,
      run: restartCoachMarks,
    },
    {
      key: 'client',
      title: 'Tambah klien pertama',
      hint: 'Mulai dari calon pembeli yang sedang Anda dekati.',
      done: p ? p.hasClient : null,
      run: () => void router.push('/marketing/clients/new'),
    },
    {
      key: 'followup',
      title: 'Catat tindak lanjut',
      hint: 'Simpan hasil telepon atau kunjungan agar jadwal berikutnya teringat.',
      done: p ? p.hasFollowup : null,
      run: () => void router.push('/marketing/tindak-lanjut'),
    },
    {
      key: 'spk',
      title: 'Ajukan SPK untuk klien',
      hint: 'Buka detail klien, pilih kaveling Tersedia, lalu ajukan.',
      done: p ? p.hasSpk : null,
      run: () => void router.push('/marketing/clients'),
    },
  ]
})

const visible = computed(() => progress.value !== null && steps.value.some((step) => !step.done))

onMounted(refresh)
defineExpose({ refresh })
</script>

<template>
  <StartChecklist v-if="visible" :steps="steps" />
</template>
