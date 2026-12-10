import { useIonRouter } from '@ionic/vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { authService } from '@/services/auth/authService'

/**
 * Satu-satunya mekanisme "kembali" di aplikasi.
 *  1. Ada riwayat navigasi  -> kembali ke halaman sebelumnya (bukan paksa ke Dashboard).
 *  2. Tidak ada riwayat     -> fallback aman (halaman induk yang diberikan,
 *                              atau beranda sesuai role), memakai replace
 *                              agar tidak membuat loop riwayat.
 */
export function useSmartBack(fallback?: () => string | undefined) {
  const ionRouter = useIonRouter()
  const { profile } = useCurrentUser()

  function resolveFallback(): string {
    return fallback?.() || authService.getRoleHomePath(profile.value?.role ?? null) || '/home'
  }

  function goBack() {
    if (ionRouter.canGoBack()) {
      ionRouter.back()
      return
    }
    ionRouter.replace(resolveFallback())
  }

  return { goBack }
}

/**
 * Untuk tombol "kembali" yang tujuannya sudah pasti (mis. "Semua bagian").
 * Jangan pakai `router.push` di tombol seperti itu: riwayat bertambah, lalu
 * tombol kembali di halaman tujuan membawa pengguna ke sini lagi (berputar).
 *  - Halaman sebelumnya memang tujuan itu -> mundur.
 *  - Bukan                               -> ganti entri saat ini.
 */
export function useBackTo() {
  const router = useRouter()

  return function backTo(target: RouteLocationRaw): void {
    const previous: unknown = window.history.state?.back
    if (typeof previous === 'string' && router.resolve(previous).fullPath === router.resolve(target).fullPath) {
      router.back()
      return
    }
    void router.replace(target)
  }
}
