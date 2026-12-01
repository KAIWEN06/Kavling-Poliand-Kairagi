import { readonly, ref } from 'vue'
import { haptic } from '@/utils/haptics'

/** success: berhasil. rejected: keputusan menolak tersimpan. failed: aksi gagal dijalankan. */
export type CelebrationTone = 'success' | 'rejected' | 'failed'

export interface CelebrationAction {
  label: string
  to: string
}

export interface CelebrationState {
  id: number
  tone: CelebrationTone
  title: string
  message: string
  action?: CelebrationAction
}

const current = ref<CelebrationState | null>(null)
let nextId = 1
let timer: number | undefined

function close() {
  window.clearTimeout(timer)
  current.value = null
}

interface CelebrateOptions {
  title: string
  message?: string
  tone?: CelebrationTone
  /** Tujuan lanjutan. Bila ada, layar menunggu pengguna. */
  action?: CelebrationAction
  /** Lama tampil dalam ms sebelum menutup sendiri; 0 = menunggu pengguna. */
  duration?: number
}

/**
 * Layar penuh untuk aksi penting yang sudah selesai (kirim SPK, kirim bukti bayar,
 * verifikasi pembayaran), termasuk saat gagal. Aksi kecil tetap memakai useToast.
 */
function celebrate({ title, message = '', tone = 'success', action, duration }: CelebrateOptions) {
  window.clearTimeout(timer)
  current.value = { id: nextId++, tone, title, message, action }
  haptic(tone === 'success' ? 'success' : tone === 'rejected' ? 'warning' : 'error')
  // Pesan gagal harus sempat dibaca, jadi layarnya tidak menutup sendiri.
  const wait = duration ?? (tone === 'failed' || action ? 0 : 2800)
  if (wait > 0) timer = window.setTimeout(close, wait)
}

export function useCelebration() {
  return { current: readonly(current), celebrate, close }
}
