<template>
  <ion-page class="pl-admin pl-sheet team-page">
    <AppHeader
      variant="admin"
      title="PoliLand Kairagi"
      :show-back="false"
    />

    <ion-content :fullscreen="true">
      <AdminPageFill>
      <main class="team-shell">
        <PageBackButton v-if="!selectedMarketing && (currentRole === 'admin' || currentRole === 'owner')" :fallback="currentRole === 'owner' ? '/owner/lainnya' : '/admin/lainnya'" />

        <template v-if="selectedMarketing">
          <div class="detail-topbar">
            <PageBackButton :handler="closeMarketingDetail" label="Akses Tim" />
          </div>

          <section class="detail-heading">
            <div class="avatar avatar--large">
              <img v-if="selectedMarketing.photo_url" :src="selectedMarketing.photo_url" alt="" />
              <span v-else>{{ initials(selectedMarketing) }}</span>
            </div>
            <div class="detail-heading__copy">
              <h1>{{ selectedMarketing.full_name || 'Tanpa nama' }}</h1>
              <p>{{ selectedMarketing.email || 'Email tidak tersedia' }}</p>
              <span :class="['status-pill', selectedMarketing.is_active ? 'is-active' : 'is-inactive']">
                {{ selectedMarketing.is_active ? 'Aktif' : 'Nonaktif' }}
              </span>
            </div>
          </section>

          <section class="profile-information">
            <div><span>Nomor telepon</span><strong>{{ selectedMarketing.phone || 'Belum diisi' }}</strong></div>
            <div><span>Nomor WhatsApp</span><strong>{{ selectedMarketing.whatsapp_phone || 'Belum diisi' }}</strong></div>
            <div><span>Alamat</span><strong>{{ selectedMarketing.address || 'Belum diisi' }}</strong></div>
            <div><span>Tanggal bergabung</span><strong>{{ formatDate(selectedMarketing.join_date) }}</strong></div>
          </section>

          <section class="section-block">
            <div class="section-heading section-heading--filter">
              <div>
                <h2>Kinerja pemasar</h2>
              </div>
              <AppSelect v-model="detailPeriod" aria-label="Periode performa" @change="loadMarketingDetail">
                <option value="30d">30 hari</option>
                <option value="90d">3 bulan</option>
                <option value="180d">6 bulan</option>
                <option value="all">Semua waktu</option>
              </AppSelect>
            </div>

            <SkeletonStatGrid v-if="detailLoading" :count="4" label="Memuat data performa" />
            <StatusIllustration v-else-if="detailError" :variant="resolveErrorVariant(detailError)" size="sm" title="Detail tidak dapat dimuat" :on-action="loadMarketingDetail" />
            <template v-else-if="marketingDetail">
              <div class="metric-grid">
                <article class="metric-card"><span>Total klien</span><strong>{{ number(marketingDetail.metrics.total_clients) }}</strong><small>Seluruh klien terdaftar</small></article>
                <article class="metric-card"><span>Klien baru</span><strong>{{ number(marketingDetail.metrics.new_clients) }}</strong><small>Sesuai periode</small></article>
                <article class="metric-card"><span>Klien terjual</span><strong>{{ number(marketingDetail.metrics.sold_clients) }}</strong><small>Klien unik dengan transaksi terjual</small></article>
                <article class="metric-card"><span>Kaveling terjual</span><strong>{{ number(marketingDetail.metrics.sold_lots) }}</strong><small>Tiap nomor dihitung sekali</small></article>
                <article class="metric-card metric-card--wide"><span>Nilai penjualan</span><strong>{{ currency(marketingDetail.metrics.sales_value) }}</strong><small>Akumulasi harga akhir transaksi terjual</small></article>
              </div>

              <div class="conversion-card">
                <div class="conversion-card__heading"><span>Konversi klien</span><strong>{{ marketingDetail.metrics.conversion_rate }}%</strong></div>
                <div class="progress-track"><span :style="{ width: `${Math.min(100, marketingDetail.metrics.conversion_rate)}%` }"></span></div>
                <small>Klien unik bertransaksi terjual dibandingkan seluruh klien yang dibawa pemasar ini.</small>
              </div>

              <div class="transaction-summary">
                <div><span>Transaksi pemesanan</span><strong>{{ number(marketingDetail.metrics.booking_transactions) }}</strong></div>
                <div><span>Transaksi Batal</span><strong>{{ number(marketingDetail.metrics.cancelled_transactions) }}</strong></div>
              </div>

              <div class="commission-section">
                <div class="section-heading"><div><h2>Komisi pemasar</h2></div></div>
                <div class="commission-total"><span>Total komisi periode ini</span><strong>{{ currency(marketingDetail.metrics.total_commission) }}</strong></div>
                <div class="commission-breakdown">
                  <div><span>Belum dibayarkan</span><strong>{{ currency(marketingDetail.metrics.pending_commission) }}</strong></div>
                  <div><span>Sudah dibayarkan</span><strong>{{ currency(marketingDetail.metrics.paid_commission) }}</strong></div>
                </div>
                <p class="helper-text">Komisi yang dibatalkan tidak masuk total.</p>
              </div>
            </template>
          </section>

          <section class="section-block">
            <div class="section-heading"><div><h2>Klien yang ditangani</h2></div><span class="count-pill">{{ marketingDetail?.clients.length || 0 }} klien</span></div>
            <SkeletonCardList v-if="detailLoading" :count="3" :lines="3" label="Memuat daftar klien" />
            <StatusIllustration v-else-if="!marketingDetail?.clients.length" variant="empty-people" size="sm" title="Belum ada klien" description="Belum ada klien yang terhubung dengan pemasar ini." />
            <div v-else class="client-list">
              <article v-for="client in marketingDetail.clients" :key="client.id" class="client-card">
                <div class="client-card__top">
                  <div class="client-avatar">{{ initials({ full_name: client.full_name, email: client.email }) }}</div>
                  <div class="client-card__identity"><strong>{{ client.full_name }}</strong><span>{{ client.phone || client.email || 'Kontak belum tersedia' }}</span><small>Terdaftar {{ formatDate(client.created_at) }}</small></div>
                </div>
                <div v-if="client.transactions.length" class="client-transactions">
                  <div v-for="transaction in client.transactions" :key="transaction.id" class="transaction-row">
                    <div><strong>{{ transaction.lot_number || `Kaveling #${transaction.lot_id}` }}</strong><small>{{ transaction.payment_type === 'Installment' ? 'Cicilan' : 'Tunai' }} · {{ currency(transaction.final_price) }}</small></div>
                    <span :class="['transaction-status', transaction.status.toLowerCase()]">{{ transactionStatus(transaction.status) }}</span>
                  </div>
                </div>
                <p v-else class="no-transaction">Belum memiliki transaksi.</p>
              </article>
            </div>  
          </section>

          <section class="section-block">
            <div class="section-heading"><div><h2>Daftar komisi</h2></div></div>
            <StatusIllustration v-if="!marketingDetail?.commissions.length" variant="empty-transaction" size="sm" title="Belum ada komisi" description="Catatan komisi akan tampil di sini setelah dicatat Admin." />
            <div v-else class="commission-list">
              <article v-for="commission in marketingDetail.commissions" :key="commission.id" class="commission-row">
                <div><strong>{{ commission.commission_type === 'Sales' ? 'Komisi Penjualan' : 'Komisi tanda jadi' }}</strong><small>{{ commission.customer_name || 'Klien tidak tersedia' }} · {{ commission.lot_number || 'Kaveling tidak tersedia' }}</small><small>{{ formatDate(commission.created_at) }}</small></div>
                <div class="commission-row__amount"><strong>{{ currency(commission.commission_amount) }}</strong><span :class="['commission-status', commission.status.toLowerCase()]">{{ commissionStatus(commission.status) }}</span></div>
              </article>
            </div>
          </section>
        </template>

        <template v-else>
          <header class="page-heading">
            <div>
              <h1>Kelola Anggota</h1>
            </div>
            <AppButton v-if="canCreate" variant="primary" size="medium" @click="openCreate">
              <ion-icon :icon="addOutline" slot="start" />Tambah
            </AppButton>
          </header>

          <section class="team-stats" aria-label="Ringkasan anggota">
            <article><span>Total anggota</span><strong>{{ number(scopedMembers.length) }}</strong></article>
            <article><span>Aktif</span><strong>{{ number(activeCount) }}</strong></article>
            <article><span>Nonaktif</span><strong>{{ number(inactiveCount) }}</strong></article>
          </section>

          <div v-choice-group v-if="currentRole !== 'owner'" class="team-tabs" role="tablist" aria-label="Jenis anggota">
            <button type="button" role="tab" :aria-selected="activeTab === 'owner'" :class="{ selected: activeTab === 'owner' }" @click="activeTab = 'owner'">
              Pemilik <span>{{ ownerMembers.length }}</span>
            </button>
            <button type="button" role="tab" :aria-selected="activeTab === 'marketing'" :class="{ selected: activeTab === 'marketing' }" @click="activeTab = 'marketing'">
              Pemasar <span>{{ marketingMembers.length }}</span>
            </button>
          </div>

          <section class="filters" aria-label="Pencarian dan filter anggota">
            <label class="search-field"><span>Pencarian</span><div><ion-icon :icon="searchOutline" /><input v-model="query" type="search" placeholder="Cari nama atau email..." /></div></label>
            <label><span>Status</span><AppSelect v-model="statusFilter"><option value="all">Semua status</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></AppSelect></label>
            <label v-if="activeTab === 'marketing'"><span>Performa</span><AppSelect v-model="overviewPeriod" @change="loadOverview()"><option value="30d">30 hari</option><option value="90d">3 bulan</option><option value="180d">6 bulan</option><option value="all">Semua waktu</option></AppSelect></label>
          </section>

          <SkeletonCardList v-if="loading" :count="5" :lines="3" label="Memuat anggota tim" />
          <StatusIllustration v-else-if="pageError" :variant="resolveErrorVariant(pageError)" title="Data tim gagal dimuat" fill :on-action="() => load()" />
          <template v-else>
            <section v-if="activeTab === 'owner'" class="member-section">
              <div class="section-heading"><div><h2>Daftar pemilik</h2><p class="section-description">Akun pemilik tidak bisa diubah atau dinonaktifkan dari sini.</p></div></div>
              <StatusIllustration v-if="visibleOwners.length === 0" variant="no-result" size="sm" title="Pemilik tidak ditemukan" description="Belum ada akun pemilik yang sesuai dengan filter." />
              <div v-else class="member-list">
                <article v-for="member in visibleOwners" :key="member.id" class="member-card">
                  <div class="avatar"><img v-if="member.photo_url" :src="member.photo_url" alt="" /><span v-else>{{ initials(member) }}</span></div>
                  <div class="member-main"><strong>{{ member.full_name || 'Tanpa nama' }}</strong><span>{{ member.email || 'Email tidak tersedia' }}</span><small>{{ member.phone || 'Nomor telepon belum diisi' }}</small></div>
                  <div class="member-meta"><span class="role-pill role-pill--owner">Pemilik</span><span :class="['status-pill', member.is_active ? 'is-active' : 'is-inactive']">{{ member.is_active ? 'Aktif' : 'Nonaktif' }}</span></div>
                </article>
              </div>

              <template v-if="currentRole === 'owner'">
                <div class="section-heading admin-subheading"><div><h2>Daftar Admin</h2></div><span class="count-pill">{{ adminMembers.length }}</span></div>
                <StatusIllustration v-if="visibleAdmins.length === 0" variant="no-result" size="sm" title="Admin tidak ditemukan" description="Belum ada akun Admin yang sesuai dengan filter." />
                <div v-else class="member-list">
                  <article v-for="member in visibleAdmins" :key="member.id" class="member-card">
                    <div class="avatar"><span>{{ initials(member) }}</span></div>
                    <div class="member-main"><strong>{{ member.full_name || 'Tanpa nama' }}</strong><span>{{ member.email || 'Email tidak tersedia' }}</span><small>Admin PoliLand</small></div>
                    <div class="member-meta"><span class="role-pill">Admin</span><span :class="['status-pill', member.is_active ? 'is-active' : 'is-inactive']">{{ member.is_active ? 'Aktif' : 'Nonaktif' }}</span><button v-if="canManage(member)" class="text-action" type="button" :disabled="processingId === member.id" @click="toggleActive(member)">{{ member.is_active ? 'Nonaktifkan' : 'Aktifkan' }}</button></div>
                  </article>
                </div>
                <div class="section-heading admin-subheading"><div><h2>Daftar Kepala Pemasaran</h2></div><span class="count-pill">{{ headMembers.length }}</span></div>
                <StatusIllustration v-if="visibleHeads.length === 0" variant="no-result" size="sm" title="Kepala Pemasaran tidak ditemukan" description="Belum ada akun Kepala Pemasaran yang sesuai dengan filter." />
                <div v-else class="member-list">
                  <article v-for="member in visibleHeads" :key="member.id" class="member-card">
                    <div class="avatar"><span>{{ initials(member) }}</span></div>
                    <div class="member-main"><strong>{{ member.full_name || 'Tanpa nama' }}</strong><span>{{ member.email || 'Email tidak tersedia' }}</span><small>Tim pemasaran</small></div>
                    <div class="member-meta"><span class="role-pill">Kepala</span><span :class="['status-pill', member.is_active ? 'is-active' : 'is-inactive']">{{ member.is_active ? 'Aktif' : 'Nonaktif' }}</span><button v-if="canManage(member)" class="text-action" type="button" :disabled="processingId === member.id" @click="toggleActive(member)">{{ member.is_active ? 'Nonaktifkan' : 'Aktifkan' }}</button></div>
                  </article>
                </div>
              </template>
            </section>

            <section v-else class="member-section">
              <div class="section-heading"><div><p class="eyebrow">Tim pemasaran</p><h2>Kinerja pemasar</h2><p class="section-description">Pilih anggota untuk melihat klien, transaksi, dan komisinya.</p></div></div>
              <StatusIllustration v-if="overviewLoading" variant="processing" size="sm" title="Menghitung performa" description="Kinerja pemasar sedang dihitung." />
              <StatusIllustration v-else-if="visibleMarketing.length === 0" variant="no-result" size="sm" title="Pemasar tidak ditemukan" description="Belum ada pemasar yang sesuai dengan filter." />
              <div v-else class="member-list">
                <article v-for="member in visibleMarketing" :key="member.id" class="marketing-card">
                  <div class="marketing-card__identity">
                    <div class="avatar"><img v-if="member.photo_url" :src="member.photo_url" alt="" /><span v-else>{{ initials(member) }}</span></div>
                    <div class="member-main"><strong>{{ member.full_name || 'Tanpa nama' }}</strong><span>{{ member.email || 'Email tidak tersedia' }}</span><small>{{ member.whatsapp_phone ? `WhatsApp: ${member.whatsapp_phone}` : (member.phone || 'Kontak belum diisi') }}</small></div>
                    <span :class="['status-pill', member.is_active ? 'is-active' : 'is-inactive']">{{ member.is_active ? 'Aktif' : 'Nonaktif' }}</span>
                  </div>
                  <div class="marketing-metrics">
                    <div><strong>{{ number(summaryFor(member.id).total_clients) }}</strong><span>Klien</span></div>
                    <div><strong>{{ number(summaryFor(member.id).sold_lots) }}</strong><span>Kaveling terjual</span></div>
                    <div><strong>{{ currencyCompact(summaryFor(member.id).sales_value) }}</strong><span>Nilai penjualan</span></div>
                  </div>
                  <div class="marketing-card__footer">
                    <span>Konversi {{ conversionRate(summaryFor(member.id)) }}%</span>
                    <div class="marketing-card__actions">
                      <button v-if="canManage(member)" class="text-action" type="button" @click="openEditMarketing(member)">Ubah</button>
                      <button v-if="canManage(member)" class="text-action" type="button" :disabled="processingId === member.id" @click="toggleActive(member)">{{ member.is_active ? 'Nonaktifkan' : 'Aktifkan' }}</button>
                      <button class="detail-action" type="button" @click="openMarketingDetail(member)">Lihat Detail <ion-icon :icon="chevronForwardOutline" /></button>
                    </div>
                  </div>
                </article>
              </div>
            </section>
          </template>

        </template>
      </main>
      </AdminPageFill>
    </ion-content>

    <MobileTabBar v-if="currentRole === 'admin' || currentRole === 'owner'" variant="admin" />

    <AppModal
      guard-unsaved
      v-model="createOpen"
      :title="`Tambah ${roleLabel(form.role)}`"
      :confirm-text="`Buat akun ${roleLabel(form.role)}`"
      :loading="saving"
      @confirm="createMember"
    >
      <form class="create-form" @submit.prevent>
        <label class="form-label">Jenis akun
          <AppSelect v-model="form.role" :disabled="saving"><option v-for="role in availableCreateRoles" :key="role" :value="role">{{ roleLabel(role) }}</option></AppSelect>
        </label>
        <div v-if="form.role === 'owner'" class="security-note"><strong>Perhatian: akun pemilik</strong><p>Pemilik memiliki hak akses tertinggi. Akun pemilik yang sudah ada tidak dapat diubah atau dinonaktifkan melalui halaman ini.</p></div>
        <div v-if="form.role === 'admin'" class="security-note"><strong>Perhatian: akun Admin</strong><p>Admin dapat membuat pemilik dan mengelola pemasar, tetapi tidak dapat mengelola akun Admin atau pemilik yang sudah ada.</p></div>
        <div v-if="form.role === 'marketing_head'" class="security-note"><strong>Perhatian: akun Kepala Pemasaran</strong><p>Kepala Pemasaran dapat melihat semua klien, SPK, dan pembayaran, tetapi tidak dapat mengubahnya.</p></div>
        <AppInput v-model="form.fullName" data-input="name" label="Nama lengkap" required />
        <AppInput v-model="form.email" label="Email" type="email" required />
        <template v-if="form.role === 'marketing'">
          <AppInput v-model="form.phone" label="Nomor telepon" type="tel" />
          <AppInput v-model="form.whatsappPhone" label="Nomor WhatsApp" type="tel" />
          <AppInput v-model="form.address" label="Alamat" />
          <label class="form-label date-field">
            Tanggal bergabung
            <DateField clearable v-model="form.joinDate" :disabled="saving" />
          </label>
        </template>
        <AppInput v-model="form.password" label="Kata sandi awal" type="password" required :data-missing="form.password && form.password.length < 8 ? 'Minimal 8 karakter' : null" />
        <AppInput v-model="form.confirmPassword" label="Konfirmasi kata sandi" type="password" required :data-missing="form.confirmPassword && form.password !== form.confirmPassword ? 'Belum sama dengan kata sandi' : null" />
        <AppNotice v-if="formError" tone="error">
          {{ formError }}
        </AppNotice>
      </form>
    </AppModal>

    <AppModal
      guard-unsaved
      v-model="editOpen"
      title="Ubah data pemasar"
      confirm-text="Simpan Perubahan"
      :loading="editSaving"
      @confirm="saveMarketing"
    >
      <form class="create-form" @submit.prevent>
        <p class="edit-description">Perbarui informasi anggota pemasaran. Perubahan akan disimpan ke profil dan data pemasar.</p>
        <AppInput v-model="editForm.fullName" data-input="name" label="Nama lengkap" required />
        <AppInput v-model="editForm.phone" label="Nomor telepon" type="tel" />
        <AppInput v-model="editForm.whatsappPhone" label="Nomor WhatsApp" type="tel" />
        <AppInput v-model="editForm.address" label="Alamat" />
        <label class="form-label date-field">
          Tanggal bergabung
          <DateField clearable v-model="editForm.joinDate" :disabled="editSaving" />
        </label>
        <AppNotice v-if="editError" tone="error">
          {{ editError }}
        </AppNotice>
      </form>
    </AppModal>
  </ion-page>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import AppSelect from '@/components/ui/AppSelect.vue';
import DateField from '@/components/ui/DateField.vue'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import AppNotice from '@/components/ui/AppNotice.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import SkeletonStatGrid from '@/components/ui/skeletons/SkeletonStatGrid.vue'
import SkeletonCardList from '@/components/ui/skeletons/SkeletonCardList.vue'
import { computed, onMounted, reactive, ref } from 'vue'
import { IonContent, IonIcon, IonPage } from '@ionic/vue'
import { addOutline, arrowBackOutline, chevronForwardOutline, searchOutline } from 'ionicons/icons'

import AppButton from '@/components/ui/AppButton.vue'
import AppInput from '@/components/ui/AppInput.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AppHeader from '@/components/common/AppHeader.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import PageBackButton from '@/components/ui/PageBackButton.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import { authService, type UserRole } from '@/services/auth/authService'
import {
  teamManagementService,
  type CreateTeamMemberInput,
  type MarketingDetail,
  type MarketingPeriod,
  type MarketingSummary,
  type TeamMember,
  type TeamRole,
} from '@/services/teamManagementService'

const members = ref<TeamMember[]>([])
const summaries = ref<MarketingSummary[]>([])
const marketingDetail = ref<MarketingDetail | null>(null)
const selectedMarketing = ref<TeamMember | null>(null)
const currentRole = ref<UserRole | null>(null)
const activeTab = ref<'owner' | 'marketing'>('owner')
const overviewPeriod = ref<MarketingPeriod>('all')
const detailPeriod = ref<MarketingPeriod>('all')
const query = ref('')
const statusFilter = ref<'all' | 'active' | 'inactive'>('all')
const loading = ref(true)
const overviewLoading = ref(false)
const detailLoading = ref(false)
const saving = ref(false)
const createOpen = ref(false)
const editOpen = ref(false)
const editSaving = ref(false)
const editError = ref('')
const editingMarketing = ref<TeamMember | null>(null)
const pageError = ref('')
const detailError = ref('')
const formError = ref('')
const toast = useToast()
const { confirm } = useConfirm()
const processingId = ref<string | null>(null)

const form = reactive({
  role: 'marketing' as TeamRole,
  fullName: '',
  email: '',
  phone: '',
  whatsappPhone: '',
  address: '',
  employeeCode: '',
  joinDate: '',
  password: '',
  confirmPassword: '',
})

const editForm = reactive({
  fullName: '',
  phone: '',
  whatsappPhone: '',
  address: '',
  joinDate: '',
})

const canCreate = computed(() => currentRole.value === 'owner' || currentRole.value === 'admin')
const availableCreateRoles = computed<TeamRole[]>(() => currentRole.value === 'owner' ? ['admin', 'marketing_head', 'owner'] : currentRole.value === 'admin' ? ['owner', 'marketing'] : [])
const ownerMembers = computed(() => members.value.filter((member) => member.role === 'owner'))
const adminMembers = computed(() => members.value.filter((member) => member.role === 'admin'))
const headMembers = computed(() => members.value.filter((member) => member.role === 'marketing_head'))
const marketingMembers = computed(() => members.value.filter((member) => member.role === 'marketing'))
/* Pemilik hanya mengurus akun Pemilik, Admin, dan Kepala Pemasaran; tim pemasar diurus pihak operasional. */
const scopedMembers = computed(() => currentRole.value === 'owner' ? members.value.filter((member) => member.role !== 'marketing') : members.value)
const activeCount = computed(() => scopedMembers.value.filter((member) => member.is_active).length)
const inactiveCount = computed(() => scopedMembers.value.length - activeCount.value)

function matches(member: TeamMember) {
  const keyword = query.value.trim().toLowerCase()
  const haystack = [member.full_name, member.email, member.phone, member.whatsapp_phone].filter(Boolean).join(' ').toLowerCase()
  return haystack.includes(keyword) && (statusFilter.value === 'all' || (statusFilter.value === 'active' ? member.is_active : !member.is_active))
}
const visibleOwners = computed(() => ownerMembers.value.filter(matches))
const visibleAdmins = computed(() => adminMembers.value.filter(matches))
const visibleHeads = computed(() => headMembers.value.filter(matches))
const visibleMarketing = computed(() => marketingMembers.value.filter(matches))

function roleLabel(role: TeamRole) { return ({ owner: 'Pemilik', admin: 'Admin', marketing_head: 'Kepala Pemasaran', marketing: 'Pemasar' })[role] }
function initials(member: { full_name?: string | null; email?: string | null }) {
  return (member.full_name || member.email || '?').trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join('').toUpperCase()
}
function number(value: number) { return new Intl.NumberFormat('id-ID').format(value || 0) }
function currency(value: number) { return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value || 0) }
function currencyCompact(value: number) {
  const amount = value || 0
  if (amount >= 1_000_000_000) return `Rp${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} M`
  if (amount >= 1_000_000) return `Rp${(amount / 1_000_000).toFixed(1).replace('.', ',')} jt`
  return currency(amount)
}
function formatDate(value: string | null | undefined) {
  if (!value) return 'Belum diisi'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Belum diisi'
  return new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}
function transactionStatus(status: string) {
  return ({ Booking: 'Dipesan', Sold: 'Terjual', Cancelled: 'Dibatalkan' } as Record<string, string>)[status] || status
}
function commissionStatus(status: string) {
  return ({ Pending: 'Menunggu', Eligible: 'Memenuhi syarat', Processing: 'Diproses', Paid: 'Dibayarkan', Cancelled: 'Dibatalkan' } as Record<string, string>)[status] || status
}
function summaryFor(id: string): MarketingSummary {
  return summaries.value.find((item) => item.marketing_id === id) || {
    marketing_id: id, total_clients: 0, sold_clients: 0, sold_lots: 0, sales_value: 0,
    booking_transactions: 0, pending_commission: 0, paid_commission: 0,
  }
}
function conversionRate(summary: MarketingSummary) {
  return summary.total_clients ? Math.round((summary.sold_clients / summary.total_clients) * 100) : 0
}
function canManage(member: TeamMember) {
  if (member.role === 'owner') return false
  if (currentRole.value === 'owner') return member.role === 'admin' || member.role === 'marketing_head' || member.role === 'marketing'
  return currentRole.value === 'admin' && member.role === 'marketing'
}

async function loadOverview({ silent = false }: LoadOptions = {}) {
  if (!marketingMembers.value.length) { summaries.value = []; return }
  if (!silent) overviewLoading.value = true
  try {
    summaries.value = await teamManagementService.getMarketingOverview(overviewPeriod.value)
  } catch (cause) {
    if (!silent) pageError.value = cause instanceof Error ? cause.message : 'Ringkasan pemasar gagal dimuat.'
  } finally {
    overviewLoading.value = false
  }
}

async function load({ silent = false }: LoadOptions = {}) {
  if (!silent) loading.value = true
  if (!silent) pageError.value = ''
  try {
    const user = await authService.getCurrentUser()
    if (!user) throw new Error('Anda belum masuk. Silakan masuk lagi.')
    currentRole.value = await authService.getUserRole(user.id)
    if (currentRole.value !== 'owner' && currentRole.value !== 'admin') throw new Error('Anda tidak memiliki akses ke halaman ini.')
    members.value = await teamManagementService.list()
    pageError.value = ''
    if (currentRole.value !== 'owner') await loadOverview({ silent })
  } catch (cause) {
    if (!silent) pageError.value = cause instanceof Error ? cause.message : 'Data anggota gagal dimuat.'
  } finally {
    loading.value = false
  }
}

async function openMarketingDetail(member: TeamMember) {
  selectedMarketing.value = member
  marketingDetail.value = null
  detailError.value = ''
  detailPeriod.value = overviewPeriod.value
  await loadMarketingDetail()
}
function closeMarketingDetail() {
  selectedMarketing.value = null
  marketingDetail.value = null
  detailError.value = ''
}
async function loadMarketingDetail() {
  if (!selectedMarketing.value) return
  detailLoading.value = true
  detailError.value = ''
  try {
    marketingDetail.value = await teamManagementService.getMarketingDetail(selectedMarketing.value.id, detailPeriod.value)
    selectedMarketing.value = marketingDetail.value.member
  } catch (cause) {
    detailError.value = cause instanceof Error ? cause.message : 'Detail pemasar gagal dimuat.'
  } finally {
    detailLoading.value = false
  }
}

function openEditMarketing(member: TeamMember) {
  if (!canManage(member) || member.role !== 'marketing') return

  editingMarketing.value = member
  editError.value = ''
  Object.assign(editForm, {
    fullName: member.full_name || '',
    phone: member.phone || '',
    whatsappPhone: member.whatsapp_phone || '',
    address: member.address || '',
    joinDate: member.join_date || '',
  })
  editOpen.value = true
}

async function saveMarketing() {
  const member = editingMarketing.value
  if (!member || editSaving.value) return

  if (!editForm.fullName.trim()) {
    editError.value = 'Nama lengkap wajib diisi.'
    return
  }

  const phone = editForm.phone.trim()
  const whatsappPhone = editForm.whatsappPhone.trim()
  const isValidIndonesianMobile = (value: string) => {
    if (!value) return true
    const normalized = value.replace(/[\s().-]/g, '')
    return /^(?:\+?62|0)8\d{7,11}$/.test(normalized)
  }

  if (!isValidIndonesianMobile(phone)) {
    editError.value = 'Nomor telepon harus menggunakan format Indonesia, contoh 081234567890 atau 6281234567890.'
    return
  }

  if (!isValidIndonesianMobile(whatsappPhone)) {
    editError.value = 'Nomor WhatsApp harus menggunakan format Indonesia, contoh 081234567890 atau 6281234567890.'
    return
  }

  editSaving.value = true
  editError.value = ''

  try {
    await teamManagementService.update(member.id, {
      full_name: editForm.fullName.trim(),
      phone: phone || null,
      whatsapp_phone: whatsappPhone || null,
      address: editForm.address.trim() || null,
      join_date: editForm.joinDate || null,
    })

    editOpen.value = false
    toast.success(`Data pemasar ${editForm.fullName.trim()} berhasil diperbarui.`)
    await load()

    if (selectedMarketing.value?.id === member.id) {
      const updatedMember = members.value.find((item) => item.id === member.id)
      if (updatedMember) selectedMarketing.value = updatedMember
      await loadMarketingDetail()
    }
  } catch (cause) {
    editError.value = cause instanceof Error ? cause.message : 'Data pemasar gagal diperbarui.'
  } finally {
    editSaving.value = false
  }
}

function resetForm() {
  Object.assign(form, {
    role: availableCreateRoles.value.includes('marketing') ? 'marketing' : availableCreateRoles.value[0] || 'marketing',
    fullName: '', email: '', phone: '', whatsappPhone: '', address: '', employeeCode: '', joinDate: '', password: '', confirmPassword: '',
  })
}
function openCreate() {
  formError.value = ''
  resetForm()
  createOpen.value = true
}
function validateForm() {
  if (!form.fullName.trim()) return 'Nama lengkap wajib diisi.'
  if (!form.email.trim()) return 'Email wajib diisi.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Email belum benar. Contoh: nama@email.com'
  if (form.password.length < 8 || form.password.length > 128) return 'Kata sandi harus berisi 8 sampai 128 karakter.'
  if (form.password !== form.confirmPassword) return 'Kata sandi dan konfirmasi kata sandi tidak sama.'
  if (!availableCreateRoles.value.includes(form.role)) return 'Anda tidak boleh membuat akun dengan peran itu.'
  return ''
}
async function createMember() {
  if (saving.value) return
  formError.value = validateForm()
  if (formError.value) return
  if (form.role === 'owner' && !(await confirm({ title: 'Buat akun pemilik?', message: 'Akun ini punya hak akses tertinggi. Pastikan identitas dan email benar.', confirmText: 'Buat akun' }))) return
  if (form.role === 'marketing_head' && !(await confirm({ title: 'Buat akun Kepala Pemasaran?', message: 'Pastikan identitas dan email benar.', confirmText: 'Buat akun' }))) return
  if (form.role === 'admin' && !(await confirm({ title: 'Buat akun Admin?', message: 'Pastikan identitas dan email benar.', confirmText: 'Buat akun' }))) return
  if (saving.value) return
  saving.value = true
  try {
    const payload: CreateTeamMemberInput = {
      role: form.role,
      fullName: form.fullName.trim(),
      email: form.email.trim(),
      password: form.password,
      ...(form.role === 'marketing' ? {
        phone: form.phone.trim() || undefined,
        whatsappPhone: form.whatsappPhone.trim() || undefined,
        address: form.address.trim() || undefined,
        employeeCode: form.employeeCode.trim() || undefined,
        joinDate: form.joinDate || undefined,
      } : {}),
    }
    await teamManagementService.create(payload)
    createOpen.value = false
    toast.success(`Akun ${roleLabel(form.role)} berhasil dibuat.`)
    await load()
  } catch (cause) {
    formError.value = cause instanceof Error ? cause.message : 'Akun gagal dibuat.'
  } finally {
    saving.value = false
  }
}
async function toggleActive(member: TeamMember) {
  if (processingId.value || !canManage(member)) return
  const deactivating = member.is_active
  const ok = await confirm({
    title: deactivating ? 'Nonaktifkan akun?' : 'Aktifkan akun?',
    message: member.full_name || member.email || '',
    confirmText: deactivating ? 'Nonaktifkan' : 'Aktifkan',
    tone: deactivating ? 'error' : 'info',
  })
  if (!ok || processingId.value) return
  processingId.value = member.id
  pageError.value = ''
  try {
    await teamManagementService.setActive(member.id, !member.is_active)
    toast.success(`Akun ${member.full_name || 'anggota'} berhasil ${member.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`)
    await load()
  } catch (cause) {
    pageError.value = cause instanceof Error ? cause.message : 'Status akun gagal diperbarui.'
  } finally {
    processingId.value = null
  }
}

onMounted(load)

useRealtimeRefresh(
  ['profiles', 'marketing_profiles', 'customers', 'customer_followups', 'lot_transactions'],
  () => load({ silent: true }),
  { pauseWhen: () => createOpen.value || editOpen.value || saving.value || editSaving.value || processingId.value },
)

</script>

<style scoped>
.team-page { color: var(--text-primary); font-family: var(--font-primary); }
.team-shell { min-height: 100%; padding: 20px 16px calc(112px + var(--safe-bottom)); background: var(--app-background); }
.page-heading { display: flex; flex-direction: column; align-items: stretch; gap: 14px; margin-bottom: 18px; }
.page-heading h1, .detail-heading h1 { margin: 0; color: var(--text-primary); font-size: 1.4375rem; font-weight: 700; letter-spacing: -0.035em; }
.page-heading p:last-child { margin: 5px 0 0; color: var(--text-secondary); font-size: 0.75rem; line-height: 1.5; }
.eyebrow { margin: 0 0 4px; color: var(--poliland-green); font-size:0.6875rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.page-heading :deep(ion-button), .page-heading :deep(button) { width: 100%; min-height: 44px; }
.team-stats { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 8px; margin-bottom: 18px; }
.team-stats article { min-width: 0; padding: 12px; border: 1px solid var(--border-default); border-radius: var(--radius-card); background: var(--surface-primary); }
.team-stats span, .team-stats strong { display: block; }
.team-stats span { color: var(--text-secondary); font-size:0.6875rem; }
.team-stats strong { margin-top: 7px; font-size: 1.4375rem; font-weight: 700; }
.team-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; padding: 4px; margin-bottom: 16px; border: 1px solid var(--border-default); border-radius: 14px; background: var(--surface-muted); }
.team-tabs button { display: flex; justify-content: center; align-items: center; gap: 7px; min-height: 44px; border: 0; border-radius: 10px; background: transparent; color: var(--text-secondary); font: inherit; font-size: 0.75rem; font-weight: 600; }
.team-tabs button.selected { background: var(--surface-primary); color: var(--poliland-green); box-shadow: 0 1px 3px rgb(0 0 0 / 7%); }
.team-tabs button span, .count-pill { padding: 2px 7px; border-radius: 20px; background: var(--surface-muted); color: var(--text-secondary); font-size:0.6875rem; }
.filters { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 20px; }
.filters label, .form-label { display: grid; gap: 6px; color: var(--text-secondary); font-size:0.6875rem; font-weight: 600; }
.search-field { grid-column: 1 / -1; }
.search-field > div { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); color: var(--text-secondary); }
.search-field input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--text-primary); font: inherit; font-size: 0.75rem; }
.filters :deep(select), .form-label :deep(select), .section-heading :deep(select) { width: 100%; min-height: 44px; padding: 0 10px; border: 1px solid var(--border-default); border-radius: var(--radius-control); background: var(--surface-primary); color: var(--text-primary); font: inherit; font-size: 0.6875rem; }
.member-section, .section-block { margin-top: 20px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px; }
.section-heading h2 { margin: 0; color: var(--text-primary); font-size: 1rem; font-weight: 700; }
.section-description { margin: 4px 0 0; color: var(--text-secondary); font-size: 0.6875rem; line-height: 1.45; }
.admin-subheading { margin-top: 25px; }
.member-list, .client-list, .commission-list { display: grid; gap: 10px; }
.member-card, .marketing-card, .client-card, .commission-row { min-width: 0; padding: 13px; border: 1px solid var(--border-default); border-radius: var(--radius-card); background: var(--surface-primary); }
.member-card { display: grid; grid-template-columns: 42px minmax(0,1fr); gap: 10px; align-items: start; }
.avatar, .client-avatar { display: grid; width: 42px; height: 42px; flex: 0 0 auto; place-items: center; overflow: hidden; border-radius: 50%; background: #E8EEE5; color: var(--poliland-green); font-size: 0.8125rem; font-weight: 700; }
.avatar img { width: 100%; height: 100%; object-fit: cover; }
.member-main { min-width: 0; display: grid; gap: 3px; }
.member-main strong { overflow: hidden; color: var(--text-primary); font-size: 0.75rem; text-overflow: ellipsis; white-space: nowrap; }
.member-main span, .member-main small { overflow: hidden; color: var(--text-secondary); font-size:0.6875rem; text-overflow: ellipsis; white-space: nowrap; }
.member-meta { grid-column: 1 / -1; display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.role-pill, .status-pill { display: inline-flex; align-items: center; min-height: 24px; padding: 3px 8px; border-radius: 20px; background: var(--surface-muted); color: var(--text-secondary); font-size:0.6875rem; font-weight: 600; }
.role-pill--owner { color: var(--poliland-green); background: #E8EEE5; }
.status-pill.is-active { color: var(--poliland-green); background: #E8EEE5; }
.status-pill.is-inactive { color: var(--status-danger); background: color-mix(in srgb, var(--status-danger) 11%, white); }
.text-action { min-height: 44px; padding: 0 9px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--text-primary); font: inherit; font-size:0.6875rem; }
.text-action:disabled { opacity: .5; }
.marketing-card { display: grid; gap: 12px; }
.marketing-card__identity { display: flex; align-items: center; gap: 10px; min-width: 0; }
.marketing-card__identity .member-main { flex: 1; }
.marketing-metrics { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 7px; }
.marketing-metrics > div { min-width: 0; padding: 9px; border-radius: 11px; background: var(--surface-muted); }
.marketing-metrics strong, .marketing-metrics span { display: block; }
/* Angka uang tidak boleh dipotong; bila sempit, turun baris di spasi. */
.marketing-metrics strong { overflow-wrap: anywhere; color: var(--text-primary); font-size: 0.875rem; font-variant-numeric: tabular-nums; }
.marketing-metrics span { margin-top: 3px; color: var(--text-secondary); font-size:0.6875rem; }
.marketing-card__footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; color: var(--text-secondary); font-size:0.6875rem; }
.marketing-card__actions { display: flex; align-items: center; gap: 8px; }
.detail-action, .back-button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; min-height: 44px; padding: 0 10px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--poliland-green); font: inherit; font-size:0.6875rem; font-weight: 700; }
.state-card { padding: 14px; border: 1px solid var(--border-default); border-radius: var(--radius-card); background: var(--surface-primary); color: var(--text-secondary); font-size: 0.6875rem; line-height: 1.5; }
.state-card--error { color: var(--status-danger); }
.state-card button { min-height: 44px; padding: 0 10px; border: 1px solid var(--border-default); border-radius: 9px; background: var(--surface-primary); }
.detail-topbar { margin-bottom: 15px; }
.back-button { min-height: 44px; padding-left: 0; border: 0; background: transparent; text-decoration: none; }
.page-back-button { margin: 0 0 12px; justify-content: flex-start; }
.detail-heading { display: flex; align-items: center; gap: 13px; padding: 16px; border: 1px solid var(--border-default); border-radius: var(--radius-card); background: var(--surface-primary); }
.avatar--large { width: 58px; height: 58px; font-size: 1.0625rem; }
.detail-heading__copy { min-width: 0; }
.detail-heading h1 { font-size: 1.1875rem; }
.detail-heading__copy > p:not(.eyebrow) { overflow: hidden; margin: 3px 0 7px; color: var(--text-secondary); font-size:0.6875rem; text-overflow: ellipsis; }
.profile-information { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; margin-top: 10px; }
.profile-information div { min-width: 0; padding: 11px; border: 1px solid var(--border-default); border-radius: 12px; background: var(--surface-primary); }
.profile-information span, .profile-information strong { display: block; }
.profile-information span { color: var(--text-secondary); font-size:0.6875rem; }
.profile-information strong { overflow-wrap: anywhere; margin-top: 4px; color: var(--text-primary); font-size:0.6875rem; font-weight: 600; }
.section-heading--filter :deep(select) { width: 112px; }
.metric-grid { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); gap: 8px; }
.metric-card { min-width: 0; padding: 12px; border: 1px solid var(--border-default); border-radius: 13px; background: var(--surface-primary); }
.metric-card span, .metric-card small { display: block; color: var(--text-secondary); font-size:0.6875rem; }
.metric-card strong { display: block; overflow: hidden; margin: 6px 0 3px; color: var(--text-primary); font-size: 1.3125rem; text-overflow: ellipsis; white-space: nowrap; }
.metric-card--wide { grid-column: 1 / -1; }
.metric-card--wide strong { font-size: 1.25rem; }
.conversion-card { margin-top: 9px; padding: 13px; border: 1px solid var(--border-default); border-radius: 13px; background: var(--surface-primary); }
.conversion-card__heading { display: flex; justify-content: space-between; font-size: 0.6875rem; font-weight: 600; }
.progress-track { height: 8px; overflow: hidden; margin: 9px 0 7px; border-radius: 10px; background: var(--surface-muted); }
.progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--poliland-green); }
.conversion-card small, .helper-text { color: var(--text-secondary); font-size:0.6875rem; line-height: 1.5; }
.transaction-summary, .commission-breakdown { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 9px; }
.transaction-summary div, .commission-breakdown div { padding: 11px; border-radius: 12px; background: var(--surface-muted); }
.transaction-summary span, .commission-breakdown span, .transaction-summary strong, .commission-breakdown strong { display: block; }
.transaction-summary span, .commission-breakdown span { color: var(--text-secondary); font-size:0.6875rem; }
.transaction-summary strong, .commission-breakdown strong { margin-top: 4px; font-size: 0.8125rem; }
.commission-section { margin-top: 18px; }
.commission-total { padding: 14px; border-radius: 13px; background: #E8EEE5; }
.commission-total span, .commission-total strong { display: block; color: var(--poliland-green); }
.commission-total span { font-size:0.6875rem; }
.commission-total strong { margin-top: 5px; font-size: 1.375rem; }
.helper-text { margin: 8px 0 0; }
.client-card { display: grid; gap: 10px; }
.client-card__top { display: flex; align-items: center; gap: 10px; }
.client-card__identity { min-width: 0; display: grid; gap: 3px; }
.client-card__identity strong { font-size: 0.6875rem; }
.client-card__identity span, .client-card__identity small { overflow: hidden; color: var(--text-secondary); font-size:0.6875rem; text-overflow: ellipsis; white-space: nowrap; }
.client-transactions { display: grid; gap: 7px; padding-top: 9px; border-top: 1px solid var(--border-default); }
.transaction-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.transaction-row > div { display: grid; gap: 3px; }
.transaction-row strong { font-size:0.6875rem; }
.transaction-row small, .no-transaction { color: var(--text-secondary); font-size:0.6875rem; }
.no-transaction { margin: 0; }
.transaction-status, .commission-status { padding: 4px 7px; border-radius: 20px; background: var(--surface-muted); color: var(--text-secondary); font-size:0.6875rem; white-space: nowrap; }
.transaction-status.sold, .commission-status.paid { background: #E8EEE5; color: var(--poliland-green); }
.transaction-status.cancelled, .commission-status.cancelled { background: color-mix(in srgb, var(--status-danger) 11%, white); color: var(--status-danger); }
.commission-row { display: flex; justify-content: space-between; gap: 10px; }
.commission-row > div:first-child { min-width: 0; display: grid; gap: 4px; }
.commission-row strong { font-size:0.6875rem; }
.commission-row small { color: var(--text-secondary); font-size:0.6875rem; }
.commission-row__amount { display: grid; justify-items: end; align-content: start; gap: 6px; white-space: nowrap; }
.create-form { display: grid; gap: 12px; }
.edit-description { margin: 0; color: var(--text-secondary); font-size: 0.6875rem; line-height: 1.5; }
.form-label :deep(select) { margin-top: 1px; }
.date-field input {
  width: 100%;
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--border-default);
  border-radius: var(--radius-control);
  background: var(--surface-primary);
  color: var(--text-primary);
  font: inherit;
  font-size: 0.75rem;
  color-scheme: light;
}
.date-field input:disabled { opacity: .6; }
.security-note { padding: 11px; border: 1px solid var(--border-default); border-radius: 12px; background: var(--surface-muted); }
.security-note strong { display: block; margin-bottom: 4px; font-size: 0.6875rem; }
.security-note p { margin: 0; color: var(--text-secondary); font-size:0.6875rem; line-height: 1.5; }

button:focus-visible, input:focus-visible, :deep(select:focus-visible) { outline: 3px solid var(--poliland-green); outline-offset: 2px; }
@media (min-width: 700px) {
  .team-shell { max-width: 900px; margin: 0 auto; padding: 28px 26px 120px; }
  .page-heading { flex-direction: row; align-items: center; justify-content: space-between; }
  .page-heading :deep(ion-button), .page-heading :deep(button) { width: auto; min-width: 170px; }
  .filters { grid-template-columns: 2fr 1fr 1fr; }
  .search-field { grid-column: auto; }
  .member-card { grid-template-columns: 42px minmax(0,1fr) auto; align-items: center; }
  .member-meta { grid-column: auto; justify-content: flex-end; }
  .metric-grid { grid-template-columns: repeat(4,minmax(0,1fr)); }
  .metric-card--wide { grid-column: auto; }
}
</style>
