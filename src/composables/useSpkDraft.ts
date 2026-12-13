/**
 * Draf formulir SPK di perangkat. HP bisa mematikan aplikasi di latar saat pengguna
 * pindah ke m-banking; tanpa draf, isian dan berkas hilang ketika dimuat ulang.
 */
import { onBeforeUnmount, watch } from 'vue'
import { supabase } from '@/services/config/supabase'

const DB = 'poliland-spk-draft'
const STORE = 'drafts'
const MAX_AGE = 24 * 60 * 60 * 1000

export interface SpkDraft<F> {
  fields: F
  files: Record<string, File | null>
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(DB, 1)
      open.onupgradeneeded = () => open.result.createObjectStore(STORE)
      open.onerror = () => resolve(null)
      open.onsuccess = () => {
        const tx = open.result.transaction(STORE, mode)
        const request = action(tx.objectStore(STORE))
        tx.oncomplete = () => { open.result.close(); resolve(request.result) }
        tx.onerror = tx.onabort = () => { open.result.close(); resolve(null) }
      }
    } catch {
      // Penyimpanan tidak tersedia (mode privat): formulir tetap jalan tanpa draf.
      resolve(null)
    }
  })
}

export async function clearAllSpkDrafts() {
  await run('readwrite', (store) => store.clear())
}

async function draftKey(scope: string) {
  const { data } = await supabase.auth.getSession()
  return data.session ? `${data.session.user.id}:${scope}` : null
}

export function useSpkDraft<F>(scope: () => string, active: () => boolean, snapshot: () => SpkDraft<F>) {
  let timer: number | undefined
  let version = 0

  async function save() {
    window.clearTimeout(timer)
    if (!active()) return
    const current = version
    const { fields, files } = snapshot()
    const record = { fields: JSON.parse(JSON.stringify(fields)), files: { ...files }, savedAt: Date.now() }
    const key = await draftKey(scope())
    if (key && current === version) await run('readwrite', (store) => store.put(record, key))
  }

  async function read(): Promise<SpkDraft<F> | null> {
    const key = await draftKey(scope())
    if (!key) return null
    const record = await run<any>('readonly', (store) => store.get(key))
    if (!record) return null
    if (Date.now() - record.savedAt > MAX_AGE) {
      await run('readwrite', (store) => store.delete(key))
      return null
    }
    return record
  }

  async function clear() {
    version += 1
    window.clearTimeout(timer)
    const key = await draftKey(scope())
    if (key) await run('readwrite', (store) => store.delete(key))
  }

  watch(() => (active() ? snapshot() : null), () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(save, 400)
  }, { deep: true })

  const onHide = () => { if (document.visibilityState === 'hidden') void save() }
  document.addEventListener('visibilitychange', onHide)
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onHide)
    window.clearTimeout(timer)
  })

  return { read, clear }
}
