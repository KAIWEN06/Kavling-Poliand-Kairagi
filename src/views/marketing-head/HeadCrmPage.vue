<template>
  <MarketingPageLayout title="Progres klien" tab-variant="head" @refresh="load">
    <nav class="mk-tabs" role="tablist" aria-label="Isi halaman progres">
      <button type="button" role="tab" :aria-selected="tab === 'clients'" @click="tab = 'clients'">Klien</button>
      <button type="button" role="tab" :aria-selected="tab === 'activity'" @click="tab = 'activity'">Aktivitas tim</button>
    </nav>

    <div class="crm-filters">
      <label class="mk-field">
        <span>Pemasar</span>
        <AppSelect v-model="marketingId" class="mk-input" @change="loadActivity()">
          <option value="">Semua pemasar</option>
          <option v-for="m in members" :key="m.id" :value="m.id">{{ m.full_name }}</option>
        </AppSelect>
      </label>
      <label v-if="tab === 'clients'" class="mk-field">
        <span>Tampilkan</span>
        <AppSelect v-model="view" class="mk-input">
          <option value="stale">Perlu dihubungi ({{ stale.length }})</option>
          <option value="">Semua klien ({{ scoped.length }})</option>
          <option v-for="st in usedStatuses" :key="st" :value="st">{{ crmStatusLabel(st) }} ({{ scoped.filter((c) => c.crm_status === st).length }})</option>
        </AppSelect>
      </label>
      <label v-if="tab === 'clients' && view === 'stale'" class="mk-field">
        <span>Tidak dihubungi selama</span>
        <AppSelect v-model.number="staleDays" class="mk-input">
          <option :value="3">3 hari atau lebih</option>
          <option :value="7">7 hari atau lebih</option>
          <option :value="14">14 hari atau lebih</option>
          <option :value="30">30 hari atau lebih</option>
        </AppSelect>
      </label>
      <label v-if="tab === 'clients'" class="mk-field">
        <span>Cari nama</span>
        <input v-model.trim="search" class="mk-input" type="search" enterkeyhint="search" />
      </label>
    </div>

    <SkeletonRowList v-if="loading" :rows="5" :fields="3" :badges="[2]" label="Memuat perkembangan klien" />
    <StatusIllustration v-else-if="error" :variant="resolveErrorVariant(error)" title="Data belum dapat dimuat" :on-action="() => load()" />

    <section v-else-if="tab === 'clients'" class="mk-section">
      <template v-if="!shown.length">
        <StatusIllustration v-if="search" variant="no-result" size="sm" title="Klien tidak ditemukan" description="Coba nama lain." />
        <StatusIllustration v-else-if="view === 'stale'" variant="success" size="sm" title="Tidak ada yang tertinggal" :description="`Semua klien aktif sudah dihubungi dalam ${staleDays} hari terakhir.`" />
        <StatusIllustration v-else variant="empty-people" size="sm" title="Belum ada klien" description="Tidak ada klien pada pilihan ini." />
      </template>
      <ul v-else class="crm-list">
        <li v-for="c in pager.items" :key="c.id">
          <button type="button" class="crm-row" @click="openClient(c.id)">
            <b>{{ c.full_name }}</b>
            <StatusBadge :label="crmStatusLabel(c.crm_status)" :tone="CRM_TONE[c.crm_status]" />
            <small>Pemasar: {{ c.marketing_name || 'Belum ada' }}<template v-if="c.latest_spk_status"> · SPK: {{ spkLabel(c.latest_spk_status) }}</template></small>
            <small class="crm-row__last" :class="{ 'mk-danger-text': isStale(c) }">
              {{ c.last_contacted_at ? `Terakhir dihubungi ${formatRelative(c.last_contacted_at)}` : `Belum pernah dihubungi, terdaftar ${formatDate(c.created_at)}` }}
            </small>
          </button>
        </li>
      </ul>
      <AppPagination v-model:page="pager.page" :total-pages="pager.totalPages" :total="pager.total" :page-size="pager.pageSize" label="Halaman daftar klien" />
    </section>

    <section v-else class="mk-section">
      <ActivityFeed :items="activityPager.items" :loading="activityLoading" :error="activityError" @open-client="openClient" />
      <AppPagination v-model:page="activityPager.page" :total-pages="activityPager.totalPages" :total="activityPager.total" :page-size="activityPager.pageSize" label="Halaman aktivitas tim" />
    </section>
  </MarketingPageLayout>
</template>

<script setup lang="ts">
import AppSelect from '@/components/ui/AppSelect.vue';
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonRowList from '@/components/ui/skeletons/SkeletonRowList.vue'
import { computed, onMounted, ref } from 'vue'
import { useIonRouter } from '@ionic/vue'
import MarketingPageLayout from '@/components/marketing/shared/MarketingPageLayout.vue'
import StatusBadge from '@/components/ui/StatusBadge.vue'
import ActivityFeed from '@/components/marketing/shared/ActivityFeed.vue'
import {
  getMarketingActivity,
  getTeamMembers,
  listClients,
  type ActivityItem,
  type ClientListItem,
  type TeamMember,
} from '@/services/marketing/marketingCrmService'
import AppPagination from '@/components/ui/AppPagination.vue'
import { usePagination } from '@/composables/usePagination'
import { CRM_STATUSES, CRM_TONE, crmStatusLabel, formatDate, formatRelative, spkLabel, spkTone } from '@/utils/marketingStatus'

const router = useIonRouter()
const clients = ref<ClientListItem[]>([])
const members = ref<TeamMember[]>([])
const activity = ref<ActivityItem[]>([])
const loading = ref(true)
const loaded = ref(false)
const error = ref('')
const activityLoading = ref(false)
const activityError = ref('')
const marketingId = ref('')
const tab = ref<'clients' | 'activity'>('clients')
/* 'stale', '' (semua), atau nama status. */
const view = ref('stale')
const search = ref('')
const staleDays = ref(7)

const scoped = computed(() => clients.value.filter((c) => !marketingId.value || c.marketing_id === marketingId.value))
/* Hanya status yang berisi; yang sedang dipilih tetap ada walau kosong. */
const usedStatuses = computed(() =>
  CRM_STATUSES.filter((st) => st === view.value || scoped.value.some((c) => c.crm_status === st)),
)
const lastTouch = (c: ClientListItem) => String(c.last_contacted_at || c.created_at)
const isStale = (c: ClientListItem) =>
  c.crm_status !== 'Berhasil' &&
  c.crm_status !== 'Tidak Lanjut' &&
  new Date(lastTouch(c)).getTime() < Date.now() - staleDays.value * 86400000
const stale = computed(() => scoped.value.filter(isStale).sort((a, b) => lastTouch(a).localeCompare(lastTouch(b))))
const shown = computed(() => {
  const rows = view.value === 'stale' ? stale.value : scoped.value.filter((c) => !view.value || c.crm_status === view.value)
  const q = search.value.toLowerCase()
  return q ? rows.filter((c) => c.full_name.toLowerCase().includes(q)) : rows
})

const pager = usePagination(shown, { pageSize: 8, resetOn: [marketingId, view, staleDays, search] })
const activityPager = usePagination(activity, { pageSize: 8, resetOn: marketingId })

function openClient(id: number) {
  router.push(`/kepala-marketing/clients/${id}`)
}

async function loadActivity({ silent = false }: LoadOptions = {}) {
  if (!silent) {
    activityLoading.value = true
    activityError.value = ''
  }
  try {
    activity.value = await getMarketingActivity(marketingId.value || null, 30)
  } catch (cause) {
    if (!silent) activityError.value = cause instanceof Error ? cause.message : 'Aktivitas gagal dimuat.'
  } finally {
    activityLoading.value = false
  }
}

async function load({ silent = false }: LoadOptions = {}) {
  if (!loaded.value) loading.value = true
  error.value = ''
  try {
    const [rows, team] = await Promise.all([listClients(), getTeamMembers()])
    clients.value = rows
    members.value = team.filter((m) => m.role === 'marketing')
    loaded.value = true
  } catch (cause) {
    if (!silent || !loaded.value) error.value = cause instanceof Error ? cause.message : 'Periksa koneksi, lalu coba lagi.'
  } finally {
    loading.value = false
  }
  await loadActivity({ silent })
}

onMounted(load)

useRealtimeRefresh(
  ['customers', 'customer_followups', 'customer_crm_status_history', 'lot_transactions', 'spk_requests', 'profiles'],
  () => load({ silent: true }),
)

</script>

<style scoped>
.crm-filters { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
.crm-list { list-style: none; margin: 0; padding: 0; overflow: hidden; border: 1px solid var(--border-default); border-radius: 12px; }
.crm-list li + li { border-top: 1px solid var(--border-default); }
.crm-row { display: grid; width: 100%; min-height: 72px; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 12px; padding: 12px; border: 0; background: none; color: var(--text-primary); font: inherit; text-align: left; cursor: pointer; }
.crm-row:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: -3px; }
.crm-row b { font-size: var(--text-md); overflow-wrap: anywhere; }
.crm-row small { grid-column: 1 / -1; font-size: var(--text-xs); }
.crm-row small:not(.mk-danger-text) { color: var(--text-secondary); }
</style>
