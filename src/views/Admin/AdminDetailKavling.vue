<template>
  <ion-page class="pl-admin">
    <AppHeader variant="admin" title="PoliLand Kairagi" :show-back="false" />

    <ion-content :fullscreen="true">
      <div class="detail-page">
        <nav class="detail-back-nav" aria-label="Navigasi halaman">
          <PageBackButton fallback="/admin/kavling" />
        </nav>

        <div v-if="loading" class="state-card" role="status">
          <img
            :src="loadingMascot"
            alt=""
            class="loading-mascot"
          />
          <strong>Memuat detail kaveling...</strong>
        </div>

        <StatusIllustration
          v-else-if="loadError"
          :variant="resolveErrorVariant(errorMessage)"
          size="md"
          title="Detail kaveling gagal dimuat"
          :description="errorMessage"
          action-label="Coba Lagi"
          :on-action="() => loadDetail()"
        />

        <StatusIllustration
          v-else-if="!lot"
          variant="empty-lot"
          title="Kaveling tidak ditemukan"
          description="Mungkin sudah dihapus."
          action-label="Pilih kaveling lain"
          fill
          :on-action="() => router.replace('/admin/kavling')"
        />

        <template v-else>
          <section class="hero-card">
            <div class="hero-image-wrap">
              <img
                v-if="lot.panorama_url"
                :src="lot.panorama_url"
                :alt="`Foto kaveling ${lot.lot_number}`"
                class="hero-image"
              />
              <div v-else class="image-placeholder">
                <img
                  :src="missingPanoramaMascot"
                  alt="Maskot kebingungan karena foto kaveling belum tersedia"
                  class="image-placeholder-mascot"
                />
                <span>Panorama 360° belum tersedia</span>
              </div>
              <AppButton class="image-expand" variant="neutral" size="small" aria-label="Buka panorama 360 derajat" @click="openPanorama">
                <ion-icon :icon="expandOutline" aria-hidden="true" />
              </AppButton>
            </div>

            <div class="spec-strip">
              <div>
                <span>Luas tanah</span>
                <strong>{{ formatArea(lot.area) }}</strong>
              </div>
              <div>
                <span>Dimensi</span>
                <strong>{{ lot.dimension || 'Belum diatur' }}</strong>
              </div>
              <div>
                <span>Status</span>
                <strong :class="['status-pill', statusClass]">{{ statusLabel }}</strong>
              </div>
            </div>

            <div class="hero-actions">
              <AppButton variant="primary" expand="block" :disabled="statusLocked" @click="statusModalOpen = true">
                <ion-icon :icon="syncOutline" slot="start" />
                {{ statusLocked ? 'Status mengikuti transaksi' : 'Ubah Status' }}
              </AppButton>
              <AppButton variant="neutral" fill="outline" expand="block" @click="editModalOpen = true">
                <ion-icon :icon="createOutline" slot="start" />
                Ubah Informasi
              </AppButton>
            </div>

            <LotShareActions :content="shareData" class="hero-share" />
          </section>

          <nav class="detail-tabs" aria-label="Detail kaveling">
            <button
              v-for="item in tabs"
              :key="item.key"
              type="button"
              :class="{ active: activeTab === item.key }"
              :aria-current="activeTab === item.key ? 'page' : undefined"
              @click="activeTab = item.key"
            >
              {{ item.label }}
            </button>
          </nav>

          <section v-if="activeTab === 'info'" class="tab-content">
            <article class="panel">
              <h2>Informasi Kaveling</h2>
              <dl class="info-list">
                <div><dt>Nomor Kaveling</dt><dd>{{ lot.lot_number }}</dd></div>
                <div><dt>Blok</dt><dd>{{ blockLabel }}</dd></div>
                <div><dt>Luas Tanah</dt><dd>{{ formatArea(lot.area) }}</dd></div>
                <div><dt>Dimensi</dt><dd>{{ lot.dimension || '-' }}</dd></div>
                <div><dt>Jenis Pembayaran</dt><dd>{{ paymentTypeLabel }}</dd></div>
                <div v-if="bookingCustomer"><dt>Nama Pemesan</dt><dd><RouterLink class="info-customer-link" :to="{ name: 'AdminPembeliDetail', params: { id: bookingCustomer.id } }">{{ bookingCustomer.name }}</RouterLink></dd></div>
                <div v-if="buyerCustomer"><dt>Nama Pembeli</dt><dd><RouterLink class="info-customer-link" :to="{ name: 'AdminPembeliDetail', params: { id: buyerCustomer.id } }">{{ buyerCustomer.name }}</RouterLink></dd></div>
                <div><dt>Tanggal Dipesan</dt><dd>{{ formatDate(lot.booking_date) }}</dd></div>
                <div><dt>Tanggal Terjual</dt><dd>{{ formatDate(lot.sold_date) }}</dd></div>
                <div><dt>Keterangan</dt><dd>{{ lot.description || '-' }}</dd></div>
              </dl>
            </article>

            <LotFacilities :key="lot.id" :lot-id="Number(lot.id)" />
          </section>

          <section v-else-if="activeTab === 'price'" class="tab-content">
            <article class="panel">
              <h2>Harga Kaveling</h2>
              <div class="price-edit-row">
                <div><span>Harga normal</span><strong>{{ rupiah(lot.cash_price) }}</strong></div>
                <AppButton class="icon-action" variant="neutral" fill="outline" size="small" aria-label="Ubah harga normal" @click="openPriceEditor('cash')"><ion-icon :icon="createOutline" aria-hidden="true" /></AppButton>
              </div>
              <div class="price-edit-row">
                <div><span>Harga promo</span><strong>{{ rupiah(lot.promo_price) }}</strong></div>
                <AppButton class="icon-action" variant="neutral" fill="outline" size="small" aria-label="Ubah harga promo" @click="openPriceEditor('promo')"><ion-icon :icon="createOutline" aria-hidden="true" /></AppButton>
                <AppButton class="icon-action" variant="danger" fill="outline" size="small" aria-label="Hapus harga promo" :disabled="!lot.promo_price" @click="clearPromoPrice"><ion-icon :icon="trashOutline" aria-hidden="true" /></AppButton>
              </div>
              <AppButton class="add-action" variant="primary" fill="outline" expand="block" @click="openPriceEditor('promo')">
                <ion-icon :icon="addOutline" slot="start" aria-hidden="true" /> Atur Harga Promo
              </AppButton>
            </article>

            <div class="section-heading">
              <h2>Skema Cicilan</h2>
              <AppButton class="manage-action" variant="neutral" fill="clear" size="small" @click="router.push({ name: 'AdminKeuangan', query: { tab: 'plans' } })"><ion-icon :icon="settingsOutline" slot="start" aria-hidden="true" /> Kelola Skema</AppButton>
            </div>

            <article class="panel table-panel">
              <div v-if="installmentsLoading" class="inline-state"><ion-spinner name="crescent" /> Memuat skema...</div>
              <div v-else-if="!installments.length" class="empty-inline">Belum ada skema cicilan untuk kaveling ini.</div>
              <div v-else class="installment-list">
                <div v-for="item in installments" :key="item.id" class="installment-row">
                  <div class="installment-main">
                    <strong>{{ formatPaymentPlanName(item.plan_name, item.months) }}</strong>
                    <span>{{ item.months }} Bulan · Margin {{ item.margin_percent }}%</span>
                  </div>
                  <strong class="monthly-value">{{ rupiah(item.monthly_payment) }}<small>/bulan</small></strong>
                </div>
              </div>
            </article>
          </section>

          <section v-else-if="activeTab === 'panorama'" class="tab-content">
            <article class="panel panorama-panel">
              <div v-if="lot.panorama_url" class="panorama-preview">
                <img :src="lot.panorama_url" :alt="`Panorama kaveling ${lot.lot_number}`" />
                <AppButton class="preview-expand" variant="neutral" size="small" aria-label="Lihat panorama" @click="openPanorama"><ion-icon :icon="expandOutline" aria-hidden="true" /></AppButton>
              </div>
                <div v-else class="panorama-empty">
                  <img
                    :src="missingPanoramaMascot"
                    alt="Maskot kebingungan karena panorama belum tersedia"
                    class="panorama-empty-mascot"
                  />
                  <strong>Panorama 360° belum tersedia</strong>
                </div>
              <div class="panorama-actions">
                 <AppButton v-if="lot.panorama_url" variant="neutral" fill="outline" @click="openPanorama">Lihat</AppButton>
                 <AppButton variant="primary" @click="panoramaModalOpen = true"><ion-icon :icon="createOutline" slot="start" />{{ lot.panorama_url ? 'Ubah' : 'Tambahkan' }}</AppButton>
                 <AppButton v-if="lot.panorama_url" variant="danger" fill="outline" @click="removePanorama"><ion-icon :icon="trashOutline" slot="start" />Hapus</AppButton>
              </div>
            </article>
          </section>

          <section v-else class="tab-content">
            <article class="panel">
              <div class="section-heading audit-heading">
                <div>
                  <h2>Riwayat Perubahan</h2>
                  <p class="audit-subtitle">Catatan perubahan informasi kaveling oleh Admin.</p>
                </div>
              </div>

              <div v-if="historyLoading" class="inline-state" role="status">
                <ion-spinner name="crescent" /> Memuat riwayat perubahan...
              </div>

              <div v-else-if="historyError" class="empty-inline" role="alert">
                <ion-icon :icon="alertCircleOutline" />
                <span>{{ historyError }}</span>
                <AppButton variant="neutral" fill="outline" size="small" @click="loadActivityLogs()">
                  Coba Lagi
                </AppButton>
              </div>

              <StatusIllustration
                v-else-if="!activityLogs.length"
                variant="empty-history"
                size="sm"
                title="Belum ada riwayat perubahan"
                description="Perubahan informasi kaveling akan tercatat di sini secara otomatis."
              />

              <div v-else class="timeline audit-timeline">
                <div
                  v-for="log in activityLogs"
                  :key="log.id"
                  class="timeline-item audit-item"
                >
                  <span :class="['timeline-dot', `audit-${log.action.toLowerCase()}`]"></span>
                  <div class="audit-content">
                    <div class="audit-title-row">
                      <strong>{{ auditTitle(log) }}</strong>
                      <span class="audit-action">{{ auditActionLabel(log.action, log) }}</span>
                    </div>
                    <span class="audit-actor">{{ log.actor_name || 'Admin tidak diketahui' }}</span>

                    <div v-if="log.action === 'UPDATE'" class="audit-change">
                      <span class="audit-field">{{ auditFieldLabel(log.field_name) }}</span>
                      <div class="audit-values">
                        <span class="audit-old">{{ formatAuditValue(log.field_name, log.old_value) }}</span>
                        <ion-icon :icon="arrowBackOutline" aria-hidden="true" />
                        <strong class="audit-new">{{ formatAuditValue(log.field_name, log.new_value) }}</strong>
                      </div>
                    </div>

                    <div v-else-if="log.action === 'INSERT'" class="audit-detail">
                      Kaveling baru ditambahkan.
                    </div>

                    <div v-else-if="log.action === 'DELETE'" class="audit-detail">
                      Data kaveling dihapus. Salinan sebelum dihapus tersimpan di riwayat perubahan.
                    </div>

                    <span class="audit-date">{{ formatAuditDateTime(log.created_at) }}</span>
                  </div>
                </div>
              </div>
            </article>
          </section>
        </template>
      </div>

      <!-- Hanya setelah isi tampil; di bawah layar pendek footer terlihat sebagai pita terpotong. -->
      <div v-if="!loading && !loadError && lot" class="detail-footer" aria-hidden="true">
        <SceneBackdrop class="detail-footer__scene" height="100%" :sway="false" />
      </div>
    </ion-content>

    <MobileTabBar variant="admin" />

    <!-- Modal Bottom Sheet: seluruh modal menggunakan AppModal bersama -->
    <AppModal
      guard-unsaved
      v-model="statusModalOpen"
      title="Ubah Status Kaveling"
      variant="bottom-sheet"
      :loading="saving"
      confirm-text="Simpan Status"
      @confirm="saveStatus"
    >
      <label class="field-label" for="lot-status">Status</label>
      <AppSelect id="lot-status" v-model="statusDraft" class="form-control">
        <option value="Available">Tersedia</option>
        <option value="Booking">Dipesan</option>
        <option value="Sold">Terjual</option>
      </AppSelect>
      <p class="helper-note">Dipakai untuk kaveling milik owner atau investor yang tidak melalui pembayaran.</p>
    </AppModal>

    <AppModal
      guard-unsaved
      v-model="editModalOpen"
      title="Ubah Informasi Kaveling"
      variant="bottom-sheet"
      :loading="saving"
      confirm-text="Simpan"
      @confirm="saveInfo"
    >
      <label class="field-label" for="edit-lot-number">Nomor Kaveling</label>
      <input
        id="edit-lot-number"
        v-model="editDraft.lot_number"
        required
        class="form-control"
        type="text"
        inputmode="text"
        @focus="showAndroidKeyboard"
      />
      <label class="field-label" for="edit-lot-block">Blok</label>
      <AppSelect id="edit-lot-block" v-model="editDraft.block_id" class="form-control" :disabled="blocksLoading">
        <option value="">{{ blocksLoading ? 'Memuat blok...' : 'Tanpa blok' }}</option>
        <option v-for="block in blockOptions" :key="block.id" :value="String(block.id)">
          {{ formatBlockOption(block) }}
        </option>
      </AppSelect>
      <label class="field-label" for="edit-lot-dimension">Dimensi</label>
      <input
        id="edit-lot-dimension"
        v-model="editDraft.dimension"
        class="form-control"
        type="text"
        inputmode="text"
        placeholder="10 x 12 m"
        @focus="showAndroidKeyboard"
      />
      <label class="field-label" for="edit-lot-area">Luas Tanah (m²)</label>
      <input id="edit-lot-area" v-model="editDraft.area" class="form-control" type="number" min="0" />
      <label class="field-label" for="edit-lot-description">Keterangan</label>
      <textarea id="edit-lot-description" v-model="editDraft.description" class="form-control" rows="3"></textarea>
    </AppModal>

    <AppModal
      guard-unsaved
      v-model="priceModalOpen"
      :title="priceDraft.type === 'cash' ? 'Ubah Harga Normal' : 'Atur Harga Promo'"
      variant="bottom-sheet"
      :loading="saving"
      confirm-text="Simpan Harga"
      @confirm="savePrice"
    >
      <label class="field-label" for="lot-price-value">Nominal (Rupiah)</label>
      <input
        id="lot-price-value"
        v-model="priceDraft.value"
        class="form-control"
        type="text"
        inputmode="numeric"
        autocomplete="off"
        placeholder="Contoh: 425000000"
        @input="sanitizePriceInput"
      />
      <p class="helper-note">Nominal diformat otomatis dengan pemisah ribuan, misalnya 425.000.000.</p>
    </AppModal>

    <AppModal
      guard-unsaved
      v-model="panoramaModalOpen"
      title="Panorama 360°"
      variant="bottom-sheet"
      :loading="saving"
      confirm-text="Simpan"
      @confirm="savePanorama"
    >
      <label class="field-label" for="panorama-file">Foto panorama 360°</label>
      <FileInput :selected="!!panoramaSelectedFile"
        id="panorama-file"
        ref="panoramaFileInput"
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        @change="handlePanoramaFile"
      />
      <p class="helper-note">
        Pilih gambar panorama equirectangular dengan rasio 2:1.
        Foto diunggah dan tautannya tersimpan otomatis.
      </p>
      <div v-if="panoramaSelectedFile" class="selected-file">
        <ion-icon :icon="imageOutline" aria-hidden="true" />
        <span>{{ panoramaSelectedFile.name }}</span>
        <small>{{ formatFileSize(panoramaSelectedFile.size) }}</small>
      </div>
      <p v-if="lot?.panorama_url" class="helper-note">
        Panorama saat ini sudah tersimpan. Memilih file baru akan menggantinya.
      </p>
    </AppModal>

  </ion-page>
</template>

<script setup lang="ts">
import { friendlyError } from '@/utils/friendlyError'
import { STALE_MESSAGE } from '@/utils/ensureAffected'
import AppSelect from '@/components/ui/AppSelect.vue';
import FileInput from '@/components/ui/FileInput.vue'
import { MASCOT_ART, resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { useConfirm } from '@/composables/useConfirm'
import { useToast } from '@/composables/useToast'
import { Capacitor } from '@capacitor/core'
import { Keyboard } from '@capacitor/keyboard'
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  IonPage, IonContent, IonIcon, IonSpinner, onIonViewWillEnter,
} from '@ionic/vue'
import {
  alertCircleOutline, arrowBackOutline, expandOutline, imageOutline, syncOutline, createOutline,
  trashOutline, addOutline, settingsOutline,
} from 'ionicons/icons'
import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AppButton from '@/components/ui/AppButton.vue'
import PageBackButton from '@/components/ui/PageBackButton.vue'
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
import LotShareActions from '@/components/siteplan/LotShareActions.vue'
import { lotShareContent } from '@/utils/shareLot'
import AppModal from '@/components/ui/AppModal.vue'
import LotFacilities from '@/components/Admin/LotFacilities.vue'
import { supabase } from '@/services/config/supabase'
import { lotService, BOOKING_FEE_FIXED, type LotRecord } from '@/services/lotService'
import { formatPaymentPlanName } from '@/utils/paymentPlan'

const loadingMascot = MASCOT_ART.history
const missingPanoramaMascot = MASCOT_ART.mediaUnavailable

const { confirm } = useConfirm()

type TabKey = 'info' | 'price' | 'panorama' | 'history'
interface InstallmentRow {
  id: number
  plan_id: number
  monthly_payment: number | null
  is_custom: boolean
  plan_name: string
  months: number
  margin_percent: number
}
interface TransactionRow {
  id: number
  customer_id: number
  status: string
  payment_type: string
  final_price: number
  booking_fee: number
  booking_date: string | null
  customer_name: string | null
}
interface PaymentRow {
  id: number
  transaction_id: number
  customer_id: number | null
  lot_id: number | null
  payment_date: string | null
  amount: number | null
  payment_method: string | null
  payment_category: string
  note: string | null
  status: 'Pending' | 'Confirmed' | 'Rejected' | string
  created_at: string
}

interface ActivityLogRow {
  id: number
  lot_id: number | null
  user_id: string | null
  action: 'INSERT' | 'UPDATE' | 'DELETE' | string
  field_name: string | null
  old_value: unknown
  new_value: unknown
  description: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  actor_name?: string | null
}
const route = useRoute()
const router = useRouter()
const lotId = computed(() => Number(route.params.id))
const lot = ref<LotRecord | null>(null)
const loading = ref(true)
const loadError = ref(false)
const errorMessage = ref('')
const saving = ref(false)
const activeTab = ref<TabKey>('info')
const tabs: { key: TabKey; label: string }[] = [
  { key: 'info', label: 'Informasi' },
  { key: 'price', label: 'Harga' },
  { key: 'panorama', label: '360°' },
  { key: 'history', label: 'Riwayat' },
]
const statusModalOpen = ref(false)
const editModalOpen = ref(false)
const priceModalOpen = ref(false)
const panoramaModalOpen = ref(false)
const statusDraft = ref('Available')
const editDraft = reactive({ lot_number: '', block_id: '', dimension: '', area: '', description: '' })
interface BlockOption { id: number; code: string | null; name: string | null }
const blockOptions = ref<BlockOption[]>([])
const blocksLoading = ref(false)
const priceDraft = reactive<{ type: 'cash' | 'promo'; value: string }>({ type: 'cash', value: '' })
const panoramaFileInput = ref<InstanceType<typeof FileInput> | null>(null)
const panoramaSelectedFile = ref<File | null>(null)
const installments = ref<InstallmentRow[]>([])
const transactions = ref<TransactionRow[]>([])
const payments = ref<PaymentRow[]>([])
const activityLogs = ref<ActivityLogRow[]>([])
const historyError = ref('')
const installmentsLoading = ref(false)
const historyLoading = ref(false)
const toast = useToast()
const effectiveStatus = computed(() => {
  return lot.value?.status || 'Available'
})
const statusLabel = computed(() => {
  const value = effectiveStatus.value.toLowerCase()
  if (['booking', 'booked'].includes(value)) return 'Dipesan'
  if (['sold', 'terjual'].includes(value)) return 'Terjual'
  return 'Tersedia'
})
const statusClass = computed(() => {
  const value = effectiveStatus.value.toLowerCase()
  return ['booking', 'booked'].includes(value) ? 'booking' : ['sold', 'terjual'].includes(value) ? 'sold' : 'available'
})
const blockLabel = computed(() => {
  const block = lot.value?.block as Record<string, unknown> | null
  if (!block) return lot.value?.block_id ? `Blok ${lot.value.block_id}` : '-'
  return formatBlockOption({
    id: Number(lot.value?.block_id ?? 0),
    code: typeof block.code === 'string' ? block.code : null,
    name: typeof block.name === 'string' ? block.name : null,
  })
})
const hasPromo = computed(() => Number(lot.value?.promo_price || 0) > 0 && Number(lot.value?.promo_price) < Number(lot.value?.cash_price || 0))
const shareData = computed(() => {
  const price = Number((hasPromo.value ? lot.value?.promo_price : lot.value?.cash_price) || 0)
  return lotShareContent({
    id: lot.value?.id,
    name: `Kaveling ${lot.value?.lot_number ?? ''}`,
    block: blockLabel.value === '-' ? '' : blockLabel.value,
    details: lot.value?.area ? `Luas ${formatArea(lot.value.area)}` : '',
    price: statusClass.value === 'available' && price > 0 ? rupiah(price) : '',
    status: statusLabel.value,
  })
})
const paymentTypeLabel = computed(() => {
  const status = effectiveStatus.value.toLowerCase()

  // Jenis pembayaran hanya relevan setelah kavling memiliki transaksi aktif.
  // Jangan membaca lots.payment_type karena nilainya bisa merupakan data lama/default.
  if (!['booking', 'booked', 'sold', 'terjual'].includes(status)) return '-'

  const transactionStatus = ['booking', 'booked'].includes(status) ? 'Booking' : 'Sold'
  const activeTransaction = transactions.value.find(
    (transaction) => transaction.status === transactionStatus,
  )

  if (activeTransaction?.payment_type === 'Installment') return 'Cicilan'
  if (activeTransaction?.payment_type === 'Cash') return 'Tunai'
  return '-'
})
const lotCustomer = computed(() => {
  const customer = Array.isArray(lot.value?.customer) ? lot.value.customer[0] : lot.value?.customer
  const id = lot.value?.customer_id
  const name = customer?.full_name
  if (!id || id <= 0 || typeof name !== 'string' || !name.trim()) return null
  return { id, name: name.trim() }
})
function transactionCustomer(status: 'Booking' | 'Sold') {
  const transaction = transactions.value.find((item) =>
    item.status === status
    && typeof item.customer_id === 'number'
    && item.customer_id > 0
    && typeof item.customer_name === 'string'
    && item.customer_name.trim(),
  )
  if (!transaction || !transaction.customer_id || !transaction.customer_name) return null
  return { id: transaction.customer_id, name: transaction.customer_name.trim() }
}
const bookingCustomer = computed(() => {
  const status = effectiveStatus.value.toLowerCase()
  return transactionCustomer('Booking')
    ?? (['booking', 'booked'].includes(status) ? lotCustomer.value : null)
})
const buyerCustomer = computed(() => {
  const status = effectiveStatus.value.toLowerCase()
  return transactionCustomer('Sold')
    ?? (['sold', 'terjual'].includes(status) ? lotCustomer.value : null)
})

function notify(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
  toast.show(color === 'danger' ? 'error' : color, message)
}
function showAndroidKeyboard() {
  if (Capacitor.getPlatform() !== 'android') return

  void Keyboard.show().catch((error: unknown) => {
    console.error('[AdminKavlingDetail] Gagal membuka keyboard:', error)
  })
}
function rupiah(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? `Rp ${n.toLocaleString('id-ID')}` : 'Belum diatur'
}
function formatArea(value: number | string | null | undefined) {
  const n = Number(value)
  return Number.isFinite(n) && n > 0 ? `${n.toLocaleString('id-ID')} m²` : 'Belum diatur'
}
function formatDate(value: string | null | undefined) {
  if (!value) return '-'
  const date = new Date(`${value.slice(0, 10)}T00:00:00`)
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}
function errorText(error: unknown) {
  if ((error as { code?: string })?.code === '23505') return 'Nomor kaveling sudah dipakai.'
  return friendlyError(error, 'Perubahan belum tersimpan. Coba lagi.')
}
let statusVersion: string | null | undefined
function fillStatusDraft() {
  statusDraft.value = effectiveStatus.value || 'Available'
  statusVersion = lot.value?.updated_at
}
/** updated_at saat formulir diisi; simpan ditolak bila datanya sudah berubah. */
let editVersion: string | null | undefined
let priceVersion: string | null | undefined
function fillEditDraft() {
  if (!lot.value) return
  editVersion = lot.value.updated_at
  editDraft.lot_number = lot.value.lot_number || ''
  editDraft.block_id = lot.value.block_id == null ? '' : String(lot.value.block_id)
  editDraft.dimension = lot.value.dimension || ''
  editDraft.area = lot.value.area == null ? '' : String(lot.value.area)
  editDraft.description = lot.value.description || ''
}
function clearPanoramaDraft() {
  panoramaSelectedFile.value = null
  panoramaFileInput.value?.reset()
}
// Setiap modal dibuka dari data tersimpan, jadi isian yang sudah dibuang tidak muncul lagi.
watch(statusModalOpen, (open) => { if (open) fillStatusDraft() })
watch(editModalOpen, (open) => { if (open) fillEditDraft() })
watch(panoramaModalOpen, (open) => { if (open) clearPanoramaDraft() })
async function loadDetail({ silent = false }: LoadOptions = {}) {
  if (!Number.isInteger(lotId.value) || lotId.value <= 0) {
    lot.value = null; loadError.value = false; loading.value = false; return
  }
  if (!silent) { loading.value = true; loadError.value = false; errorMessage.value = '' }
  try {
    lot.value = await lotService.getLotById(lotId.value)
    fillStatusDraft()
    fillEditDraft()
    if (!silent) clearPanoramaDraft()
    await Promise.all([loadInstallments({ silent }), loadHistory({ silent }), loadBlocks()])
  } catch (error) {
    console.error('[AdminKavlingDetail] Gagal memuat:', error)
    // PGRST116: tidak ada baris, artinya kaveling sudah dihapus.
    if ((error as { code?: string }).code === 'PGRST116') { lot.value = null; loadError.value = false; return }
    if (!silent) { errorMessage.value = errorText(error); loadError.value = true }
  } finally { loading.value = false }
}
async function loadBlocks() {
  if (blockOptions.value.length) return
  blocksLoading.value = true
  try {
    const { data, error } = await supabase
      .from('blocks')
      .select('id, code, name')
      .order('code', { ascending: true })
    if (error) throw error
    blockOptions.value = (data ?? []) as BlockOption[]
  } catch (error) {
    console.error('[AdminKavlingDetail] Gagal memuat daftar blok:', error)
  } finally {
    blocksLoading.value = false
  }
}
function formatBlockOption(block: BlockOption) {
  // Nama di database tidak seragam ("Block A", "Blok D"), jadi label disusun dari kode.
  const code = block.code?.trim()
  if (code) return `Blok ${code}`
  return block.name?.trim().replace(/^block\b/i, 'Blok') || `Blok ${block.id}`
}
async function loadInstallments({ silent = false }: LoadOptions = {}) {
  if (!lot.value) return
  if (!silent) installmentsLoading.value = true
  try {
    installments.value = await lotService.getLotInstallments(lot.value.id)
  } catch (error) { console.error('Gagal memuat skema cicilan:', error) }
  finally { installmentsLoading.value = false }
}
function getBookingPaid(transactionId: number): number {
  return payments.value
    .filter((payment) =>
      Number(payment.transaction_id) === Number(transactionId) &&
      payment.payment_category === 'Booking' &&
      payment.status === 'Confirmed'
    )
    .reduce((total, payment) => total + Number(payment.amount ?? 0), 0)
}

async function loadHistory({ silent = false }: LoadOptions = {}) {
  if (!lot.value) return

  // Riwayat transaksi tetap dimuat untuk kebutuhan informasi transaksi,
  // tetapi tidak ditampilkan pada tab Riwayat Perubahan.
  try {
    const tx = await lotService.getLotTransactions(lot.value.id)
    transactions.value = tx

    const paymentGroups = await Promise.all(
      tx.map((transaction) => lotService.getLotPayments(transaction.id))
    )

    payments.value = paymentGroups
      .flat()
      .map((payment) => {
        const amount = payment.amount == null ? null : Number(payment.amount)
        return {
          ...payment,
          amount: amount != null && Number.isFinite(amount) ? amount : null,
        }
      })
      .sort((a, b) => {
        const dateA = a.payment_date ? new Date(a.payment_date).getTime() : 0
        const dateB = b.payment_date ? new Date(b.payment_date).getTime() : 0
        return dateB - dateA
      })
  } catch (error) {
    console.error('[AdminKavlingDetail] Gagal memuat data transaksi:', error)
    if (!silent) {
      transactions.value = []
      payments.value = []
    }
  }

  await loadActivityLogs({ silent })
}

async function loadActivityLogs({ silent = false }: LoadOptions = {}) {
  if (!lot.value) return

  if (!silent) {
    historyLoading.value = true
    historyError.value = ''
  }

  try {
    const { data, error } = await supabase
      .from('lot_activity_logs')
      .select('id, lot_id, user_id, action, field_name, old_value, new_value, description, metadata, created_at')
      .eq('lot_id', lot.value.id)
      .order('created_at', { ascending: false })

    if (error) throw error

    // Perubahan warna mengikuti status, jadi tidak ditampilkan di riwayat.
    const rows = ((data ?? []) as ActivityLogRow[]).filter((row) => row.field_name !== 'color')
    const userIds = [...new Set(rows.map((row) => row.user_id).filter((id): id is string => Boolean(id)))]

    let profileMap = new Map<string, string>()

    if (userIds.length) {
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name')
        .in('id', userIds)

      if (profileError) {
        // Riwayat tetap dapat dibaca meskipun nama profil tidak dapat dimuat.
        console.warn('[AdminKavlingDetail] Nama Admin tidak dapat dimuat:', profileError)
      } else {
        profileMap = new Map<string, string>(
          (profiles ?? []).map((profile) => [profile.id, profile.full_name || 'Admin'] as [string, string])
        )
      }
    }

    activityLogs.value = rows.map((row) => ({
      ...row,
      actor_name: row.user_id ? profileMap.get(row.user_id) ?? null : null,
    }))
  } catch (error) {
    console.error('[AdminKavlingDetail] Gagal memuat riwayat perubahan:', error)
    if (!silent) {
      activityLogs.value = []
      historyError.value = errorText(error)
    }
  } finally {
    historyLoading.value = false
  }
}

function auditActionLabel(action: string, log?: ActivityLogRow) {
  if (log?.field_name === 'installment_scheme') {
    const operation = String(log.metadata?.source_operation || '').toUpperCase()
    if (operation === 'INSERT') return 'Ditambahkan'
    if (operation === 'DELETE') return 'Dihapus'
    return 'Diubah'
  }

  const labels: Record<string, string> = {
    INSERT: 'Dibuat',
    UPDATE: 'Diubah',
    DELETE: 'Dihapus',
  }
  return labels[action] || action
}

function auditTitle(log: ActivityLogRow) {
  if (log.field_name === 'installment_scheme') {
    const operation = String(log.metadata?.source_operation || '').toUpperCase()
    if (operation === 'INSERT') return 'Skema cicilan ditambahkan'
    if (operation === 'DELETE') return 'Skema cicilan dihapus'
    return 'Skema cicilan diubah'
  }

  if (log.action === 'INSERT') return 'Kaveling ditambahkan'
  if (log.action === 'DELETE') {
    const lotNumber = log.metadata?.lot_number
    return `Kaveling ${typeof lotNumber === 'string' ? lotNumber : ''} dihapus`.trim()
  }
  return 'Informasi kaveling diperbarui'
}

function auditFieldLabel(field: string | null) {
  const labels: Record<string, string> = {
    lot_number: 'Nomor kaveling',
    polygon_id: 'Bentuk di denah',
    block_id: 'Blok',
    dimension: 'Dimensi',
    area: 'Luas tanah',
    cash_price: 'Harga normal',
    promo_price: 'Harga promo',
    status: 'Status',
    payment_type: 'Jenis pembayaran',
    customer_id: 'Pembeli',
    booking_date: 'Tanggal pemesanan',
    sold_date: 'Tanggal terjual',
    description: 'Keterangan',
    panorama_url: 'Panorama 360°',
    panorama_boundary: 'Batas panorama',
    installment_scheme: 'Skema cicilan',
  }
  return field ? labels[field] || field : 'Informasi'
}

function formatAuditValue(field: string | null, value: unknown) {
  if (value === null || value === undefined || value === '') {
    if (field === 'promo_price') return 'Tidak ada harga promo'
    if (field === 'panorama_url') return 'Panorama tidak tersedia'
    return 'Kosong'
  }

  let normalized = value
  if (typeof value === 'string') {
    try {
      normalized = JSON.parse(value)
    } catch {
      normalized = value
    }
  }

  if (field === 'cash_price' || field === 'promo_price') {
    const amount = Number(normalized)
    return Number.isFinite(amount) ? rupiah(amount) : String(normalized)
  }

  if (field === 'installment_scheme') {
    if (typeof normalized === 'object' && normalized !== null) {
      const scheme = normalized as Record<string, unknown>
      const name = typeof scheme.plan_name === 'string' ? scheme.plan_name : `Skema #${scheme.plan_id ?? '-'}`
      const months = Number(scheme.months ?? 0)
      const monthly = scheme.monthly_payment == null ? null : Number(scheme.monthly_payment)
      const margin = scheme.margin_percent == null ? null : Number(scheme.margin_percent)
      const parts = [name]
      if (months > 0) parts.push(`${months} bulan`)
      if (monthly !== null && Number.isFinite(monthly)) parts.push(`${rupiah(monthly)} / bulan`)
      if (margin !== null && Number.isFinite(margin)) parts.push(`Margin ${margin}%`)
      if (scheme.is_custom === true) parts.push('Nominal manual')
      return parts.join(' · ')
    }
    return String(normalized)
  }

  if (field === 'area') return formatArea(normalized as number | string)
  if (field === 'status') {
    const labels: Record<string, string> = {
      Available: 'Tersedia',
      Booking: 'Dipesan',
      Sold: 'Terjual',
    }
    return labels[String(normalized)] || String(normalized)
  }

  if (field === 'panorama_url') {
    return normalized ? 'Panorama tersedia' : 'Panorama tidak tersedia'
  }

  if (field === 'panorama_boundary') {
    return 'Batas panorama diperbarui'
  }

  if (field === 'customer_id') return `Pembeli nomor ${String(normalized)}`
  if (field === 'block_id') return `Blok ${String(normalized)}`
  if (typeof normalized === 'object') return 'Data diperbarui'

  return String(normalized)
}

function formatAuditDateTime(value: string) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

async function runSave(task: () => Promise<void>, success: string) {
  saving.value = true
  try { await task(); notify(success); await loadDetail() }
  catch (error) { console.error(error); notify(errorText(error), 'danger') }
  finally { saving.value = false }
}
/** Nol baris: ambil versi terbaru (isian di formulir tetap), lalu beri tahu pengguna. */
async function ensureFresh(rows: unknown[] | null) {
  if (rows?.length) return
  lot.value = await lotService.getLotById(lot.value!.id)
  throw new Error(STALE_MESSAGE)
}
const STATUS_LOCKED_MESSAGE =
  'Kaveling ini punya transaksi aktif. Status mengikuti pembayaran dan tidak bisa diubah manual.'
const statusLocked = computed(() =>
  transactions.value.some((t) => t.status === 'Booking' || t.status === 'Sold'),
)
async function saveStatus() {
  if (!lot.value) return
  if (statusDraft.value === lot.value.status) { statusModalOpen.value = false; return }
  await runSave(async () => {
    const { count, error: txError } = await supabase
      .from('lot_transactions')
      .select('id', { count: 'exact', head: true })
      .eq('lot_id', lot.value!.id)
      .in('status', ['Booking', 'Sold'])
    if (txError) throw txError
    if (count) throw new Error(STATUS_LOCKED_MESSAGE)
    // Kaveling milik owner/investor tidak lewat pembayaran, jadi admin boleh mengubah status langsung.
    let query = supabase.from('lots').update({
      status: statusDraft.value,
      updated_at: new Date().toISOString(),
    }).eq('id', lot.value!.id)
    if (statusVersion) query = query.eq('updated_at', statusVersion)
    const { data, error } = await query.select('id')
    if (error) throw error
    await ensureFresh(data)
    statusModalOpen.value = false
  }, 'Status kaveling berhasil diperbarui.')
}
async function saveInfo() {
  if (!lot.value) return
  if (!editDraft.lot_number.trim()) { notify('Nomor kaveling wajib diisi.', 'warning'); return }
  await runSave(async () => {
    let query = supabase.from('lots').update({
      lot_number: editDraft.lot_number.trim(),
      block_id: editDraft.block_id === '' ? null : Number(editDraft.block_id),
      dimension: editDraft.dimension.trim() || null,
      area: editDraft.area === '' ? null : Number(editDraft.area),
      description: editDraft.description.trim() || null,
      updated_at: new Date().toISOString(),
    }).eq('id', lot.value!.id)
    if (editVersion) query = query.eq('updated_at', editVersion)
    const { data, error } = await query.select('id')
    if (error) throw error
    await ensureFresh(data)
    editModalOpen.value = false
  }, 'Informasi kaveling berhasil diperbarui.')
}
function openPriceEditor(type: 'cash' | 'promo') {
  priceDraft.type = type
  priceVersion = lot.value?.updated_at
  const currentValue = type === 'cash' ? lot.value?.cash_price : lot.value?.promo_price
  priceDraft.value = currentValue == null ? '' : Number(currentValue).toLocaleString('id-ID')
  priceModalOpen.value = true
}

function sanitizePriceInput(event: Event) {
  const input = event.target as HTMLInputElement
  const digits = input.value.replace(/\D/g, '')
  const formatted = digits ? Number(digits).toLocaleString('id-ID') : ''
  priceDraft.value = formatted
  input.value = formatted
}

async function savePrice() {
  if (!lot.value) return

  // Tampilan memakai titik pemisah ribuan; database menerima integer Rupiah.
  const rawValue = priceDraft.value.replace(/\D/g, '')
  if (priceDraft.type === 'cash' && !rawValue) {
    notify('Harga normal wajib diisi.', 'warning')
    return
  }

  const amount = rawValue === '' ? null : Number(rawValue)
  if (amount !== null && (!Number.isSafeInteger(amount) || amount <= 0)) {
    notify('Nominal harga harus berupa bilangan Rupiah bulat lebih dari 0.', 'warning')
    return
  }

  if (priceDraft.type === 'promo' && amount !== null) {
    const cashPrice = Number(lot.value.cash_price ?? 0)
    if (cashPrice > 0 && amount >= cashPrice) {
      notify('Harga promo harus lebih rendah daripada harga normal.', 'warning')
      return
    }
  }

  await runSave(async () => {
    const column = priceDraft.type === 'cash' ? 'cash_price' : 'promo_price'
    let query = supabase
      .from('lots')
      .update({ [column]: amount, updated_at: new Date().toISOString() })
      .eq('id', lot.value!.id)
    if (priceVersion) query = query.eq('updated_at', priceVersion)
    const { data, error } = await query.select('id')

    if (error) throw error
    await ensureFresh(data)
    priceModalOpen.value = false
  }, 'Harga kaveling berhasil diperbarui.')
}

async function clearPromoPrice() {
  if (!lot.value || !(await confirm({ title: 'Hapus harga promo?', message: 'Kaveling kembali memakai harga normal.', confirmText: 'Hapus', tone: 'error' }))) return
  await runSave(async () => {
    const { data, error } = await supabase
      .from('lots')
      .update({ promo_price: null, updated_at: new Date().toISOString() })
      .eq('id', lot.value!.id)
      .select('id, promo_price')
      .single()

    if (error) throw error
    if (!data) throw new Error('Harga promo tidak berhasil dihapus.')
  }, 'Harga promo berhasil dihapus.')
}
function handlePanoramaFile(event: Event) {
  const input = event.target as HTMLInputElement
  panoramaSelectedFile.value = input.files?.[0] ?? null
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

async function validatePanoramaFile(file: File) {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
  if (!allowedTypes.includes(file.type)) throw new Error('Format panorama harus JPG, PNG, atau WebP.')
  if (file.size > 30 * 1024 * 1024) throw new Error('Ukuran berkas panorama maksimal 30 MB.')

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve()
      image.onerror = () => reject(new Error('Gambar tidak dapat dibaca.'))
    })
    const ratio = image.naturalWidth / image.naturalHeight
    if (Math.abs(ratio - 2) > 0.02) {
      throw new Error(`Rasio panorama harus 2:1. Foto ini berasio ${image.naturalWidth}:${image.naturalHeight}.`)
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

async function savePanorama() {
  if (!lot.value) return
  const file = panoramaSelectedFile.value
  if (!file) {
    notify('Pilih foto panorama terlebih dahulu.', 'warning')
    return
  }

  await runSave(async () => {
    await validatePanoramaFile(file)

    const extensionByType: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }
    const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-+/g, '-')
    const storagePath = `lots/${lot.value!.id}/panorama-${Date.now()}-${safeName || `panorama.${extensionByType[file.type]}`}`

    const { error: uploadError } = await supabase.storage
      .from('lot-media')
      .upload(storagePath, file, {
        cacheControl: '31536000',
        contentType: file.type,
        upsert: false,
      })
    if (uploadError) throw uploadError

    const { data: publicUrlData } = supabase.storage.from('lot-media').getPublicUrl(storagePath)
    const publicUrl = publicUrlData.publicUrl
    if (!publicUrl) {
      await supabase.storage.from('lot-media').remove([storagePath])
      throw new Error('Tautan foto gagal dibuat. Coba unggah lagi.')
    }

    const { data, error: updateError } = await supabase
      .from('lots')
      .update({ panorama_url: publicUrl, updated_at: new Date().toISOString() })
      .eq('id', lot.value!.id)
      .select('id, panorama_url')
      .single()

    if (updateError || !data) {
      await supabase.storage.from('lot-media').remove([storagePath])
      if (updateError) throw updateError
      throw new Error('Foto panorama gagal disimpan ke data kaveling.')
    }

    panoramaModalOpen.value = false
    panoramaSelectedFile.value = null
    panoramaFileInput.value?.reset()
  }, 'Panorama berhasil diunggah dan disimpan.')
}

async function removePanorama() {
  if (!lot.value || !(await confirm({ title: 'Hapus panorama?', message: 'Foto 360 dilepas dari kaveling ini.', confirmText: 'Hapus', tone: 'error' }))) return
  await runSave(async () => {
    const { data, error } = await supabase
      .from('lots')
      .update({ panorama_url: null, updated_at: new Date().toISOString() })
      .eq('id', lot.value!.id)
      .select('id')
      .single()
    if (error) throw error
    if (!data) throw new Error('Panorama tidak berhasil dilepas dari kaveling.')
  }, 'Panorama berhasil dilepas dari kaveling.')
}
function openPanorama() {
  if (!lot.value?.panorama_url) { notify('Panorama belum tersedia.', 'warning'); return }
  router.push({ name: 'Panorama', params: { lotId: lot.value.id } })
}
onIonViewWillEnter(() => { void loadDetail() })

useRealtimeRefresh(
  ['lots', 'blocks', 'lot_transactions', 'lot_installments', 'lot_activity_logs', 'payments'],
  () => loadDetail({ silent: true }),
  {
    pauseWhen: () =>
      loading.value || saving.value || statusModalOpen.value || editModalOpen.value ||
      priceModalOpen.value || panoramaModalOpen.value,
  },
)

</script>

<style scoped src="../../theme/kavling-detail.css"></style>

<style scoped>
ion-content{--padding-bottom:0px}
.detail-page{padding:12px 20px 8px;background:var(--surface-primary);color:var(--text-primary);font-family:var(--font-ui,var(--font-primary))}
.detail-back-nav{display:flex;align-items:center;margin-bottom:8px}
.image-placeholder-mascot{width:min(180px,60%);max-height:120px;object-fit:contain}
.panorama-empty-mascot{width:min(180px,60%);max-height:140px;object-fit:contain}
.loading-mascot{width:min(180px,60%);height:auto;object-fit:contain}

.price-edit-row{display:flex;align-items:center;gap:8px;border:1px solid var(--border-default);border-radius:var(--radius-card);box-shadow:var(--shadow-sm);padding:12px;margin:10px 0}
.price-edit-row>div{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0}
.price-edit-row span{font-size:0.75rem;color:var(--text-secondary)}
.price-edit-row strong{color:var(--poliland-green);font-family:var(--font-display,'Fraunces Variable',Georgia,serif);font-size:1.1875rem;font-weight:650;font-variant-numeric:tabular-nums}
.icon-action{flex:0 0 44px;width:44px;height:44px;min-height:44px;margin:0;--padding-start:0;--padding-end:0}
.add-action{margin-top:12px}
.manage-action{min-height:44px;margin:0}
.section-heading{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:4px 8px;margin:0 0 12px}
.section-heading h2{margin:0}
.table-panel{padding:2px 14px;border:1px solid var(--border-default);border-radius:var(--radius-card)}
.installment-row{display:flex;align-items:center;gap:8px;padding:12px 0;border-bottom:1px solid var(--border-default)}
.installment-row:last-child{border:0}
.installment-main{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0}
.installment-main strong{font-size:0.8125rem}
.installment-main span,.monthly-value small{font-size:0.75rem;color:var(--text-secondary);font-weight:400}
.monthly-value{color:var(--poliland-green);font-size:0.8125rem;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.monthly-value small{display:block}

.panorama-preview{position:relative;aspect-ratio:16/9;overflow:hidden;border-radius:16px;background:var(--surface-muted)}
.panorama-preview img{width:100%;height:100%;object-fit:cover}
.panorama-empty{min-height:180px;border-radius:16px;text-align:center;padding:20px}
.panorama-empty strong{font-size:0.875rem}
.panorama-actions{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;margin-top:12px}
.panorama-actions>*{flex:0 1 auto;min-width:104px}
.selected-file{display:flex;align-items:center;gap:8px;margin-top:10px;padding:10px 12px;border:1px solid var(--border-default);border-radius:var(--radius-control);color:var(--text-primary);font-size:0.75rem}
.selected-file span{min-width:0;overflow-wrap:anywhere}
.selected-file small{margin-left:auto;white-space:nowrap;color:var(--text-secondary)}

.timeline{padding-left:2px}
.timeline-item{display:flex;gap:12px;position:relative;padding:0 0 22px 2px}
.timeline-item:not(:last-child):before{content:"";position:absolute;left:6px;top:12px;bottom:-2px;width:1px;background:var(--border-default)}
.timeline-dot{position:relative;z-index:1;flex:0 0 10px;height:10px;margin-top:4px;border-radius:50%;background:var(--poliland-green)}
.timeline-item>div{display:flex;flex-direction:column;gap:5px}
.audit-heading{align-items:flex-start;margin:0 0 18px}
.audit-heading h2{margin:0}
.audit-subtitle{margin:8px 0 0;color:var(--text-secondary);font-size:0.8125rem;line-height:1.5}
.audit-content{width:100%;min-width:0}
.audit-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px}
.audit-title-row strong{font-size:0.8125rem}
.audit-action{flex:0 0 auto;padding:3px 7px;border-radius:6px;background:var(--surface-muted);color:var(--text-secondary);font-size:0.6875rem;font-weight:700}
.audit-actor{font-size:0.75rem;color:var(--text-secondary)}
.audit-change{margin-top:5px;padding:9px 10px;border:1px solid var(--border-default);border-radius:10px}
.audit-field{display:block;margin-bottom:5px;font-size:0.6875rem;color:var(--text-secondary)}
.audit-values{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:0.75rem}
.audit-values ion-icon{font-size:0.8125rem;color:var(--text-secondary);transform:rotate(180deg)}
.audit-old{color:var(--text-secondary);text-decoration:line-through}
.audit-new{color:var(--text-primary);overflow-wrap:anywhere}
.audit-detail{margin-top:5px;font-size:0.75rem;color:var(--text-secondary)}
.audit-date{display:block;margin-top:7px;font-size:0.6875rem;color:var(--text-secondary)}
.timeline-dot.audit-insert{background:var(--status-success)}
.timeline-dot.audit-update{background:var(--poliland-gold)}
.timeline-dot.audit-delete{background:var(--status-danger)}

.state-card,.inline-state,.empty-inline{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;text-align:center;padding:32px 16px;color:var(--text-secondary);font-size:0.8125rem}
.history-empty img{width:min(180px,60%);height:auto;object-fit:contain}
.state-card{min-height:60dvh}
.state-card ion-icon{font-size:1.875rem}
.state-card strong{color:var(--text-primary)}

.field-label{display:block;margin:14px 0 7px;font-size:0.75rem;font-weight:600;color:var(--text-primary)}
:deep(.form-control){display:block;width:100%;min-width:0;box-sizing:border-box;min-height:46px;border:1px solid var(--border-default);border-radius:12px;padding:10px 12px;background:var(--surface-primary);color:var(--text-primary);font:inherit;font-size:1rem;outline:none}
:deep(.form-control:focus){border-color:var(--poliland-green);box-shadow:0 0 0 3px color-mix(in srgb,var(--poliland-green) 13%,transparent)}
textarea.form-control{min-height:88px;resize:vertical}
.helper-note{font-size:0.75rem;line-height:1.5;color:var(--text-secondary);margin:10px 0 0}

@media(max-width:340px){.detail-page{padding-inline:16px}.detail-tabs{margin-inline:-16px}.hero-actions{grid-template-columns:minmax(0,1fr)}}
@media(min-width:700px){.detail-page{max-width:var(--tablet-max);margin:0 auto;padding-top:20px}}
</style>
