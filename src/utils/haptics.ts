import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

export type HapticKind = 'confirm' | 'success' | 'warning' | 'error'

/** Pola getar web (ms). Satu ketukan saat konfirmasi, pola berbeda untuk tiap hasil. */
const PATTERNS: Record<HapticKind, number | number[]> = {
  confirm: 45,
  success: [30, 60, 60],
  warning: [60, 70, 60],
  error: [70, 60, 70, 60, 120],
}

const NATIVE_TYPES = {
  success: NotificationType.Success,
  warning: NotificationType.Warning,
  error: NotificationType.Error,
}

function vibrateWeb(kind: HapticKind) {
  try { navigator.vibrate?.(PATTERNS[kind]) } catch { /* perangkat tanpa getar */ }
}

/**
 * Di aplikasi memakai haptik bawaan perangkat (iPhone tidak mendukung navigator.vibrate).
 * Bila plugin tidak tersedia, jatuh ke getar web.
 */
export function haptic(kind: HapticKind): void {
  if (!Capacitor.isNativePlatform()) {
    vibrateWeb(kind)
    return
  }
  const run = kind === 'confirm'
    ? Haptics.impact({ style: ImpactStyle.Heavy })
    : Haptics.notification({ type: NATIVE_TYPES[kind] })
  void run.catch(() => vibrateWeb(kind))
}
