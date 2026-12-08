import { computed, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useIonRouter } from '@ionic/vue'

import { ROUTE_LABELS } from '@/utils/routeLabels'

/**
 * Nama halaman yang akan dibuka `useSmartBack`, atau '' bila tidak dikenal.
 * `fallback` harus sama dengan yang diberikan ke useSmartBack.
 */
export function useBackLabel(fallback: () => string | undefined) {
  const router = useRouter()
  const ionRouter = useIonRouter()

  function targetPath() {
    const previous = window.history.state?.back as string | null | undefined
    return ionRouter.canGoBack() && previous ? previous : fallback()
  }

  /* Halaman Ionic tetap hidup di belakang layar, jadi tujuan dibaca ulang saat halaman ini dibuka lagi. */
  const ownPath = router.currentRoute.value.path
  const target = ref(targetPath())
  onUnmounted(router.afterEach((to) => {
    if (to.path === ownPath) target.value = targetPath()
  }))

  return computed(() => {
    const name = target.value ? router.resolve(target.value).name : undefined
    return (name && ROUTE_LABELS[String(name)]) || ''
  })
}
