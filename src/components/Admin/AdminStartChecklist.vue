<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import StartChecklist, { type StartStep } from '@/components/common/StartChecklist.vue'
import { restartCoachMarks, useTourSeen } from '@/composables/useCoachMarks'
import { getAdminStartProgress, type AdminStartProgress } from '@/services/Admin/adminStartService'

/** Langkah awal Admin. Hilang sendiri setelah semua langkah selesai. */
const router = useRouter()
const tourSeen = useTourSeen()
const progress = ref<AdminStartProgress | null>(null)

async function refresh() {
  try {
    progress.value = await getAdminStartProgress()
  } catch (error) {
    // Gagal memuat: kartu tidak ditampilkan, Beranda tetap jalan.
    console.error('[Beranda Admin] Gagal memuat langkah awal:', error)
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
      key: 'bank',
      title: 'Tambah rekening transfer',
      hint: 'Pembeli melihat rekening ini saat membayar.',
      done: p ? p.hasBankAccount : null,
      run: () => void router.push('/admin/keuangan?tab=banks'),
    },
    {
      key: 'team',
      title: 'Buat akun pemasar',
      hint: 'Pemasar mencatat klien dan mengajukan SPK dari akunnya.',
      done: p ? p.hasMarketer : null,
      run: () => void router.push('/admin/akses-tim'),
    },
    {
      key: 'spk',
      title: 'Tinjau SPK pertama',
      hint: 'Pengajuan dari pembeli dan pemasar menunggu di sini.',
      done: p ? p.hasReviewedSpk : null,
      run: () => void router.push('/admin/spk'),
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
