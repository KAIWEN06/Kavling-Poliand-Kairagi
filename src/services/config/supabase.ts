
import { createClient } from '@supabase/supabase-js'
import { Capacitor } from '@capacitor/core'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Konfigurasi Supabase belum lengkap. Periksa VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.',
  )
}

const isNative = Capacitor.isNativePlatform()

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
    global: {
      // Gagal jaringan menjadi respons 503 berpesan jelas, bukan "TypeError: Failed to fetch".
      fetch: async (input, init) => {
        try {
          return await fetch(input, init)
        } catch (error) {
          if (init?.signal?.aborted) throw error
          return new Response(
            JSON.stringify({ message: 'Koneksi terputus. Periksa jaringan Anda lalu coba lagi.' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } },
          )
        }
      },
    },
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
