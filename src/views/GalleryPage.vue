<template>
  <ion-page>
    <ion-content class="gallery-content">
      <div class="gallery-page pl-surface">
        <!-- HERO: adegan Welcome, bukit terdepan krem agar mengalir ke galeri -->
        <section class="gallery-hero">
          <SceneBackdrop class="hero-scene" height="54%" breathe sparkle solid-front="#F9F5EC" />

          <div class="hero-copy">
            <h1 aria-label="Temukan lingkungan investasi Anda.">
              <span v-for="(line, i) in heroLines" :key="line" class="hero-line" aria-hidden="true">
                <motion.span
                  class="hero-line-inner"
                  :initial="reduced ? false : { y: '110%' }"
                  :animate="{ y: '0%' }"
                  :transition="{ duration: 0.75, delay: 0.25 + i * 0.12, ease: MOTION_EASE_OUT }"
                >{{ line }}</motion.span>
              </span>
            </h1>
            <motion.p
              class="hero-sub"
              :initial="reduced ? false : { opacity: 0, y: 10 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.6, delay: 0.55, ease: MOTION_EASE_OUT }"
            >Foto kawasan, fasilitas, dan akses.</motion.p>
            <motion.div
              v-if="isAdmin"
              class="hero-admin"
              :initial="reduced ? false : { opacity: 0, y: 10 }"
              :animate="{ opacity: 1, y: 0 }"
              :transition="{ duration: 0.5, delay: 0.7, ease: MOTION_EASE_OUT }"
            >
              <AdminEditButton label="Tambah foto" :icon="addOutline" @click="openAdd" />
            </motion.div>
          </div>
        </section>

        <!-- KATEGORI: semua dibungkus (tanpa geser) agar tiap label di kartu terlihat di filter -->
        <section class="category-section">
          <SectionHeader title="Kategori foto" />

          <div class="category-list" role="group" aria-label="Saring foto menurut kategori">
            <template v-if="isLoading">
              <Skeleton v-for="(width, i) in ['96px', '112px', '128px', '104px']" :key="`category-skeleton-${i}`"
                :width="width" height="44px" border-radius="999px" />
            </template>
            <template v-choice-group aria-label="Kategori foto" role="radiogroup" v-else>
              <button
                v-for="category in categories"
                :key="category.id"
                class="category-chip"
                :class="{ active: selectedCategory === category.id }"
                role="radio" :aria-checked="selectedCategory === category.id"
                type="button"
                @click="selectedCategory = category.id"
              >
                <span>{{ category.label }}</span>
                <span class="chip-count">{{ category.count }}</span>
              </button>
            </template>
          </div>
        </section>

        <section class="photos-section">
          <div v-if="isLoading" class="photo-grid" aria-hidden="true">
            <div v-for="i in 5" :key="`photo-skeleton-${i}`" class="photo-card photo-card-skeleton" :class="{ featured: i === 1 }">
              <div class="photo-image">
                <Skeleton width="100%" height="100%" border-radius="0" />
              </div>
              <div class="photo-body">
                <Skeleton width="45%" height="11px" border-radius="4px" />
                <Skeleton width="85%" height="14px" border-radius="4px" />
                <Skeleton width="35%" height="11px" border-radius="4px" />
              </div>
            </div>
          </div>

          <div v-else class="photo-grid">
            <button
              v-for="(photo, index) in orderedPhotos"
              :key="photo.id"
              type="button"
              class="photo-card"
              :class="{ featured: photo.id === featuredId }"
              :style="{ '--i': Math.min(index, 8) }"
              @click="selectedId = photo.id"
            >
              <span class="photo-image">
                <img :src="photo.image" :alt="photo.title" loading="lazy" decoding="async" />
              </span>
              <span class="photo-body">
                <span class="photo-category">
                  <span v-if="photo.id === featuredId" class="photo-new">Terbaru</span>
                  {{ photo.category }}
                </span>
                <strong class="photo-title">{{ photo.title }}</strong>
                <time v-if="photo.dateLabel" class="photo-date" :datetime="photo.row.created_at">{{ photo.dateLabel }}</time>
              </span>
            </button>
          </div>

          <StatusIllustration
            v-if="!isLoading && errorVariant"
            :variant="errorVariant"
            :on-action="retryLoad"
          />
          <StatusIllustration
            v-else-if="!isLoading && filteredPhotos.length === 0"
            :variant="photos.length ? 'no-result' : 'empty-data'"
            :title="photos.length ? 'Foto tidak ditemukan' : 'Belum ada foto'"
            :description="photos.length ? 'Foto untuk kategori ini belum tersedia.' : (isAdmin ? 'Galeri masih kosong. Tekan “Tambah foto” untuk mengisinya.' : 'Foto akan segera ditambahkan.')"
          />
        </section>

        <!-- CTA: panel hijau seperti halaman Tentang -->
        <ScrollReveal v-if="!isLoading" variant="scale">
          <section class="gallery-cta">
            <SceneBackdrop class="cta-scene" height="58%" />
            <div class="cta-body">
              <h2>Tertarik dengan lokasinya?</h2>
              <p>Kunjungi kawasan bersama tim kami.</p>
              <router-link class="cta-btn" to="/contact">
                Hubungi kami
                <ion-icon :icon="arrowForwardOutline" aria-hidden="true" />
              </router-link>
            </div>
          </section>
        </ScrollReveal>
      </div>

      <PhotoViewer v-model="selectedId" :photos="orderedPhotos" @close="closePhoto">
        <template v-if="isAdmin" #actions>
          <AppButton type="button" variant="neutral" @click="openEdit">Ubah</AppButton>
          <AppButton type="button" variant="danger" @click="askDelete">Hapus</AppButton>
        </template>
      </PhotoViewer>

      <CmsItemFormModal v-model="formOpen" type="gallery" :item="editingItem" :count="photos.length" @saved="onSaved" />

      <AppModal
        v-model="deleteOpen"
        variant="dialog"
        title="Hapus foto ini?"
        confirm-text="Hapus"
        confirm-variant="danger"
        :loading="deleting"
        @confirm="confirmDelete"
      >
        <p class="confirm-text">“{{ deleteTarget?.title }}” akan dihapus dari galeri dan tidak bisa dikembalikan.</p>
      </AppModal>

      <CmsBackBar />
    </ion-content>
  </ion-page>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { useRealtimeRefresh, type LoadOptions } from '@/composables/useRealtimeRefresh'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { resolveErrorVariant } from '@/components/ui/state/stateRegistry'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  IonContent,
  IonIcon,
  IonPage,
} from '@ionic/vue'
import { motion } from 'motion-v'
import Skeleton from '@/components/ui/Skeleton.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import SceneBackdrop from '@/components/ui/SceneBackdrop.vue'
import ScrollReveal from '@/components/ui/ScrollReveal.vue'
import { useReducedMotion } from '@/composables/useReducedMotion'
import { MOTION_EASE_OUT } from '@/utils/motionTokens'
import AppButton from '@/components/ui/AppButton.vue'
import AppModal from '@/components/ui/AppModal.vue'
import AdminEditButton from '@/components/Admin/AdminEditButton.vue'
import CmsBackBar from '@/components/Admin/CmsBackBar.vue'
import CmsItemFormModal from '@/components/Admin/CmsItemFormModal.vue'
import PhotoViewer from '@/components/gallery/PhotoViewer.vue'
import { toGalleryPhoto, type GalleryPhoto, type GalleryRow } from '@/components/gallery/galleryPhoto'
import { galleryService } from '@/services/galleryService'
import { useCmsAdmin } from '@/composables/useCmsAdmin'
import { useToast } from '@/composables/useToast'
import {
  addOutline,
  arrowForwardOutline,
} from 'ionicons/icons'

const toast = useToast()
const { isAdmin } = useCmsAdmin()
const reduced = useReducedMotion()
const heroLines = ['Temukan lingkungan', 'investasi Anda.']

/** Foto dan kategori sepenuhnya berasal dari database (diatur Admin). */
const rows = ref<GalleryRow[]>([])
const photos = computed(() => rows.value.map(toGalleryPhoto))

const categories = computed(() => {
  const counts = new Map<string, number>()
  for (const photo of photos.value) counts.set(photo.category, (counts.get(photo.category) ?? 0) + 1)
  return [
    { id: 'all', label: 'Semua', count: photos.value.length },
    ...Array.from(counts, ([name, count]) => ({ id: name, label: name, count })),
  ]
})

const selectedCategory = ref('all')
const selectedId = ref<string | null>(null)
const selectedPhoto = computed(() => photos.value.find((photo) => photo.id === selectedId.value) ?? null)
const isLoading = ref(true)

const formOpen = ref(false)
const editingItem = ref<GalleryRow | null>(null)
const deleteOpen = ref(false)
const deleteTarget = ref<GalleryPhoto | null>(null)
const deleting = ref(false)

/** Terisi hanya bila pemuatan gagal dan belum ada foto, supaya kegagalan tidak terbaca sebagai galeri kosong. */
const errorVariant = ref<'offline-error' | 'fetch-error' | null>(null)

async function loadPhotos({ silent = false }: LoadOptions = {}) {
  try {
    rows.value = (await galleryService.getGallery(true)) as GalleryRow[]
    errorVariant.value = null
    if (!categories.value.some((category) => category.id === selectedCategory.value)) selectedCategory.value = 'all'
  } catch (error) {
    console.error('Gagal memuat galeri:', error)
    if (!rows.value.length) errorVariant.value = resolveErrorVariant(error)
    else if (!silent) toast.error('Galeri gagal diperbarui. Tarik layar ke bawah untuk mencoba lagi.')
  } finally {
    isLoading.value = false
  }
}

function retryLoad() {
  isLoading.value = true
  void loadPhotos()
}

const handleRefresh = async () => {
  isLoading.value = true
  await loadPhotos()
  window.dispatchEvent(new CustomEvent('poliland:refresh-complete'))
}

const filteredPhotos = computed(() =>
  selectedCategory.value === 'all'
    ? photos.value
    : photos.value.filter((photo) => photo.category === selectedCategory.value),
)

/** Foto yang paling baru diunggah disorot di atas grid, hanya pada "Semua". */
const featuredId = computed(() => {
  if (selectedCategory.value !== 'all' || photos.value.length < 3) return null
  return photos.value.reduce((newest, photo) =>
    (photo.row.created_at ?? '') > (newest.row.created_at ?? '') ? photo : newest).id
})

/** Urutan di layar sama dengan urutan geser di viewer. Sisanya mengikuti urutan dari Admin. */
const orderedPhotos = computed(() => [
  ...filteredPhotos.value.filter((photo) => photo.id === featuredId.value),
  ...filteredPhotos.value.filter((photo) => photo.id !== featuredId.value),
])

function closePhoto() { selectedId.value = null }

function openAdd() { editingItem.value = null; formOpen.value = true }
function openEdit() {
  editingItem.value = selectedPhoto.value?.row ?? null
  closePhoto()
  formOpen.value = true
}
async function onSaved(message: string) { toast.success(message); await loadPhotos() }

function askDelete() {
  deleteTarget.value = selectedPhoto.value
  closePhoto()
  deleteOpen.value = true
}
async function confirmDelete() {
  const photo = deleteTarget.value
  if (!photo) return
  deleting.value = true
  try {
    await galleryService.deleteGallery(photo.id, photo.image)
    deleteOpen.value = false
    toast.success('Foto dihapus.')
    await loadPhotos()
  } catch (error) {
    deleteOpen.value = false
    toast.error(error instanceof Error ? error.message : 'Foto gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  void loadPhotos()
  window.addEventListener('poliland:refresh', handleRefresh)
})

onBeforeUnmount(() => {
  window.removeEventListener('poliland:refresh', handleRefresh)
})

useRealtimeRefresh(['gallery'], () => loadPhotos({ silent: true }))

</script>

<style scoped>
:global(:root) {
  --gallery-charcoal: #1a1a1a;
  --gallery-slate: #2d2d2d;
  --gallery-gray: #6b6b6b;
  --gallery-silver: #e5e5e5;
  --gallery-background: var(--pl-paper, #f9f5ec);
  --gallery-surface: #ffffff;
  --gallery-olive: #556b2f;
  --gallery-sage: #8ca072;
  --gallery-sand: #ede6d6;
  --gallery-stone: #d9d3c4;
  --gallery-gold: #b8860b;
  --gallery-gold-light: #f4e3b2;
}

.gallery-content {
  --background: var(--pl-paper, #f9f5ec);
  --padding-bottom: calc(110px + var(--safe-bottom));
}

.gallery-page { padding-bottom: 28px; }

/* ---------- Hero ---------- */
.gallery-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  min-height: clamp(420px, 66dvh, 540px);
  padding: calc(var(--safe-top) + 24px) 24px 0;
  overflow: hidden;
  background:
    radial-gradient(110% 60% at 100% 0%, rgba(244, 214, 154, 0.26) 0%, rgba(244, 214, 154, 0) 62%),
    linear-gradient(165deg, var(--green-700, #355a2c) 0%, var(--green-900, #1f3519) 100%);
  color: #fff;
}
.hero-scene { z-index: 1; }
.hero-copy { position: relative; z-index: 3; padding-bottom: 150px; }

.eyebrow {
  display: block;
  margin-bottom: 14px;
  color: var(--poliland-gold-soft, #f4d69a);
  font: 800 11px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif);
  letter-spacing: 0.14em;
  text-transform: uppercase;
}
.gallery-hero h1 {
  margin: 0;
  color: #fff;
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: clamp(38px, 10.8vw, 54px);
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.02em;
}
.hero-line { display: block; overflow: hidden; padding-bottom: 0.08em; }
.hero-line-inner { display: block; will-change: transform; }
.hero-sub {
  max-width: 30ch;
  margin: 14px 0 0;
  color: rgba(244, 241, 232, 0.92);
  font-size: 1rem;
  line-height: 1.55;
}
.hero-admin { margin-top: 16px; }

/* ---------- Kategori ---------- */
.category-section { padding: 8px 20px 4px; }
.category-list { display: flex; flex-wrap: wrap; gap: 8px; padding: 2px 0 6px; }

.category-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 8px 0 16px;
  border: 1px solid var(--border-strong, #d5d0c4);
  border-radius: 999px;
  background: var(--surface-primary, #fff);
  color: var(--text-primary, #252525);
  font: 700 14px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-base) var(--ease-spring);
}
.chip-count {
  display: grid;
  place-items: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--green-50, #eef4ea);
  color: var(--poliland-green, #355a2c);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.category-chip:active { transform: scale(0.96); }
.category-chip:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }
.category-chip.active {
  border-color: var(--poliland-green, #355a2c);
  background: var(--poliland-green, #355a2c);
  color: #fff;
}

/* ---------- Foto ---------- */
.photos-section { padding: 16px 16px 0; }

.photo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px 12px;
}

/* Teks berada di bawah foto, bukan di atasnya. */
.photo-card {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0;
  border: 1px solid var(--border-default, #eae7e0);
  overflow: hidden;
  border-radius: 16px;
  background: var(--surface-primary, #fff);
  text-align: left;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  /* Kartu masuk berurutan; --i dibatasi 8 agar kartu di bawah layar tidak menunda. */
  animation: photo-in 480ms var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 50ms);
  transition: transform var(--dur-base) var(--ease-spring);
}
.photo-card:active { transform: scale(0.97); }
.photo-card:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 3px; }
.photo-card.featured { grid-column: 1 / -1; }
.photo-card-skeleton { pointer-events: none; animation: none; }

@keyframes photo-in {
  from { opacity: 0; translate: 0 16px; }
}

.photo-image {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: var(--pl-paper, #f9f5ec);
}
.photo-card.featured .photo-image { aspect-ratio: 16 / 10; }
.photo-image img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform var(--dur-slow) var(--ease-out);
}
@media (hover: hover) and (pointer: fine) {
  .photo-card:hover .photo-image img { transform: scale(1.04); }
}

.photo-body { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 10px 12px 12px; }
.photo-category { color: var(--poliland-green, #355a2c); font-size: 0.6875rem; font-weight: 700; line-height: 1.4; }
.photo-new {
  display: inline-block;
  margin-right: 6px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--poliland-gold, #cba044);
  color: var(--ink, #1b1f1a);
}
.photo-title {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: var(--text-primary, #252525);
  font-size: 0.875rem;
  line-height: 1.35;
}
.featured .photo-title { font-size: 1.0625rem; }
.photo-date { color: var(--text-secondary, #5f5f66); font-size: 0.75rem; line-height: 1.4; }

/* ---------- CTA ---------- */
.gallery-cta {
  position: relative;
  margin: 32px 16px 0;
  overflow: hidden;
  border-radius: 24px;
  background:
    radial-gradient(90% 80% at 100% 0%, rgba(244, 214, 154, 0.26) 0%, rgba(244, 214, 154, 0) 60%),
    linear-gradient(155deg, var(--green-700, #355a2c) 0%, var(--green-900, #1f3519) 100%);
  box-shadow: var(--shadow-md);
  color: #fff;
}
.cta-scene { z-index: 0; }
.cta-body { position: relative; z-index: 2; padding: 36px 24px 96px; }
.gallery-cta h2 {
  margin: 0;
  color: #fff;
  font-family: var(--font-display, 'Fraunces Variable', Georgia, serif);
  font-size: clamp(28px, 7.6vw, 34px);
  line-height: 1.1;
  font-weight: 650;
  letter-spacing: -0.02em;
}
.gallery-cta p {
  max-width: 34ch;
  margin: 12px 0 22px;
  color: rgba(244, 241, 232, 0.92);
  font-size: 0.9375rem;
  line-height: 1.6;
}
.cta-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 52px;
  padding: 0 24px;
  border-radius: 14px;
  background: var(--poliland-gold, #cba044);
  color: var(--ink, #1b1f1a);
  font: 800 15px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif);
  text-decoration: none;
  box-shadow: 0 12px 26px -10px rgba(203, 160, 68, 0.85);
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform var(--dur-base) var(--ease-spring);
}
.cta-btn ion-icon { font-size: 1.25rem; }
.cta-btn:active { transform: scale(0.97); }
.cta-btn:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }

.confirm-text { margin: 0; color: var(--text-secondary, #5f5f66); font-size: 0.875rem; line-height: 1.6; }

@media (min-width: 700px) {
  .gallery-page { max-width: 1100px; margin: 0 auto; }
  .photo-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 24px 16px; }
  .photo-card.featured .photo-image { aspect-ratio: 21 / 9; }
}
@media (min-width: 1024px) {
  .photo-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (prefers-reduced-motion: reduce) {
  .photo-card { animation: none; }
  .photo-card:active,
  .category-chip:active,
  .cta-btn:active { transform: none; }
}
</style>