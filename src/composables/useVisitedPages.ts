import { ref, watch, type Ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCurrentUser } from '@/composables/useCurrentUser'

/**
 * Mencatat halaman yang sudah pernah dibuka, per akun dan per perangkat.
 * Dipakai checklist "Mulai di sini" untuk role yang tugasnya memantau.
 */
interface Scope {
  paths: readonly string[]
  visited: Ref<string[]>
}

const scopes = new Map<string, Scope>()
/** Ref agar centang ikut diperbarui begitu akun diketahui. */
const ownerId = ref<string | null>(null)
let hooked = false

const storageKey = (scope: string, id: string) => `pl_start_${scope}_v1_${id}`

function read(name: string, scope: Scope) {
  if (!ownerId.value) return
  try {
    scope.visited.value = JSON.parse(localStorage.getItem(storageKey(name, ownerId.value)) ?? '[]')
  } catch {
    scope.visited.value = []
  }
}

function record(path: string) {
  const id = ownerId.value
  if (!id) return
  for (const [name, scope] of scopes) {
    if (!scope.paths.includes(path) || scope.visited.value.includes(path)) continue
    scope.visited.value = [...scope.visited.value, path]
    try {
      localStorage.setItem(storageKey(name, id), JSON.stringify(scope.visited.value))
    } catch {
      /* penyimpanan diblokir: centang hanya bertahan selama sesi ini */
    }
  }
}

/** `scope` jadi bagian kunci penyimpanan; jangan diganti agar centang lama tetap terbaca. */
export function useVisitedPages(scope: string, paths: readonly string[]) {
  const router = useRouter()
  const { profile } = useCurrentUser()

  let state = scopes.get(scope)
  if (!state) {
    state = { paths, visited: ref<string[]>([]) }
    scopes.set(scope, state)
    read(scope, state)
  }
  const current = state

  watch(
    () => profile.value?.id,
    (id) => {
      if (!id || id === ownerId.value) return
      ownerId.value = id
      for (const [name, s] of scopes) read(name, s)
    },
    { immediate: true },
  )

  if (!hooked) {
    hooked = true
    router.afterEach((to) => record(to.path))
  }

  /** null selama akun belum diketahui. */
  return (path: string): boolean | null => (ownerId.value ? current.visited.value.includes(path) : null)
}
