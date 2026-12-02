import { readonly, ref } from 'vue'

const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const checking = ref(false)
let started = false

/** Dikirim sekali setiap koneksi pulih, supaya halaman yang peduli bisa memuat ulang. */
export const NETWORK_RESTORED_EVENT = 'poliland:network-restored'

function setOnline(next: boolean) {
  if (online.value === next) return
  online.value = next
  if (next) window.dispatchEvent(new Event(NETWORK_RESTORED_EVENT))
}

/** Memastikan koneksi benar-benar ada: navigator.onLine bisa true walau tanpa internet. */
async function probe(): Promise<boolean> {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  if (!url || navigator.onLine === false) return false
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 6000)
  try {
    await fetch(`${url}/auth/v1/health`, { method: 'GET', cache: 'no-store', signal: controller.signal })
    return true
  } catch {
    return false
  } finally {
    window.clearTimeout(timer)
  }
}

function start() {
  if (started || typeof window === 'undefined') return
  started = true
  window.addEventListener('offline', () => setOnline(false))
  window.addEventListener('online', () => {
    void recheck()
  })
}

async function recheck() {
  if (checking.value) return
  checking.value = true
  try {
    setOnline(await probe())
  } finally {
    checking.value = false
  }
}

export function useNetworkStatus() {
  start()
  return { online: readonly(online), checking: readonly(checking), recheck }
}
