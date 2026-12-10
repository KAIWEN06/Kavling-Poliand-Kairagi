<template>
  <ion-page class="pl-client">
    <AppHeader variant="client" title="PoliLand Kairagi" :show-back="false" />

    <ion-content :fullscreen="true">
      <AdminPageFill>
      <main class="ulasan">
        <PageHeader title="Ulasan saya" show-back back-fallback="/beranda-client" back-label="Beranda" />

        <div v-if="loading" role="status" aria-label="Memuat ulasan Anda">
          <Skeleton height="220px" border-radius="16px" />
        </div>

        <AppNotice v-else-if="failed" tone="error">
          Ulasan Anda belum dapat dimuat. Periksa koneksi Anda.
          <template #actions>
            <AppButton size="small" variant="neutral" @click="load()">Coba lagi</AppButton>
          </template>
        </AppNotice>

        <section v-else-if="review && !writing" class="mine" aria-label="Ulasan yang sudah Anda kirim">
          <div class="mine__top">
            <StarRating :model-value="review.rating" :size="20" readonly />
            <StatusBadge :tone="STATUS[review.status].tone" :label="STATUS[review.status].label" />
          </div>
          <h2 class="mine__title">{{ review.title }}</h2>
          <p class="mine__content">{{ review.content }}</p>
          <p v-if="review.status === 'rejected' && review.rejection_reason" class="mine__reason">
            Alasan: {{ review.rejection_reason }}
          </p>
          <div class="mine__actions">
            <AppButton v-if="review.status === 'pending'" @click="startWriting(true)">Ubah</AppButton>
            <AppButton v-else @click="startWriting(false)">Tulis ulasan baru</AppButton>
            <!-- Ulasan yang sudah tayang atau disembunyikan tidak dapat dihapus sendiri. -->
            <AppButton
              v-if="review.status === 'pending' || review.status === 'rejected'"
              variant="neutral"
              fill="clear"
              :loading="deleting"
              @click="remove"
            >
              Hapus
            </AppButton>
          </div>
        </section>

        <section v-else aria-label="Formulir ulasan">
          <p class="lead">Cerita Anda membantu calon pembeli lain.</p>
          <ReviewForm
            :key="formKey"
            :review="editing ? (review ?? undefined) : undefined"
            @submitted="onSubmitted"
            @close="closeForm"
          />
        </section>
      </main>
      </AdminPageFill>
    </ion-content>

    <MobileTabBar variant="client" />
  </ion-page>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { IonContent, IonPage, onIonViewWillEnter, useIonRouter } from '@ionic/vue'
import AppHeader from '@/components/common/AppHeader.vue'
import MobileTabBar from '@/components/common/MobileTabBar.vue'
import AdminPageFill from '@/components/common/AdminPageFill.vue'
import ReviewForm from '@/components/reviews/ReviewForm.vue'
import StarRating from '@/components/reviews/StarRating.vue'
import AppButton from '@/components/ui/AppButton.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import Skeleton from '@/components/ui/Skeleton.vue'
import StatusBadge, { type BadgeTone } from '@/components/ui/StatusBadge.vue'
import { useConfirm } from '@/composables/useConfirm'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import { useToast } from '@/composables/useToast'
import { reviewErrorMessage, reviewService } from '@/services/reviewService'
import type { OwnReview, ReviewStatus } from '@/types/review'

const STATUS: Record<ReviewStatus, { tone: BadgeTone; label: string }> = {
  pending: { tone: 'warning', label: 'Menunggu pemeriksaan' },
  approved: { tone: 'success', label: 'Sudah tayang' },
  rejected: { tone: 'danger', label: 'Ditolak' },
  hidden: { tone: 'neutral', label: 'Disembunyikan' },
}

const ionRouter = useIonRouter()
const toast = useToast()
const { confirm } = useConfirm()

const loading = ref(true)
const failed = ref(false)
const review = ref<OwnReview | null>(null)
const writing = ref(false)
const editing = ref(false)
const deleting = ref(false)
const formKey = ref(0)

async function load({ silent = false }: LoadOptions = {}) {
  if (!silent) {
    loading.value = true
    failed.value = false
  }
  try {
    const { userId } = await reviewService.getWriterState()
    review.value = userId ? await reviewService.getMyLatestReview(userId) : null
    failed.value = false
  } catch (error) {
    console.error('[Ulasan saya] Gagal memuat ulasan:', error)
    if (!silent) failed.value = true
  } finally {
    loading.value = false
  }
}

function startWriting(edit: boolean) {
  editing.value = edit
  writing.value = true
  formKey.value += 1
}

function closeForm() {
  if (writing.value) {
    writing.value = false
    editing.value = false
  } else {
    ionRouter.navigate('/beranda-client', 'back', 'pop')
  }
}

async function onSubmitted(mode: 'create' | 'edit') {
  toast.success(
    mode === 'edit'
      ? 'Perubahan tersimpan.'
      : 'Terima kasih. Ulasan Anda tampil setelah disetujui Admin.',
  )
  writing.value = false
  editing.value = false
  formKey.value += 1
  await load()
}

async function remove() {
  const target = review.value
  if (!target) return
  const ok = await confirm({
    title: 'Hapus ulasan?',
    message: 'Ulasan beserta fotonya akan dihapus permanen.',
    confirmText: 'Hapus',
    tone: 'error',
  })
  if (!ok) return
  deleting.value = true
  try {
    await reviewService.deleteOwn(target)
    toast.success('Ulasan Anda telah dihapus.')
    await load()
  } catch (error) {
    toast.error(reviewErrorMessage(error, 'Ulasan gagal dihapus. Silakan coba lagi.'))
  } finally {
    deleting.value = false
  }
}

onIonViewWillEnter(() => load({ silent: !loading.value }))

useRealtimeRefresh(['customer_reviews'], () => load({ silent: true }), {
  pauseWhen: () => writing.value,
})
</script>

<style scoped>
.ulasan {
  display: grid;
  align-content: start;
  gap: var(--space-4, 16px);
  width: min(100%, var(--tablet-max));
  margin-inline: auto;
  padding: 16px 20px 24px;
}

.lead { margin: 0 0 var(--space-3); color: var(--text-secondary); font-size: var(--text-sm); line-height: 1.5; }

.mine {
  display: grid;
  gap: var(--space-2);
  padding: var(--space-4);
  border: 1px solid var(--border-default);
  border-radius: var(--radius-lg);
  overflow-wrap: anywhere;
}
.mine__top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--space-2); }
.mine__title { margin: 0; color: var(--text-primary); font-family: var(--font-display); font-size: var(--text-xl); font-weight: 700; line-height: 1.25; }
.mine__content, .mine__reason { margin: 0; color: var(--text-secondary); font-size: var(--text-sm); line-height: 1.6; white-space: pre-line; }
.mine__actions { display: flex; flex-wrap: wrap; gap: var(--space-2); margin-top: var(--space-2); }
.mine__actions > * { min-height: 44px; margin: 0; }
</style>
