<template>
  <MarketingPageLayout title="Lainnya" tab-variant="owner" :refreshable="false">
    <Reveal v-for="(group, index) in GROUPS" :key="group.title" :order="index + 1">
      <section class="mk-section">
        <div class="mk-section-head"><div><h2>{{ group.title }}</h2></div></div>
        <nav class="ow-menu" :aria-label="group.title">
          <button v-for="item in group.items" :key="item.path" type="button" @click="router.push(item.path)">
            <span class="ow-menu__tile" :class="{ 'is-gold': item.gold }"><MenuIllustration :name="item.icon" /></span>
            <span class="ow-menu__copy"><strong>{{ item.label }}</strong><small>{{ item.hint }}</small></span>
            <span aria-hidden="true">›</span>
          </button>
        </nav>
      </section>
    </Reveal>

    <button type="button" class="mk-btn mk-btn--ghost ow-logout" :disabled="loggingOut" @click="logout">
      {{ loggingOut ? 'Keluar…' : 'Keluar' }}
    </button>
    <AppNotice v-if="logoutError" tone="error">
      {{ logoutError }}
    </AppNotice>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useIonRouter } from '@ionic/vue'
import MenuIllustration, { type MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import Reveal from '@/components/ui/Reveal.vue'
import { useConfirm } from '@/composables/useConfirm'
import { authService } from '@/services/auth/authService'

const router = useIonRouter()
const { confirm } = useConfirm()
const loggingOut = ref(false)
const logoutError = ref('')

// Owner hanya memantau; hak aksesnya diatur di router/access.ts.
const GROUPS: Array<{ title: string; items: Array<{ path: string; label: string; hint: string; icon: MenuIllustrationName; gold: boolean }> }> = [
  {
    title: 'Data',
    items: [
      { path: '/owner/data/pembeli', label: 'Data pembeli', hint: 'Siapa membeli kaveling yang mana', icon: 'pembeli', gold: true },
    ],
  },
  {
    title: 'Akun',
    items: [
      { path: '/admin/akses-tim', label: 'Akses tim', hint: 'Akun Pemilik dan Admin', icon: 'tim', gold: false },
      { path: '/akun', label: 'Profil saya', hint: 'Foto, nama, dan kontak', icon: 'akun', gold: true },
      { path: '/pengaturan', label: 'Pengaturan', hint: 'Preferensi aplikasi', icon: 'pengaturan', gold: false },
    ],
  },
]

async function logout() {
  if (!(await confirm({ title: 'Keluar dari akun?', message: 'Anda perlu masuk lagi untuk membuka panel pemilik.', confirmText: 'Keluar' }))) return
  loggingOut.value = true
  logoutError.value = ''
  try {
    await authService.logout()
    router.replace('/login')
  } catch (cause) {
    logoutError.value = cause instanceof Error ? cause.message : 'Gagal keluar. Coba lagi.'
  } finally {
    loggingOut.value = false
  }
}
</script>

<style scoped>
.ow-menu button { width: 100%; min-height: 68px; display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 10px 0; border: 0; border-top: 1px solid var(--border-default); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.ow-menu button:first-child { border-top: 0; }
.ow-menu button:active { background: var(--green-50); }
.ow-menu button:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
.ow-menu__tile { box-sizing: border-box; width: 48px; height: 48px; display: grid; place-items: center; padding: 8px; border-radius: 16px; background: var(--green-50); }
.ow-menu__tile.is-gold { background: var(--gold-50); }
.ow-menu__copy { min-width: 0; }
.ow-menu strong { display: block; font-size: var(--text-md); }
.ow-menu small { display: block; margin-top: 2px; color: var(--text-secondary); font-size: var(--text-xs); }
.ow-logout { width: 100%; }
</style>
