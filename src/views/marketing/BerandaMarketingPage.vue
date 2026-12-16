<template>
  <ion-page class="pl-marketing marketing-page">
    <AppHeader variant="marketing" title="PoliLand Kairagi" :show-back="false" />

    <ion-content :fullscreen="false" class="marketing-content">
      <main class="dash">
        <!-- 1. Banner -->
        <section class="banner" aria-labelledby="banner-title">
          <p class="banner__date">{{ today }}</p>
          <h1 id="banner-title" class="banner__title">Halo, {{ marketingName }}</h1>
          <button type="button" class="banner__cta" @click="goTo('/marketing/siteplan')">Lihat denah</button>
        </section>

        <!-- 2. Widget atas (bar komisi) -->
        <div v-if="roleLoading" class="dash__skel dash__skel--top" role="status" aria-label="Memuat komisi">
          <Skeleton height="66px" border-radius="12px" />
        </div>
        <template v-else>
          <component :is="widget.component" v-for="widget in topWidgets" :key="widget.id" />
        </template>

        <!-- 3. Menu -->
        <HomeMenu class="dash__menu" :play="menuPlay" :items="menuItems" label="Menu pemasar" @select="openMenu" />

        <MarketingStartChecklist ref="startChecklist" class="dash__start" />

        <SurveyAgendaCard variant="marketing" />

        <!-- 4. Isi: widget ditentukan registri berdasarkan role -->
        <div v-if="roleLoading" class="dash__skel" role="status" aria-label="Memuat widget">
          <Skeleton v-for="n in 3" :key="n" height="120px" border-radius="12px" />
        </div>
        <template v-else>
          <component :is="widget.component" v-for="widget in mainWidgets" :key="widget.id" />
        </template>
      </main>

      <!-- Penutup: bukit dan matahari seperti beranda -->
      <div class="dash-footer" aria-hidden="true">
        <SceneBackdrop class="dash-footer__scene" height="100%" :sway="false" />
      </div>
    </ion-content>

    <MobileTabBar variant="marketing" />
  </ion-page>
</template>


<script setup lang="ts">
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import {
  IonPage,
  IonContent,
  useIonRouter,
} from '@ionic/vue'

import { computed, onMounted, provide, ref } from 'vue'
import SurveyAgendaCard from '@/components/common/SurveyAgendaCard.vue'
import MarketingStartChecklist from '@/components/marketing/MarketingStartChecklist.vue'

import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
import HomeMenu from '@/components/home/HomeMenu.vue'
import type { MenuIllustrationName } from '@/components/home/MenuIllustration.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import { useRoleWidgets } from '@/composables/useRoleWidgets'
import { MARKETING_DASHBOARD_KEY } from '@/components/marketing/widgets/marketingDashboardContext'

import { supabase } from '@/services/config/supabase'
import { useMarketingReport } from '@/composables/useMarketingReport'
import { useMarketingTaskBadges } from '@/composables/useMarketingTaskBadges'
import { periodRange } from '@/utils/marketingStatus'


/* =====================================================
   ROUTER
   ===================================================== */

const ionRouter = useIonRouter()

const today = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
}).format(new Date())


/* =====================================================
   USER
   ===================================================== */

const marketingName = ref('Pemasar')

async function loadMarketingName() {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError) {
      throw userError
    }

    if (!user) {
      throw new Error('Pengguna pemasar tidak ditemukan.')
    }

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError) {
      throw profileError
    }

    const fullName = profile?.full_name?.trim()
    if (fullName) {
      marketingName.value = fullName
    }
  } catch (error) {
    console.error(
      '[Beranda pemasar] Gagal memuat nama profil:',
      error,
    )
  }
}


/* =====================================================
   COMMISSION
   ===================================================== */

// Data dari RPC get_marketing_report / get_marketing_activity yang dibatasi ke Marketing login.
const { load: loadReport, report, loading: reportLoading, s, crm, error: reportError } = useMarketingReport()

// Widget ditentukan registri berdasarkan role. Selama profil belum terbaca, tampilkan skeleton agar tidak ada widget yang salah sempat muncul.
const { roleLoading, widgetsIn } = useRoleWidgets('beranda-marketing')
const topWidgets = widgetsIn('top')
const mainWidgets = widgetsIn('main')
const refreshTick = ref(0)
const startChecklist = ref<InstanceType<typeof MarketingStartChecklist> | null>(null)


// Dihitung tiap muat, agar "bulan ini" ikut berganti saat aplikasi dibiarkan terbuka.
const loadMonthReport = (silent = false) => loadReport({ ...periodRange('month'), marketingId: null }, { silent })

/* ---------- menu ikon ---------- */
const MENU: { id: MenuIllustrationName; label: string; gold?: boolean }[] = [
  { id: 'denah', label: 'Denah' },
  { id: 'lokasi', label: 'Kaveling', gold: true },
  { id: 'tim', label: 'Klien' },
  { id: 'klien', label: 'Tambah klien', gold: true },
  { id: 'spk', label: 'Status SPK', gold: true },
  { id: 'pembayaran', label: 'Pembayaran' },
  { id: 'minat', label: 'Komisi', gold: true },
  { id: 'ulasan', label: 'Tindak lanjut' },
]
const { counts: badgeCounts } = useMarketingTaskBadges()
const menuItems = computed(() => {
  const badges: Partial<Record<MenuIllustrationName, number | undefined>> = {
    tim: report.value ? crm('Baru') + crm('Belum Dihubungi') : undefined,
    spk: badgeCounts.value.spk,
    pembayaran: badgeCounts.value.pembayaran,
  }
  return MENU.map((item) => ({ ...item, badge: badges[item.id] }))
})
const menuRoutes: Partial<Record<MenuIllustrationName, string>> = {
  denah: '/marketing/siteplan',
  lokasi: '/kavling',
  tim: '/marketing/clients',
  klien: '/marketing/clients/new',
  spk: '/marketing/pengajuan',
  pembayaran: '/marketing/pembayaran',
  minat: '/marketing/komisi',
  ulasan: '/marketing/tindak-lanjut',
}
const menuPlay = ref(false)

function openMenu(id: MenuIllustrationName) {
  const path = menuRoutes[id]
  if (path) goTo(path)
}


onMounted(() => {
  // Dua frame agar menu punya keadaan awal untuk dianimasikan.
  requestAnimationFrame(() => requestAnimationFrame(() => { menuPlay.value = true }))
  loadMarketingName()
  void loadMonthReport()
})


/* =====================================================
   NAVIGATION
   ===================================================== */

function goTo(path: string) {
  ionRouter.push(path)
}

provide(MARKETING_DASHBOARD_KEY, { s, crm, report, reportLoading, reportError, refreshTick, goTo })

useRealtimeRefresh(
  ['customers', 'customer_followups', 'customer_crm_status_history', 'lot_transactions', 'spk_requests', 'payments', 'installment_schedules', 'marketing_commissions', 'survey_requests', 'lots'],
  () => {
    refreshTick.value += 1
    return Promise.all([loadMonthReport(true), startChecklist.value?.refresh()])
  },
)

</script>


<style scoped>
.marketing-content { --background: var(--surface-primary); --padding-bottom: 0px; }
.marketing-content::part(scroll) { overflow-x: hidden; }

.dash {
  width: min(100%, var(--tablet-max));
  margin-inline: auto;
  padding: 0 20px 8px;
  color: var(--text-primary);
  font-family: var(--font-ui);
}

button { touch-action: manipulation; -webkit-tap-highlight-color: transparent; user-select: none; -webkit-user-select: none; }
button:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 2px; }

/* ---------- banner (sama dengan Beranda Admin) ---------- */
.banner {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 12px -8px 0;
  padding: 16px 20px 20px;
  border-radius: var(--radius-card);
  background:
    radial-gradient(120% 90% at 100% 0%, rgba(203, 160, 68, 0.3), rgba(203, 160, 68, 0) 62%),
    var(--surface-forest);
  color: var(--on-forest);
}
.banner__date { margin: 0; color: var(--poliland-gold-soft); font-size: var(--text-sm); }
.banner__title { margin: 8px 0 0; font-family: var(--font-display); font-size: clamp(27px, 7.6vw, 38px); font-weight: 650; line-height: 1.12; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.banner__cta { min-height: 44px; margin-top: 16px; padding: 0 20px; border: 0; border-radius: var(--radius-control); background: var(--poliland-gold); color: var(--ink); font: 700 14px/1 var(--font-ui); cursor: pointer; }
.banner__cta:focus-visible { outline-color: #fff; }


.dash__menu { margin: 0 -12px 8px; }
.dash__start { margin-bottom: 16px; }

.dash__skel { display: grid; gap: 12px; padding-top: 24px; }
.dash__skel--top { padding-top: 10px; }

/* ---------- footer: sama dengan beranda ---------- */
.dash-footer { position: relative; height: calc(200px + var(--safe-bottom)); overflow: hidden; background: linear-gradient(180deg, var(--surface-primary) 0%, var(--pl-paper) 55%); }
.dash-footer__scene :deep(.sun) { top: 0; right: -90px; width: 260px; height: 200px; background: radial-gradient(closest-side, rgba(244, 214, 154, 0.7), rgba(244, 214, 154, 0)); }

@media (max-width: 360px) { .dash { padding-inline: 16px; } .banner { margin-inline: -4px; } }

</style>
