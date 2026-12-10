/**
 * Mengubah galat teknis (jaringan, server, database) menjadi kalimat yang jelas bagi pengguna.
 * Pesan yang sudah berbahasa manusia dari service dibiarkan apa adanya.
 */

export const OFFLINE_MESSAGE = 'Koneksi terputus. Periksa jaringan Anda lalu coba lagi.'
export const SERVER_MESSAGE = 'Server sedang bermasalah. Coba lagi beberapa saat lagi.'
export const TIMEOUT_MESSAGE = 'Permintaan terlalu lama. Periksa jaringan Anda lalu coba lagi.'
export const SESSION_MESSAGE = 'Sesi Anda berakhir. Silakan masuk kembali.'
export const DENIED_MESSAGE = 'Anda tidak punya akses untuk tindakan ini.'

const NETWORK = /failed to fetch|network ?error|networkerror|load failed|network request failed|err_internet|koneksi terputus/i
const TIMEOUT = /timeout|timed out|aborted|permintaan terlalu lama/i
const SERVER = /(error|status|code|http)\W{0,3}5\d{2}\b|\b5\d{2}\W{0,3}(error|internal)|internal server|bad gateway|service unavailable|gateway time|upstream|edge function/i
const SESSION = /jwt|refresh token|session (expired|missing)|not authenticated|invalid claim/i
const DENIED = /row-level security|permission denied|not authorized|forbidden|(error|status|code|http)\W{0,3}403\b/i
/** Sisa bahasa mesin: kode SQL, nama kolom/constraint, stack. */
const TECHNICAL = /violates|duplicate key|syntax error|relation ".*" does not exist|column ".*"|pgrst|postgres|sqlstate|undefined|\bnull\b.*\bconstraint|typeerror|referenceerror|\[object/i

function messageOf(error: unknown): string {
  if (typeof error === 'string') return error
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message ?? '')
  }
  return ''
}

function isOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}

/** True bila galat disebabkan koneksi, bukan data atau server. */
export function isNetworkError(error: unknown): boolean {
  return isOffline() || NETWORK.test(messageOf(error)) || TIMEOUT.test(messageOf(error))
}

/**
 * @param fallback kalimat bila galat teknis tak dikenali, mis. "Profil gagal disimpan. Coba lagi."
 */
export function friendlyError(error: unknown, fallback = 'Terjadi kendala. Coba lagi.'): string {
  const raw = messageOf(error).trim()
  if (isOffline() || NETWORK.test(raw)) return OFFLINE_MESSAGE
  if (TIMEOUT.test(raw)) return TIMEOUT_MESSAGE
  if (SESSION.test(raw)) return SESSION_MESSAGE
  if (DENIED.test(raw)) return DENIED_MESSAGE
  if (SERVER.test(raw)) return SERVER_MESSAGE
  if (!raw || TECHNICAL.test(raw)) return fallback
  return raw
}
