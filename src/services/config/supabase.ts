
import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'
import { OFFLINE_MESSAGE, TIMEOUT_MESSAGE } from '@/utils/friendlyError'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Konfigurasi Supabase belum lengkap. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.',
  )
}

const isNative = Capacitor.isNativePlatform()

/** Batas tunggu request biasa; unggahan berkas dan Edge Function diberi waktu lebih lama. */
const REQUEST_TIMEOUT_MS = 30_000
const SLOW_REQUEST_TIMEOUT_MS = 180_000

const jsonError = (message: string, status: number) =>
  new Response(JSON.stringify({ message }), { status, headers: { 'Content-Type': 'application/json' } })

/**
 * fetch dengan batas waktu. Gagal jaringan menjadi respons berpesan jelas, bukan
 * "TypeError: Failed to fetch". Tidak ada percobaan ulang otomatis di sini.
 */
const guardedFetch: typeof fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const controller = new AbortController()
  const outer = init?.signal
  const forwardAbort = () => controller.abort()
  if (outer?.aborted) controller.abort()
  else outer?.addEventListener('abort', forwardAbort, { once: true })

  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, /\/(storage|functions)\/v1\//.test(url) ? SLOW_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS)

  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } catch (error) {
    // 408, bukan 503: supabase-js tidak mengulang sendiri request yang sudah lama menunggu.
    if (timedOut) return jsonError(TIMEOUT_MESSAGE, 408)
    if (outer?.aborted) throw error
    return jsonError(OFFLINE_MESSAGE, 503)
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', forwardAbort)
  }
}

const REMEMBER_KEY = 'pl-remember-me'
const REMEMBER_EMAIL_KEY = 'pl-remember-email'

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn()
  } catch {
    return fallback
  }
}

/** "Ingat saya": aktif secara bawaan agar perilaku lama tetap sama. */
export function getRememberMe(): boolean {
  return safe(() => localStorage.getItem(REMEMBER_KEY) !== '0', true)
}

export function getRememberedEmail(): string {
  return safe(() => localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '', '')
}

/** Simpan pilihan sebelum login; email hanya disimpan bila dicentang. */
export function setRememberMe(remember: boolean, email = '') {
  safe(() => {
    localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0')
    if (remember && email) localStorage.setItem(REMEMBER_EMAIL_KEY, email)
    else if (!remember) localStorage.removeItem(REMEMBER_EMAIL_KEY)
  }, undefined)
}

// Sesi masuk ke localStorage (tetap ada) atau sessionStorage (hilang saat ditutup).
const authStorage = {
  getItem: (key: string) =>
    safe(() => localStorage.getItem(key) ?? sessionStorage.getItem(key), null),
  setItem: (key: string, value: string) =>
    safe(() => {
      const [keep, drop] = getRememberMe()
        ? [localStorage, sessionStorage]
        : [sessionStorage, localStorage]
      keep.setItem(key, value)
      drop.removeItem(key)
    }, undefined),
  removeItem: (key: string) =>
    safe(() => {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    }, undefined),
}

export const supabase = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    global: { fetch: guardedFetch },
    auth: {
      // Simpan session agar pengguna tidak perlu login setiap membuka aplikasi.
      persistSession: true,
      storage: authStorage,

      // Perbarui access token secara otomatis.
      autoRefreshToken: true,

      // Callback URL ditangani manual oleh Capacitor pada Android/iOS.
      detectSessionInUrl: !isNative,

      // PKCE digunakan untuk pertukaran authorization code.
      flowType: 'pkce',
    },
  },
)
