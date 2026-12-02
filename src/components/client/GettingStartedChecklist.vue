<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import StartChecklist, { type StartStep } from '@/components/common/StartChecklist.vue'
import { useClientProfileGate } from '@/composables/useClientProfileGate'
import { useFavorites } from '@/composables/useFavorites'
import { restartCoachMarks, useTourSeen } from '@/composables/useCoachMarks'

/**
 * Langkah awal pembeli baru. Hanya tampil sebelum ada SPK atau pembelian;
 * setelah itu kartu Perjalanan pembelian mengambil alih.
 */
const router = useRouter()
const tourSeen = useTourSeen()
const { needsCompletion, checked: profileChecked, check: checkProfile } = useClientProfileGate()
const { ids: favoriteIds, status: favoriteStatus, load: loadFavorites } = useFavorites()

const steps = computed<StartStep[]>(() => {
  const list: StartStep[] = [
    {
      key: 'tour',
      title: 'Kenali menu utama',
      hint: 'Tur singkat, setengah menit.',
      done: tourSeen.value,
      run: restartCoachMarks,
    },
    {
      key: 'profile',
      title: 'Lengkapi data diri',
      hint: 'Wajib diisi sebelum mengajukan SPK.',
      done: profileChecked.value ? !needsCompletion.value : null,
      run: () => void router.push('/akun?lengkapi=1'),
    },
  ]
  // Tabel favorit bisa belum dimigrasikan; langkahnya disembunyikan, bukan dibiarkan mati.
  if (favoriteStatus.value !== 'unavailable') {
    list.push({
      key: 'favorite',
      title: 'Simpan kaveling incaran',
      hint: 'Ketuk ikon hati agar mudah dibandingkan.',
      done: favoriteStatus.value === 'ready' ? favoriteIds.value.length > 0 : null,
      run: () => void router.push('/client/kavling'),
    })
  }
  list.push({
    key: 'spk',
    title: 'Ajukan SPK pertama',
    hint: 'Pilih yang berstatus Tersedia, lalu ajukan dari halaman detailnya.',
    done: false,
    run: () => void router.push(favoriteIds.value.length ? '/client/favorit' : '/client/kavling'),
  })
  return list
})

onMounted(() => {
  void checkProfile()
  void loadFavorites()
})

/** Dipanggil Beranda saat halaman dibuka lagi, mis. setelah mengisi data diri. */
defineExpose({ refresh: () => Promise.all([checkProfile(), loadFavorites()]) })
</script>

<template>
  <StartChecklist :steps="steps" />
</template>
