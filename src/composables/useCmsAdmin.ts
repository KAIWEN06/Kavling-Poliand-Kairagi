import { computed, onMounted, readonly, ref } from 'vue'
import { onIonViewWillEnter } from '@ionic/vue'
import { useRoute } from 'vue-router'
import { useBackTo } from '@/composables/useSmartBack'
import { supabase } from '@/services/config/supabase'

/** Peran yang boleh mengubah konten website dari halaman publik. */
const EDITOR_ROLES = new Set(['admin', 'superadmin'])

/**
 * Status Admin dipakai bersama (singleton) oleh semua halaman publik. Halaman Ionic
 * tetap hidup di belakang layar saat pengguna berpindah, jadi status per-komponen yang
 * dicek sekali saat mount akan basi setelah logout. Di sini status dibuang seketika saat
 * sesi berakhir dan diperiksa ulang setiap sesi berubah atau halaman ditampilkan lagi.
 */
const isAdminState = ref(false)
let checkToken = 0
let listening = false

async function checkAdmin() {
  const token = ++checkToken
  let allowed = false
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session) {
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', session.user.id).maybeSingle()
      allowed = EDITOR_ROLES.has(String(profile?.role ?? ''))
    }
  } catch {
    allowed = false
  }
  // Abaikan hasil lama bila ada pemeriksaan yang lebih baru (mis. logout saat query berjalan).
  if (token === checkToken) isAdminState.value = allowed
}

function listenAuth() {
  if (listening) return
  listening = true
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session) {
      checkToken++
      isAdminState.value = false
      return
    }
    // Ganti akun atau peran: cabut dulu, lalu periksa ulang (ditunda agar tidak memanggil Supabase di dalam callback auth).
    isAdminState.value = false
    setTimeout(() => void checkAdmin(), 0)
  })
}

/**
 * Status Admin untuk halaman publik: tombol Edit hanya muncul bagi Admin yang sedang login,
 * dan `fromCms` aktif saat halaman dibuka lewat "Lihat di website" dari Kelola Konten.
 */
export function useCmsAdmin() {
  const route = useRoute()
  const backTo = useBackTo()
  listenAuth()

  const fromCms = computed(() => route.query.from === 'cms')
  const cmsTab = computed(() => (typeof route.query.tab === 'string' ? route.query.tab : ''))

  /** Kembali ke Kelola Konten, langsung ke bagian yang tadi dibuka. */
  function backToCms() {
    backTo({ path: '/admin/konten', query: cmsTab.value ? { tab: cmsTab.value } : {} })
  }

  onMounted(checkAdmin)
  onIonViewWillEnter(checkAdmin)

  return { isAdmin: readonly(isAdminState), fromCms, cmsTab, backToCms, checkAdmin }
}
