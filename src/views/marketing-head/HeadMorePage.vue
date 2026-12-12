<template>
  <MarketingPageLayout title="Lainnya" tab-variant="head" :refreshable="false">
    <Reveal v-for="(group, index) in groups" :key="group.title" :order="index + 1">
      <section class="mk-section" :aria-label="group.title">
        <div class="mk-section-head"><div><h2>{{ group.title }}</h2></div></div>
        <nav class="mk-menu">
          <button v-for="item in group.items" :key="item.path" type="button" @click="router.push(item.path)">
            <span class="mk-menu__icon" :class="{ 'is-gold': item.gold }">
              <MenuIllustration :name="item.icon" />
              <span v-if="badgeFor(item.icon)" class="mk-menu__badge" aria-hidden="true">{{ badgeFor(item.icon)! > 99 ? '99+' : badgeFor(item.icon) }}</span>
            </span>
            <span class="mk-menu__text"><strong>{{ item.label }}</strong><small>{{ item.hint }}</small><span v-if="badgeFor(item.icon)" class="sr-only">, {{ badgeFor(item.icon) }} menunggu</span></span>
            <ion-icon class="mk-menu__chevron" :icon="chevronForwardOutline" aria-hidden="true" />
          </button>
        </nav>
      </section>
    </Reveal>
    
    <button type="button" class="mk-btn mk-btn--ghost mk-logout" :disabled="loggingOut" @click="logout">
      {{ loggingOut ? 'Keluar…' : 'Keluar' }}
    </button>
    <AppNotice v-if="logoutError" tone="error">
      {{ logoutError }}
    </AppNotice>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import AppNotice from '@/components/ui/AppNotice.vue'
import Reveal from '@/components/ui/Reveal.vue'
import { ref } from 'vue'
import { IonIcon, useIonRouter } from '@ionic/vue'
import { chevronForwardOutline } from 'ionicons/icons'
import MenuIllustration from '@/components/home/MenuIllustration.vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import { useMarketingTaskBadges } from '@/composables/useMarketingTaskBadges'
import { useConfirm } from '@/composables/useConfirm'
import { authService } from '@/services/auth/authService'

const router = useIonRouter()
const { confirm } = useConfirm()
const { counts: badgeCounts } = useMarketingTaskBadges()
const badgeFor = (icon: string) => badgeCounts.value[icon as keyof typeof badgeCounts.value]
const loggingOut = ref(false)
const logoutError = ref('')

const groups = [
  {
    title: 'Transaksi',
    items: [
      { path: '/kepala-marketing/spk', label: 'Status SPK', hint: 'Menunggu, disetujui, atau ditolak', icon: 'spk' as const, gold: true },
      { path: '/kepala-marketing/pembayaran', label: 'Pembayaran', hint: 'Jatuh tempo dan keterlambatan', icon: 'pembayaran' as const, gold: false },
      { path: '/kepala-marketing/komisi', label: 'Komisi', hint: 'Per anggota tim', icon: 'komisi' as const, gold: true },
    ],
  },
  {
    title: 'Pantauan',
    items: [
      { path: '/kepala-marketing/laporan?tab=regions', label: 'Asal konsumen', hint: 'Per wilayah dan jalur masuk', icon: 'lokasi' as const, gold: true },
      { path: '/kepala-marketing/laporan?tab=performance', label: 'Performa', hint: 'Peringkat anggota tim', icon: 'minat' as const, gold: false },
      { path: '/kepala-marketing/siteplan', label: 'Denah', hint: 'Status kaveling', icon: 'denah' as const, gold: false },
    ],
  },
  {
    title: 'Akun dan bantuan',
    items: [
      { path: '/pengaturan', label: 'Pengaturan', hint: 'Preferensi aplikasi', icon: 'pengaturan' as const, gold: false },
    ],
  },
]

async function logout() {
  if (!(await confirm({ title: 'Keluar dari akun?', message: 'Anda perlu masuk lagi untuk membuka panel kepala pemasaran.', confirmText: 'Keluar' }))) return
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
.mk-menu button { width: 100%; min-height: 68px; display: grid; grid-template-columns: 48px minmax(0, 1fr) 18px; align-items: center; gap: var(--space-3); padding: 10px 0; border: 0; border-top: 1px solid var(--border-default); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; touch-action: manipulation; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
.mk-menu button:first-child { border-top: 0; }
.mk-menu button:active { background: var(--green-50); }
.mk-menu button:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
@media (hover: hover) and (pointer: fine) {
  .mk-menu button:hover { background: var(--green-50); }
}
.mk-menu__icon { box-sizing: border-box; display: grid; place-items: center; width: 48px; height: 48px; padding: 8px; border-radius: 16px; background: var(--green-50); }
.mk-menu__icon.is-gold { background: var(--gold-50); }
.mk-menu__text { min-width: 0; }
.mk-menu__text strong { display: block; font-size: var(--text-md); }
.mk-menu__text small { display: block; margin-top: 2px; color: var(--text-secondary); font-size: var(--text-xs); }
.mk-menu__chevron { color: var(--text-secondary); font-size: 1.125rem; }
.mk-scope p { margin: 6px 0 0; font-size: var(--text-sm); line-height: 1.5; color: var(--text-secondary); }
.mk-logout { width: 100%; }
/* Sama dengan lencana HomeMenu: putih di atas #A8322D = 6,9:1. */
.mk-menu__icon { position: relative; }
.mk-menu__badge {
  position: absolute; top: -4px; right: -4px; box-sizing: border-box; min-width: 20px; height: 20px; padding: 0 6px;
  border-radius: 10px; background: var(--danger-text, #a8322d); box-shadow: 0 0 0 2px var(--surface-primary, #fff);
  color: #fff; font: 700 11px/20px var(--font-ui); font-variant-numeric: tabular-nums; text-align: center;
}
.sr-only { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
</style>
