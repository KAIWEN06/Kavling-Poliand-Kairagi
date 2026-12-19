import { clearAllSpkDrafts } from '@/composables/useSpkDraft'

import { supabase } from '@/services/config/supabase'
import { clearStalePkceVerifier } from '@/services/auth/authUrlError'
import { forgetIdentity, readIdentity, rememberIdentity } from '@/services/auth/lastIdentity'
import { Capacitor } from '@capacitor/core'
import { appUrl } from '@/utils/appBase'
import { Browser } from '@capacitor/browser'
import type { ID } from '@/types/common'

export type UserRole = 'owner' | 'admin' | 'marketing_head' | 'marketing' | 'client'

const ROLE_HOME: Record<UserRole, string> = {
  owner: '/beranda-owner',
  admin: '/beranda-admin',
  marketing_head: '/beranda-kepala-marketing',
  marketing: '/beranda-marketing',
  client: '/beranda-client',
}

// Harus sama dengan scheme dan host yang didaftarkan di AndroidManifest.xml.
export const AUTH_CALLBACK_URL = 'com.poliland.kairagi://auth/callback'

function normalizeRole(value: unknown): UserRole | null {
  if (typeof value !== 'string') return null

  const role = value.trim().toLowerCase()

  if (
    role === 'owner' ||
    role === 'admin' ||
    role === 'marketing_head' ||
    role === 'marketing' ||
    role === 'client'
  ) {
    return role
  }

  return null
}

export const authService = {
  /**
   * Mendapatkan user yang sedang login.
   */
  async getCurrentUser() {
    const { data, error } = await supabase.auth.getUser()

    if (error) throw error

    return data.user
  },

  /**
   * Mendapatkan session user.
   */
  async getSession() {
    const { data, error } = await supabase.auth.getSession()

    if (error) throw error

    return data.session
  },

  /**
   * Login menggunakan email dan password.
   */
  async login(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) throw error

    return data
  },

  /**
   * Login / registrasi menggunakan Google.
   *
   * Pengguna baru akan dibuat oleh Supabase Auth.
   * Pengguna lama akan masuk ke akun yang sudah terdaftar
   * menggunakan identitas Google yang sama.
   */
  async signInWithGoogle() {
    const isNative = Capacitor.isNativePlatform()

    const redirectTo = isNative
      ? AUTH_CALLBACK_URL
      : appUrl('/auth/callback')

    // Pastikan tidak ada verifier PKCE sisa dari percobaan sebelumnya.
    clearStalePkceVerifier()

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        scopes: 'openid email profile',

        // Pada native, URL OAuth dibuka menggunakan Capacitor Browser.
        // Pada web, Supabase melakukan redirect browser secara otomatis.
        skipBrowserRedirect: isNative,
      },
    })

    if (error) throw error

    if (isNative) {
      if (!data.url) {
        throw new Error('Masuk dengan Google belum bisa dipakai. Coba lagi.')
      }

      await Browser.open({
        url: data.url,
        presentationStyle: 'popover',
      })
    }

    return data
  },

  /**
   * Mengirim email reset password.
   */
  async sendPasswordReset(email: string) {
    const isNative = Capacitor.isNativePlatform()

    const redirectTo = isNative
      ? AUTH_CALLBACK_URL
      : appUrl('/reset-password')

    const { data, error } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
      { redirectTo },
    )

    if (error) throw error

    return data
  },

  /**
   * Mengubah password user.
   */
  async updatePassword(password: string) {
    const { data, error } = await supabase.auth.updateUser({
      password,
    })

    if (error) throw error

    return data
  },

  /**
   * Logout.
   */
  async logout() {
    // Batalkan token push selagi sesi masih ada, agar perangkat tak menerima notifikasi akun ini.
    try {
      const { roleNotificationService } = await import('@/services/notification/roleNotificationService')
      await roleNotificationService.unregisterPush()
    } catch {
      // Logout tidak boleh gagal karena push.
    }
    await clearAllSpkDrafts()
    const { error } = await supabase.auth.signOut()
    forgetIdentity()

    // Bersihkan verifier PKCE agar login Google berikutnya memulai flow baru.
    clearStalePkceVerifier()

    if (error) throw error
  },

  /**
   * Hapus akun milik sendiri (Edge Function delete-account), lalu bersihkan sesi lokal.
   */
  async deleteAccount() {
    try {
      const { roleNotificationService } = await import('@/services/notification/roleNotificationService')
      await roleNotificationService.unregisterPush()
    } catch {
      // Gagal melepas push tidak boleh menghalangi penghapusan.
    }

    const { data, error } = await supabase.functions.invoke('delete-account', {
      body: { confirm: true },
    })

    if (error) {
      const context = (error as { context?: Response }).context
      if (context && typeof context.json === 'function') {
        try {
          const body = (await context.json()) as { error?: string }
          if (body?.error) throw new Error(body.error)
        } catch (cause) {
          if (cause instanceof Error && !/JSON/i.test(cause.message)) throw cause
        }
      }
      throw new Error(error.message || 'Akun gagal dihapus.')
    }
    if (data?.error) throw new Error(String(data.error))

    // Sesi di server sudah hilang; bersihkan penyimpanan lokal.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
    forgetIdentity()
    clearStalePkceVerifier()
  },

  /**
   * Mendapatkan role user dari tabel public.profiles.
   */
  async getUserRole(userId: ID): Promise<UserRole | null> {
    const { data, error } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', String(userId))
      .maybeSingle()

    if (error) {
      // Gangguan sesaat tidak boleh membuat pengguna yang masih login terlempar.
      const known = readIdentity()
      if (known?.userId === String(userId)) return known.role
      throw error
    }

    const role = normalizeRole(data?.role)
    if (role) rememberIdentity({ userId: String(userId), role })
    else forgetIdentity()

    return role
  },

  /**
   * Mendapatkan halaman berdasarkan role.
   */
  getRoleHomePath(
    role: UserRole | null | string,
  ): string | null {
    const normalizedRole = normalizeRole(role)

    if (!normalizedRole) return null

    return ROLE_HOME[normalizedRole]
  },
}
