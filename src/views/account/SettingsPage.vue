<template>
  <ion-page class="pl-admin pl-sheet settings-page">
    <AppHeader variant="admin" />

    <ion-content :fullscreen="true">
      <div class="st-wrap">
      <main class="st-shell">
        <PageHeader title="Pengaturan" subtitle="Keamanan akun dan informasi aplikasi." show-back />

        <section class="st-card" aria-labelledby="st-account">
          <h2 id="st-account">Akun</h2>
          <button type="button" class="st-row" @click="ionRouter.push('/akun')">
            <span>
              <strong>Profil Saya</strong>
              <small>Nama, foto, dan informasi kontak</small>
            </span>
            <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
          <button type="button" class="st-row" :disabled="sendingReset || !profile?.email" @click="sendReset">
            <span>
              <strong>Ubah kata sandi</strong>
              <small>{{ sendingReset ? 'Mengirim tautan...' : 'Kirim tautan penggantian ke email Anda' }}</small>
            </span>
            <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </section>

        <section class="st-card" aria-labelledby="st-help">
          <h2 id="st-help">Bantuan</h2>
          <button type="button" class="st-row" :disabled="opening" @click="contactUs">
            <span>
              <strong>Hubungi kami</strong>
              <small>Laporkan kendala atau kirim masukan</small>
            </span>
            <ion-icon :icon="chatbubbleEllipsesOutline" aria-hidden="true" />
          </button>
          <button type="button" class="st-row" @click="ionRouter.push('/kebijakan-privasi')">
            <span>
              <strong>Kebijakan Privasi</strong>
              <small>Data yang kami kumpulkan dan hak Anda</small>
            </span>
            <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
          <button type="button" class="st-row" @click="ionRouter.push('/syarat-ketentuan')">
            <span>
              <strong>Syarat dan Ketentuan</strong>
              <small>Aturan memakai aplikasi</small>
            </span>
            <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </section>

        <section class="st-card" aria-labelledby="st-app">
          <h2 id="st-app">Aplikasi</h2>
          <div class="st-row st-row--static">
            <span>
              <strong>PoliLand Kairagi</strong>
              <small class="tabular-nums">Versi v{{ version }}</small>
            </span>
          </div>
          <button v-if="showInstall" type="button" class="st-row" @click="installApp">
            <span>
              <strong>Pasang di perangkat</strong>
              <small>Buka dari layar utama tanpa browser dan tanpa unduh APK</small>
            </span>
            <ion-icon :icon="downloadOutline" aria-hidden="true" />
          </button>
        </section>

        <AppButton variant="danger" fill="outline" expand="block" :loading="loggingOut" @click="confirmLogout">
          <ion-icon :icon="logOutOutline" slot="start" aria-hidden="true" />
          <span>Keluar</span>
        </AppButton>

        <section v-if="canDelete" class="st-card st-danger" aria-labelledby="st-delete">
          <h2 id="st-delete">Hapus akun</h2>
          <p class="st-note">Akun dan data pribadi Anda dihapus permanen dan tidak bisa dikembalikan. Catatan transaksi yang wajib disimpan menurut hukum tetap ada tanpa identitas Anda.</p>
          <button type="button" class="st-row st-row--danger" :disabled="deleting" @click="confirmDelete">
            <span>
              <strong>{{ deleting ? 'Menghapus akun...' : 'Hapus akun saya' }}</strong>
              <small>Tindakan ini tidak bisa dibatalkan</small>
            </span>
            <ion-icon :icon="trashOutline" aria-hidden="true" />
          </button>
        </section>
      </main>
      <PageFooterScene />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { useConfirm } from '@/composables/useConfirm'
import { computed, ref } from 'vue'
import { IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/vue'
import { chatbubbleEllipsesOutline, chevronForwardOutline, downloadOutline, logOutOutline, trashOutline } from 'ionicons/icons'
import { Capacitor } from '@capacitor/core'
import { isIosSafari, promptInstall, pwaState } from '@/services/pwa/pwaService'
import { contactsService } from '@/services/contactService'

import AppHeader from '@/components/common/AppHeader.vue'
import AppButton from '@/components/ui/AppButton.vue'
import PageFooterScene from '@/components/ui/PageFooterScene.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useCurrentUser } from '@/composables/useCurrentUser'
import { useToast } from '@/composables/useToast'
import { authService } from '@/services/auth/authService'
import { authErrorMessage } from '@/services/auth/authErrorMessage'

const { confirm } = useConfirm()

const ionRouter = useIonRouter()
const toast = useToast()
const { profile } = useCurrentUser()

const version = import.meta.env.VITE_APP_VERSION || '1.0.0'
const sendingReset = ref(false)

// Hanya di versi web, dan hilang sendiri setelah aplikasi terpasang.
const showInstall = computed(() => Capacitor.getPlatform() === 'web' && !pwaState.installed.value)

async function installApp() {
  if (await promptInstall()) return
  toast.info(
    isIosSafari()
      ? 'Ketuk tombol Bagikan di Safari, lalu pilih Tambah ke Layar Utama.'
      : 'Buka menu browser lalu pilih Pasang aplikasi atau Tambahkan ke layar utama.',
    { key: 'pwa-install-help', duration: 9000 },
  )
}
const opening = ref(false)

/** Buka WhatsApp (utama) atau email dari kontak yang dikelola Admin; pesan memuat versi dan peran untuk memudahkan pelacakan. */
async function contactUs() {
  opening.value = true
  try {
    const list = await contactsService.getAll()
    const pick = (...keys: string[]) =>
      list.find((c) => keys.includes(c.key.trim().toLowerCase()))?.value.trim() || ''
    let wa = pick('whatsapp', 'whatsapp_number').replace(/\D/g, '')
    if (wa.startsWith('0')) wa = `62${wa.slice(1)}`
    const mail = pick('email')
    const body = `Halo PoliLand, saya ingin melapor atau memberi masukan.\n\nVersi aplikasi: ${version}\nPeran: ${profile.value?.role ?? '-'}\n\n`
    if (wa) {
      window.open(`https://wa.me/${wa}?text=${encodeURIComponent(body)}`, '_blank')
    } else if (mail) {
      window.location.href = `mailto:${mail}?subject=${encodeURIComponent('Masukan aplikasi PoliLand')}&body=${encodeURIComponent(body)}`
    } else {
      toast.error('Kontak belum tersedia. Coba lagi nanti.')
    }
  } catch {
    toast.error('Kontak gagal dimuat. Periksa sambungan Anda.')
  } finally {
    opening.value = false
  }
}
const loggingOut = ref(false)

async function sendReset() {
  if (!profile.value?.email) return
  sendingReset.value = true
  try {
    await authService.sendPasswordReset(profile.value.email)
    toast.success('Tautan penggantian kata sandi dikirim ke email Anda.')
  } catch (error) {
    toast.error(authErrorMessage(error, 'Tautan gagal dikirim. Coba lagi.'))
  } finally {
    sendingReset.value = false
  }
}

// Akun tim (Owner, Admin, Kepala Marketing) dikelola Owner, bukan dihapus sendiri.
const canDelete = computed(() => ['client', 'marketing'].includes(String(profile.value?.role ?? '')))
const deleting = ref(false)

async function confirmDelete() {
  const first = await confirm({
    title: 'Hapus akun?',
    message: 'Akun dan data pribadi Anda akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.',
    confirmText: 'Lanjutkan',
    tone: 'error',
  })
  if (!first) return
  const second = await confirm({
    title: 'Yakin menghapus akun?',
    message: 'Ini konfirmasi terakhir. Setelah dihapus, Anda perlu mendaftar ulang untuk memakai aplikasi lagi.',
    confirmText: 'Hapus akun',
    tone: 'error',
  })
  if (!second) return
  deleting.value = true
  try {
    await authService.deleteAccount()
    toast.success('Akun Anda sudah dihapus.')
    ionRouter.replace('/login')
  } catch (error) {
    toast.error(error instanceof Error ? error.message : 'Akun gagal dihapus. Coba lagi.')
  } finally {
    deleting.value = false
  }
}

async function confirmLogout() {
  const ok = await confirm({ title: 'Keluar dari akun?', message: 'Anda perlu masuk kembali untuk mengakses aplikasi.', confirmText: 'Keluar', tone: 'error' })
  if (!ok) return
  loggingOut.value = true
  try {
    await authService.logout()
  } catch (error) {
    console.error('[Logout] Gagal keluar di server:', error)
  } finally {
    loggingOut.value = false
    ionRouter.replace('/login')
  }
}
</script>

<style scoped>
.st-wrap { display: flex; min-height: 100%; flex-direction: column; }
.settings-page ion-content { --padding-bottom: 0px; }

.st-shell {
  flex: 1 0 auto;
  width: 100%;
  display: grid;
  align-content: start;
  gap: 24px;
  max-width: var(--tablet-max);
  margin: 0 auto;
}

/* Satu lembar: tanpa bingkai kartu, section dipisah ruang kosong dan judul. */
.st-card { display: grid; }

.st-card h2 {
  margin: 0 0 8px;
  color: var(--text-primary, #252525);
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 1.375rem;
  font-weight: 650;
  line-height: 1.15;
}

.st-card h2::after {
  content: '';
  display: block;
  width: 40px;
  height: 3px;
  margin-top: 8px;
  border-radius: 999px;
  background: var(--poliland-gold, #cba044);
}

.st-row {
  display: flex;
  min-height: 58px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border: 0;
  border-bottom: 1px solid var(--border-default, #eae7e0);
  color: var(--text-primary, #252525);
  background: transparent;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.st-row:last-child { border-bottom: 0; }
button.st-row:active:not(:disabled) { background: var(--green-50, #eef3ea); }
button.st-row:focus-visible { outline: 3px solid var(--poliland-green, #355a2c); outline-offset: -3px; }

.st-row:disabled {
  opacity: 0.5;
  cursor: default;
}

.st-note {
  margin: 0 0 4px;
  color: var(--text-secondary, #717178);
  font-size: 0.8125rem;
  line-height: 1.5;
}

/* #b3261e di atas putih: kontras 6,5:1 */
.st-row--danger strong,
.st-row--danger ion-icon { color: #b3261e; }

.st-row--static {
  cursor: default;
}

.st-row span {
  display: grid;
  gap: 2px;
}

.st-row strong {
  font-size: 0.9375rem;
}

.st-row small {
  color: var(--text-secondary, #717178);
  font-size: 0.75rem;
}

.st-row ion-icon {
  color: var(--text-secondary, #717178);
  font-size: 1.125rem;
}
</style>
