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

        <section class="st-card" aria-labelledby="st-app">
          <h2 id="st-app">Aplikasi</h2>
          <div class="st-row st-row--static">
            <span>
              <strong>PoliLand Kairagi</strong>
              <small>Versi {{ version }}</small>
            </span>
          </div>
        </section>

        <AppButton variant="danger" fill="outline" expand="block" :loading="loggingOut" @click="confirmLogout">
          <ion-icon :icon="logOutOutline" slot="start" aria-hidden="true" />
          <span>Keluar</span>
        </AppButton>
      </main>
      <PageFooterScene />
      </div>
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { useConfirm } from '@/composables/useConfirm'
import { ref } from 'vue'
import { IonContent, IonIcon, IonPage, useIonRouter } from '@ionic/vue'
import { chevronForwardOutline, logOutOutline } from 'ionicons/icons'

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
  max-width: 640px;
  margin: 0 auto;
}

/* Satu lembar: tanpa bingkai kartu, section dipisah ruang kosong dan judul. */
.st-card { display: grid; }

.st-card h2 {
  margin: 0 0 8px;
  color: var(--text-primary, #252525);
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: 22px;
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

.st-row--static {
  cursor: default;
}

.st-row span {
  display: grid;
  gap: 2px;
}

.st-row strong {
  font-size: 15px;
}

.st-row small {
  color: var(--text-secondary, #717178);
  font-size: 12px;
}

.st-row ion-icon {
  color: var(--text-secondary, #717178);
  font-size: 18px;
}
</style>
