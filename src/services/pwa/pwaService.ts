import { ref, readonly } from 'vue'
import { Capacitor } from '@capacitor/core'
import { appPath } from '@/utils/appBase'

/**
 * PWA: pendaftaran service worker, tombol "Pasang aplikasi", dan pembaruan.
 * Semua fungsi aman dipanggil di APK dan dev server: tidak melakukan apa pun di sana.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const canInstall = ref(false)
const updateReady = ref(false)
const installed = ref(false)

let deferredPrompt: BeforeInstallPromptEvent | null = null
let waitingWorker: ServiceWorker | null = null
let started = false

const isWeb = () => Capacitor.getPlatform() === 'web'

/** True bila aplikasi dibuka dari ikon layar utama (bukan tab browser). */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true
}

/** iPhone dan iPad tidak punya prompt pasang; pengguna harus lewat menu Bagikan. */
export function isIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return ios && !/CriOS|FxiOS|EdgiOS/.test(ua)
}

function trackWaiting(registration: ServiceWorkerRegistration) {
  const mark = (worker: ServiceWorker | null) => {
    if (!worker) return
    waitingWorker = worker
    updateReady.value = true
  }

  // Versi baru sudah menunggu dari kunjungan sebelumnya.
  if (registration.waiting && navigator.serviceWorker.controller) mark(registration.waiting)

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing
    if (!worker) return
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) mark(worker)
    })
  })
}

export function startPwa(): void {
  if (started || typeof window === 'undefined' || !isWeb()) return
  started = true

  installed.value = isStandalone()

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    canInstall.value = true
  })

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    canInstall.value = false
    installed.value = true
  })

  // Chunk lama sudah dihapus dari server setelah rilis baru: muat ulang sekali, bukan layar kosong.
  window.addEventListener('vite:preloadError', (event) => {
    const KEY = 'poliland_preload_reload'
    try {
      if (sessionStorage.getItem(KEY) === '1') return
      sessionStorage.setItem(KEY, '1')
    } catch {
      return
    }
    event.preventDefault()
    window.location.reload()
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(appPath('sw.js'), { scope: appPath('') })
      .then((registration) => {
        trackWaiting(registration)
        // Cek versi baru setiap aplikasi kembali ke layar, bukan hanya saat dibuka dari nol.
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') registration.update().catch(() => undefined)
        })
      })
      .catch(() => undefined)
  })

  let reloading = false
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading || !updateReady.value) return
    reloading = true
    window.location.reload()
  })
}

/** Memunculkan dialog pasang bawaan browser. Mengembalikan true bila pengguna menyetujui. */
export async function promptInstall(): Promise<boolean> {
  if (!deferredPrompt) return false
  const promptEvent = deferredPrompt
  deferredPrompt = null
  canInstall.value = false
  await promptEvent.prompt()
  const choice = await promptEvent.userChoice
  return choice.outcome === 'accepted'
}

/** Mengaktifkan versi baru lalu memuat ulang halaman. */
export function applyUpdate(): void {
  if (waitingWorker) waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  else window.location.reload()
}

export const pwaState = {
  canInstall: readonly(canInstall),
  updateReady: readonly(updateReady),
  installed: readonly(installed),
}
