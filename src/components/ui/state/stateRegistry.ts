/**
 * Registry terpusat untuk ilustrasi maskot situasional.
 *
 * - Ganti aset gambar: ubah SATU baris `image` di bawah ini.
 * - Ganti teks default: ubah `title` / `description` / `actionLabel`.
 * - Halaman cukup memakai <StatusIllustration variant="..." />.
 */
import emptyDataImg from '@/assets/mascot/Mascot_No_Data_Scene.webp'
import noResultImg from '@/assets/mascot/MascotInvestigatingSearch Filters.webp'
import creatingImg from '@/assets/mascot/MascotWritingaNewNote.webp'
import offlineImg from '@/assets/mascot/WorriedMascotwithFailedDetails.webp'
import maintenanceImg from '@/assets/illustrations/perbaikan.webp'
import notFoundImg from '@/assets/illustrations/NotFound_opt.webp'
import fetchErrorImg from '@/assets/mascot/Worried_Bee_Mascot_Facing_Loading Error.webp'
import successImg from '@/assets/mascot/Verified_Mascot.webp'
import emptyTransactionImg from '@/assets/mascot/MascotwithEmptyReceiptandCoins.webp'
import emptyScheduleImg from '@/assets/mascot/No Survey Requests Mascot Sticker.png'
import emptyInterestImg from '@/assets/mascot/Worried_BeeHouseMascotwithClipboard-Map.webp'
import blockedImg from '@/assets/mascot/Worried Mascot and Locked Property Link.webp'
import deleteImg from '@/assets/mascot/Panicked Mascot and Trash Can Mishap.webp'
import scheduleBlockedImg from '@/assets/mascot/Worried Mascot Choosing a Day.webp'
import soldImg from '@/assets/mascot/Sold_Lot_Mascot.webp'
import mediaImg from '@/assets/mascot/Confused_Mascot_and_Missing Panorama.webp'
import historyImg from '@/assets/mascot/Mascot Examining Transaction History.webp'

/*
 * Aset yang belum dibuat. Saat gambarnya ada, impor lalu ganti SATU baris
 * di bawah ini (lihat docs/ILLUSTRATION_SYSTEM.md).
 */
const loadingArt = creatingImg
const documentArt = emptyDataImg
const peopleArt = emptyDataImg
const notificationArt = emptyDataImg
const lotArt = emptyDataImg
const reviewArt = emptyDataImg

/** Maskot untuk dialog dan placeholder foto (bukan tampilan keadaan penuh). */
export const MASCOT_ART = {
  actionBlocked: blockedImg,
  confirmDelete: deleteImg,
  scheduleUnavailable: scheduleBlockedImg,
  lotSold: soldImg,
  mediaUnavailable: mediaImg,
  history: historyImg,
  success: successImg,
} as const

export type StatusVariant =
  | 'empty-data'
  | 'no-result'
  | 'creating-data'
  | 'offline-error'
  | 'maintenance'
  | 'not-found-404'
  | 'fetch-error'
  | 'success'
  | 'loading'
  | 'empty-history'
  | 'empty-document'
  | 'empty-people'
  | 'empty-notification'
  | 'empty-lot'
  | 'empty-review'
  | 'empty-transaction'
  | 'empty-schedule'
  | 'empty-interest'

/** Alias agar penamaan lain tetap diterima. */
export type StatusVariantAlias =
  | StatusVariant
  | 'no-search-result'
  | 'processing'
  | 'server-error'

export interface StatusDefinition {
  image: string
  title: string
  description: string
  /** Label tombol utama bila halaman memberi `onAction` tanpa `actionLabel`. */
  actionLabel: string
  /** `alert` untuk kondisi gagal agar dibacakan pembaca layar. */
  role: 'status' | 'alert'
  /** Tampilkan indikator berputar (sedang memproses). */
  busy?: boolean
}

export const STATUS_REGISTRY: Record<StatusVariant, StatusDefinition> = {
  'empty-data': {
    image: emptyDataImg,
    title: 'Belum ada data',
    description: 'Data akan muncul di sini setelah ditambahkan.',
    actionLabel: 'Tambah Data',
    role: 'status',
  },
  'no-result': {
    image: noResultImg,
    title: 'Hasil tidak ditemukan',
    description: 'Coba ubah kata kunci atau atur ulang filter.',
    actionLabel: 'Hapus Filter',
    role: 'status',
  },
  'creating-data': {
    image: creatingImg,
    title: 'Sedang memproses',
    description: 'Mohon tunggu sebentar dan jangan tutup halaman ini.',
    actionLabel: 'Batalkan',
    role: 'status',
    busy: true,
  },
  'offline-error': {
    image: offlineImg,
    title: 'Koneksi terputus',
    description: 'Periksa koneksi internet Anda, lalu coba lagi.',
    actionLabel: 'Coba Lagi',
    role: 'alert',
  },
  maintenance: {
    image: maintenanceImg,
    title: 'Sedang dalam perbaikan',
    description: 'Bagian ini sedang kami rapikan. Silakan kembali beberapa saat lagi.',
    actionLabel: 'Kembali ke Beranda',
    role: 'status',
  },
  'not-found-404': {
    image: notFoundImg,
    title: 'Halaman tidak ditemukan',
    description: 'Halaman yang Anda cari tidak ada atau sudah dipindahkan.',
    actionLabel: 'Kembali ke Beranda',
    role: 'status',
  },
  'fetch-error': {
    image: fetchErrorImg,
    title: 'Data gagal dimuat',
    description: 'Ada kendala saat mengambil data. Coba muat ulang sebentar lagi.',
    actionLabel: 'Muat Ulang',
    role: 'alert',
  },
  success: {
    image: successImg,
    title: 'Berhasil',
    description: 'Perubahan Anda sudah tersimpan.',
    actionLabel: 'Selesai',
    role: 'status',
  },
  loading: {
    image: loadingArt,
    title: 'Sedang memuat',
    description: 'Mohon tunggu sebentar.',
    actionLabel: 'Batalkan',
    role: 'status',
    busy: true,
  },
  'empty-history': {
    image: historyImg,
    title: 'Belum ada riwayat',
    description: 'Perubahan akan tercatat di sini.',
    actionLabel: 'Muat Ulang',
    role: 'status',
  },
  'empty-document': {
    image: documentArt,
    title: 'Belum ada dokumen',
    description: 'Dokumen akan tampil di sini setelah diunggah.',
    actionLabel: 'Unggah Dokumen',
    role: 'status',
  },
  'empty-people': {
    image: peopleArt,
    title: 'Belum ada data orang',
    description: 'Nama akan tampil di sini setelah ditambahkan.',
    actionLabel: 'Tambah',
    role: 'status',
  },
  'empty-notification': {
    image: notificationArt,
    title: 'Belum ada notifikasi',
    description: 'Kabar baru akan muncul di sini.',
    actionLabel: 'Muat Ulang',
    role: 'status',
  },
  'empty-lot': {
    image: lotArt,
    title: 'Belum ada kaveling',
    description: 'Kaveling akan tampil di sini setelah terdaftar.',
    actionLabel: 'Tambah Kaveling',
    role: 'status',
  },
  'empty-review': {
    image: reviewArt,
    title: 'Belum ada ulasan',
    description: 'Ulasan akan tampil di sini.',
    actionLabel: 'Tulis ulasan',
    role: 'status',
  },
  'empty-transaction': {
    image: emptyTransactionImg,
    title: 'Belum ada transaksi',
    description: 'Transaksi akan tampil di sini setelah tercatat.',
    actionLabel: 'Tambah Transaksi',
    role: 'status',
  },
  'empty-schedule': {
    image: emptyScheduleImg,
    title: 'Belum ada jadwal',
    description: 'Jadwal akan tampil di sini setelah dibuat.',
    actionLabel: 'Buat Jadwal',
    role: 'status',
  },
  'empty-interest': {
    image: emptyInterestImg,
    title: 'Belum ada kaveling diminati',
    description: 'Kaveling yang disimpan akan tampil di sini.',
    actionLabel: 'Lihat Kaveling',
    role: 'status',
  },
}

const ALIASES: Record<string, StatusVariant> = {
  'no-search-result': 'no-result',
  processing: 'loading',
  'server-error': 'fetch-error',
}

export function resolveVariant(variant: StatusVariantAlias): StatusVariant {
  return ALIASES[variant] ?? (variant as StatusVariant)
}

/**
 * Pilih varian error yang sesuai: offline / timeout -> `offline-error`,
 * selain itu `fetch-error`.
 */
export function resolveErrorVariant(error?: unknown): 'offline-error' | 'fetch-error' {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline-error'
  const message = error instanceof Error ? error.message : typeof error === 'string' ? error : ''
  if (/failed to fetch|network ?error|networkerror|timeout|timed out|load failed|koneksi terputus/i.test(message)) {
    return 'offline-error'
  }
  return 'fetch-error'
}
