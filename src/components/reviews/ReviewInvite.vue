<template>
  <!-- Pembungkus selalu ada agar useRealtimeRefresh bisa mengenali halaman yang sedang tampil. -->
  <div class="invite-host">
    <Teleport to="body">
      <AppModal
        ref="modalRef"
        :model-value="open"
        :title="rating ? 'Tulis ulasan' : ''"
        aria-label="Ajakan menulis ulasan"
        :show-footer="false"
        :show-divider="rating > 0"
        :guard-unsaved="rating > 0"
        @update:model-value="onToggle"
      >
        <ReviewForm
          v-if="rating"
          :initial-rating="rating"
          @submitted="onSubmitted"
          @close="modalRef?.close()"
        />
        <div v-else-if="milestone" class="invite">
          <h2 class="invite__title">{{ TITLES[milestone] }}</h2>
          <StarRating v-model="rating" class="invite__stars" :size="36" label="Pilih bintang" />
          <p class="invite__text">Ketuk bintang untuk menulis ulasan.</p>
          <AppButton variant="neutral" fill="clear" @click="modalRef?.close()">Nanti saja</AppButton>
        </div>
      </AppModal>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AppButton from '@/components/ui/AppButton.vue'
import AppModal from '@/components/ui/AppModal.vue'
import ReviewForm from '@/components/reviews/ReviewForm.vue'
import StarRating from '@/components/reviews/StarRating.vue'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import { useToast } from '@/composables/useToast'
import { reviewService } from '@/services/reviewService'
import { getReachedReviewMilestones } from '@/services/reviewMilestoneService'
import {
  dismissPrompt,
  pickMilestone,
  readPromptState,
  recordView,
  type ReviewMilestone,
} from '@/utils/reviewPrompt'
import { loadPromptState, savePromptState } from '@/services/reviewPromptStateService'

/** Jeda agar halaman terlihat dulu sebelum lembar ajakan naik. */
const OPEN_DELAY_MS = 1200

const TITLES: Record<ReviewMilestone, string> = {
  handover: 'Sertifikat sudah Anda terima. Bagaimana pengalamannya?',
  booking_paid: 'Bagaimana proses pemesanan Anda?',
  survey_done: 'Bagaimana survei lokasinya?',
  paid_off: 'Bagaimana pengalaman membeli di PoliLand?',
}

const route = useRoute()
const hostPath = route.path
const toast = useToast()

const open = ref(false)
const milestone = ref<ReviewMilestone | null>(null)
const rating = ref(0)
const modalRef = ref<InstanceType<typeof AppModal> | null>(null)
let userId = ''
let reached: ReviewMilestone[] = []
let token = 0
let openTimer: number | undefined

/** Ajakan hanya pelengkap: gagal memeriksa berarti tidak tampil. */
async function check() {
  const current = ++token
  try {
    const writer = await reviewService.getWriterState()
    if (!writer.isClient || !writer.userId) return hide()
    userId = writer.userId

    let state = await loadPromptState(userId)
    if (!state || state.done) return hide()

    if (await reviewService.getMyLatestReview(userId)) {
      await savePromptState(userId, { ...state, done: true })
      return hide()
    }

    const found = await getReachedReviewMilestones(userId)
    if (current !== token || route.path !== hostPath) return
    reached = found

    // Dibaca ulang: halaman lain bisa saja sudah mencatat "Lewati".
    state = readPromptState(userId)
    if (!state) return hide()
    const next = pickMilestone(state, reached)
    if (!next) return hide()

    const viewed = recordView(state, new Date().toLocaleDateString('en-CA'))
    if (viewed.expired) {
      await savePromptState(userId, dismissPrompt(state, reached))
      return hide()
    }
    if (viewed.state !== state && !(await savePromptState(userId, viewed.state))) return hide()
    if (current !== token || route.path !== hostPath) return
    milestone.value = next
    scheduleOpen()
  } catch (error) {
    console.warn('[Ajakan ulasan] Tidak dapat diperiksa:', error)
  }
}

function scheduleOpen() {
  if (open.value) return
  window.clearTimeout(openTimer)
  openTimer = window.setTimeout(() => {
    // Jangan menumpuk di atas dialog lain; pemeriksaan berikutnya mencoba lagi.
    const busy = Array.from(document.querySelectorAll('[aria-modal="true"]')).some((el) => el.getClientRects().length)
    if (route.path !== hostPath || busy) return
    rating.value = 0
    open.value = true
  }, OPEN_DELAY_MS)
}

function hide() {
  window.clearTimeout(openTimer)
  open.value = false
}

/** Ditutup dengan cara apa pun tanpa mengirim berarti dilewati. */
function onToggle(value: boolean) {
  if (!value && open.value) dismiss()
}

function dismiss() {
  // Pemeriksaan yang masih berjalan tidak boleh memunculkan kartu lagi.
  token++
  const state = readPromptState(userId)
  if (state) void savePromptState(userId, dismissPrompt(state, reached))
  hide()
}

function onSubmitted() {
  token++
  const state = readPromptState(userId)
  if (state) void savePromptState(userId, { ...state, done: true })
  hide()
  toast.success('Terima kasih. Ulasan Anda tampil setelah disetujui Admin.')
}

onMounted(check)

watch(
  () => route.path,
  (path) => {
    if (path === hostPath) void check()
    else hide()
  },
)

onBeforeUnmount(() => window.clearTimeout(openTimer))

useRealtimeRefresh(['payments', 'lot_transactions', 'survey_requests', 'customer_reviews'], check, {
  pauseWhen: () => open.value,
})
</script>

<style scoped>
.invite-host { display: none; }

.invite { display: grid; justify-items: center; gap: var(--space-3); text-align: center; }

.invite__title {
  margin: 0;
  color: var(--text-primary);
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 700;
  line-height: 1.25;
  text-wrap: balance;
}
.invite__stars :deep(.star-btn) { min-width: 48px; min-height: 48px; }
.invite__text { margin: 0; color: var(--text-secondary); font-size: var(--text-sm); line-height: 1.5; }
</style>
