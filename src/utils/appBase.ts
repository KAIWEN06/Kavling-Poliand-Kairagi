/**
 * Alamat dasar aplikasi. Di APK dan dev server nilainya '/'. Di versi web (PWA) yang
 * disajikan dari poliland-web nilainya '/app/'. Semua path aset statis dan redirect auth
 * harus lewat helper ini agar tidak patah saat aplikasi berada di sub-folder.
 */
export const APP_BASE: string = import.meta.env.BASE_URL || '/'

/** '/mascot-frames/a.webp' menjadi '/app/mascot-frames/a.webp' di web, tetap sama di APK. */
export function appPath(path: string): string {
  return APP_BASE + path.replace(/^\/+/, '')
}

/** Alamat lengkap (dengan origin) ke sebuah halaman di dalam aplikasi, untuk redirect auth. */
export function appUrl(path: string): string {
  return window.location.origin + appPath(path)
}
