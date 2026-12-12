import { computed, readonly, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useCurrentUser } from '@/composables/useCurrentUser'

export interface CoachStep {
  /** Selector elemen yang disorot. Kosong = kartu di tengah layar. */
  target?: string
  title: string
  body: string
}

type Role = 'owner' | 'admin' | 'marketing_head' | 'marketing' | 'client'

const tab = (n: number) => `.mobile-footer .bottom-nav .nav-item:nth-child(${n})`

const STEPS: Record<Role, CoachStep[]> = {
  client: [
    { title: 'Selamat datang', body: 'Kenali menu utama dalam setengah menit.' },
    { target: tab(2), title: 'Kaveling', body: 'Lihat denah dan pilih kaveling yang cocok.' },
    { target: tab(3), title: 'Pembayaran', body: 'Pantau cicilan dan jadwal bayar Anda.' },
    { target: tab(4), title: 'SPK', body: 'Surat perjanjian pembelian ada di sini.' },
    { target: tab(5), title: 'Akun', body: 'Lengkapi data diri sebelum memesan kaveling.' },
  ],
  admin: [
    { title: 'Selamat datang', body: 'Kenali menu utama panel Admin.' },
    { target: tab(2), title: 'Kaveling', body: 'Kelola status dan data tiap kaveling.' },
    { target: tab(3), title: 'Klien', body: 'Data pembeli dan riwayat pemesanan.' },
    { target: tab(4), title: 'Keuangan', body: 'Pembayaran, tagihan, dan komisi.' },
    { target: tab(5), title: 'Lainnya', body: 'Konten, tim, ulasan, dan pengaturan.' },
  ],
  owner: [
    { title: 'Selamat datang', body: 'Kenali menu utama panel Pemilik.' },
    { target: tab(2), title: 'Kaveling', body: 'Pantau stok dan status seluruh kaveling.' },
    { target: tab(3), title: 'Penjualan', body: 'Grafik dan angka penjualan terbaru.' },
    { target: tab(4), title: 'Lainnya', body: 'Akses tim, laporan, dan pengaturan.' },
  ],
  marketing: [
    { title: 'Selamat datang', body: 'Kenali menu utama pemasar.' },
    { target: tab(2), title: 'Kaveling', body: 'Cek ketersediaan sebelum menawarkan.' },
    { target: tab(3), title: 'Klien', body: 'Daftar calon pembeli yang Anda tangani.' },
    { target: tab(4), title: 'Pembayaran', body: 'Pembayaran dan jadwal cicilan klien Anda.' },
    { target: tab(5), title: 'Lainnya', body: 'Komisi, laporan, dan akun Anda.' },
  ],
  marketing_head: [
    { title: 'Selamat datang', body: 'Kenali menu utama Kepala Pemasaran.' },
    { target: tab(2), title: 'Klien', body: 'Semua klien dari seluruh tim.' },
    { target: tab(3), title: 'Progres', body: 'Perkembangan tiap pemasar.' },
    { target: tab(4), title: 'Laporan', body: 'Rekap penjualan per periode.' },
    { target: tab(5), title: 'Lainnya', body: 'Tim, komisi, dan pengaturan.' },
  ],
}

const HOME_ROUTES = new Set([
  '/beranda-client',
  '/beranda-admin',
  '/beranda-owner',
  '/beranda-marketing',
  '/beranda-kepala-marketing',
])

const storageKey = (userId: string) => `pl_tour_v1_${userId}`

const active = ref(false)
const index = ref(0)
const steps = ref<CoachStep[]>([])
/** Naik setiap panduan ditandai selesai, agar status "sudah dilihat" ikut reaktif. */
const seenTick = ref(0)
let userId: string | null = null

function markSeen() {
  if (!userId) return
  try {
    localStorage.setItem(storageKey(userId), '1')
    seenTick.value += 1
  } catch {
    /* penyimpanan penuh atau diblokir: pemandu boleh muncul lagi */
  }
}

function hasSeen(id: string): boolean {
  try {
    return localStorage.getItem(storageKey(id)) === '1'
  } catch {
    return true
  }
}

function finish() {
  active.value = false
  markSeen()
}

function next() {
  if (index.value >= steps.value.length - 1) finish()
  else index.value += 1
}

function back() {
  if (index.value > 0) index.value -= 1
}

/** True bila pengguna yang sedang masuk sudah menyelesaikan atau melewati panduan. */
export function useTourSeen() {
  const { profile } = useCurrentUser()
  return computed(() => {
    void seenTick.value
    const id = profile.value?.id
    return id ? hasSeen(id) : false
  })
}

/** Putar ulang panduan dari awal (tombol "Lihat panduan" di halaman Akun). */
export function restartCoachMarks() {
  const role = useCurrentUser().profile.value?.role as Role | undefined
  if (!role) return
  steps.value = STEPS[role]
  index.value = 0
  active.value = true
}

/** Dipakai komponen CoachMarks (sekali, di App.vue). */
export function useCoachMarks() {
  const route = useRoute()
  const { profile } = useCurrentUser()
  let timer: ReturnType<typeof setTimeout> | undefined

  function begin(role: Role) {
    steps.value = STEPS[role]
    index.value = 0
    active.value = true
  }

  watch(
    [() => route.path, () => profile.value?.id, () => profile.value?.role],
    ([path, id, role]) => {
      clearTimeout(timer)
      if (active.value || !id || !role || !HOME_ROUTES.has(path)) return
      userId = id
      if (hasSeen(id)) return
      // Tunggu transisi halaman dan tab bar selesai tampil.
      timer = setTimeout(() => {
        if (HOME_ROUTES.has(route.path) && !hasSeen(id)) begin(role as Role)
      }, 1100)
    },
    { immediate: true },
  )

  /** Putar ulang panduan dari awal, mis. dari halaman Akun. */
  function restart() {
    const role = profile.value?.role as Role | undefined
    if (role) begin(role)
  }

  return {
    active: readonly(active),
    index: readonly(index),
    step: computed(() => steps.value[index.value]),
    total: computed(() => steps.value.length),
    isLast: computed(() => index.value === steps.value.length - 1),
    next,
    back,
    skip: finish,
    restart,
  }
}
