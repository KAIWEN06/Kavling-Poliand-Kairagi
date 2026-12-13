<template>
  <section v-if="loading || galleryItems.length || isAdmin" class="section gallery-section">
    <SectionHeader title="Galeri & fasilitas">
      <button v-if="galleryItems.length > 2" class="see-all" type="button" @click="handleOpenSeeAll">
        <span>Lihat semua</span>
        <ion-icon :icon="chevronForwardOutline" aria-hidden="true" />
      </button>
    </SectionHeader>

    <!-- ADMIN ADD BUTTON -->
    <div v-if="isAdmin" class="admin-top-bar">
      <AdminEditButton label="Tambah foto" :icon="addOutline" @click="openAdd" />
    </div>

    <!-- CATEGORY FILTER -->
    <div v-choice-group aria-label="Kategori foto" role="radiogroup" class="category-scroll" v-if="categories.length > 2">
      <button
        v-for="cat in categories"
        :key="cat"
        type="button"
        :class="['category-chip', selectedCategory === cat ? 'active' : '']"
        role="radio" :aria-checked="selectedCategory === cat"
        @click="selectedCategory = cat"
      >
        {{ cat }}
      </button>
    </div>

    <!-- LOADING STATE -->
    <div v-if="loading" class="loading-container">
      <ion-spinner name="crescent" color="primary"></ion-spinner>
    </div>

    <!-- GALLERY LIST / GRID -->
    <template v-else-if="filteredPhotos.length > 0">
      <div class="gallery-scroll">
        <div v-for="photo in filteredPhotos" :key="photo.id" class="gallery-item">
          <!-- ADMIN ACTION BUTTONS -->
          <div v-if="isAdmin" class="admin-item-actions">
            <button type="button" class="action-btn edit-btn" aria-label="Ubah foto" @click="openEdit(photo.row)">
              <ion-icon :icon="createOutline" />
            </button>
            <button type="button" class="action-btn delete-btn" aria-label="Hapus foto" @click="askDelete(photo.row)">
              <ion-icon :icon="trashOutline" />
            </button>
          </div>

          <button type="button" class="item-open" @click="selectedId = photo.id">
            <span class="item-image">
              <img :src="photo.image" :alt="photo.title" loading="lazy" decoding="async" />
            </span>
            <span class="item-body">
              <span class="item-category">{{ photo.category }}</span>
              <strong class="item-title">{{ photo.title }}</strong>
              <time v-if="photo.dateLabel" class="item-date" :datetime="photo.row.created_at">{{ photo.dateLabel }}</time>
            </span>
          </button>
        </div>
      </div>
    </template>

    <!-- EMPTY STATE -->
    <StatusIllustration
      v-else
      :variant="galleryItems.length ? 'no-result' : 'empty-data'"
      :title="galleryItems.length ? 'Foto tidak ditemukan' : 'Galeri masih kosong'"
      :description="galleryItems.length ? 'Belum ada foto pada kategori ini.' : 'Tekan “Tambah foto” untuk mengisinya.'"
      size="sm"
    />

    <PhotoViewer v-model="selectedId" :photos="filteredPhotos" @close="selectedId = null" />

    <!-- ADMIN: TAMBAH / EDIT -->
    <CmsItemFormModal v-model="formOpen" type="gallery" :item="editingItem" :count="galleryItems.length" @saved="onSaved" />

    <!-- ADMIN: KONFIRMASI HAPUS -->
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
  </section>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { useRealtimeRefresh } from '@/composables/useRealtimeRefresh'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import StatusIllustration from '@/components/ui/StatusIllustration.vue'
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { IonIcon, IonSpinner } from '@ionic/vue'
import {
  chevronForwardOutline,
  addOutline,
  createOutline,
  trashOutline,
} from 'ionicons/icons'
import AppModal from '@/components/ui/AppModal.vue'
import AdminEditButton from '@/components/Admin/AdminEditButton.vue'
import CmsItemFormModal from '@/components/Admin/CmsItemFormModal.vue'
import { galleryService } from '@/services/galleryService'
import PhotoViewer from '@/components/gallery/PhotoViewer.vue'
import { toGalleryPhoto, type GalleryRow } from '@/components/gallery/galleryPhoto'
import { useCmsAdmin } from '@/composables/useCmsAdmin'
import { useToast } from '@/composables/useToast'

const toast = useToast()
const { isAdmin } = useCmsAdmin()

const galleryItems = ref<GalleryRow[]>([])
const loading = ref(true)
const router = useRouter()
const selectedCategory = ref('Semua')
const selectedId = ref<string | null>(null)

const formOpen = ref(false)
const editingItem = ref<GalleryRow | null>(null)
const deleteOpen = ref(false)
const deleteTarget = ref<GalleryRow | null>(null)
const deleting = ref(false)

let refreshing = false

/** Semua foto berasal dari database dan diatur Admin. Tidak ada foto contoh di kode. */
const fetchGallery = async () => {
  try {
    galleryItems.value = ((await galleryService.getGallery(true)) || []) as GalleryRow[]
    if (!categories.value.includes(selectedCategory.value)) selectedCategory.value = 'Semua'
  } catch (error) {
    console.error('Gagal mengambil data galeri:', error)
  } finally {
    loading.value = false
  }
}

const handleRefreshData = async () => {
  if (refreshing) return
  refreshing = true
  try {
    await fetchGallery()
  } finally {
    refreshing = false
    window.dispatchEvent(new CustomEvent('poliland:refresh-item-complete', { detail: { source: 'gallery' } }))
  }
}

onMounted(() => {
  fetchGallery()
  window.addEventListener('poliland:refresh-gallery', handleRefreshData)
})

onUnmounted(() => {
  window.removeEventListener('poliland:refresh-gallery', handleRefreshData)
})

const photos = computed(() => galleryItems.value.map(toGalleryPhoto))

const categories = computed(() => ['Semua', ...new Set(photos.value.map((photo) => photo.category))])

const filteredPhotos = computed(() => selectedCategory.value === 'Semua'
  ? photos.value
  : photos.value.filter((photo) => photo.category === selectedCategory.value))

const handleOpenSeeAll = () => { router.push('/gallery') }

function openAdd() { editingItem.value = null; formOpen.value = true }
function openEdit(item: GalleryRow) { editingItem.value = item; formOpen.value = true }
async function onSaved(message: string) { toast.success(message); await fetchGallery() }

function askDelete(item: GalleryRow) { deleteTarget.value = item; deleteOpen.value = true }
async function confirmDelete() {
  const item = deleteTarget.value
  if (!item) return
  deleting.value = true
  try {
    await galleryService.deleteGallery(item.id, item.image_url)
    deleteOpen.value = false
    toast.success('Foto dihapus.')
    await fetchGallery()
  } catch (error) {
    deleteOpen.value = false
    toast.error(error instanceof Error ? error.message : 'Foto gagal dihapus.')
  } finally {
    deleting.value = false
  }
}

useRealtimeRefresh(['gallery'], fetchGallery)

</script>

<style scoped>
.section { padding: 36px 20px 0; }
.see-all { display: inline-flex; align-items: center; gap: 3px; min-height: 44px; padding: 0 4px; border: 0; background: transparent; color: var(--poliland-green, #355a2c); font: 700 14px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif); white-space: nowrap; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.see-all ion-icon { font-size: 1rem; transition: transform var(--dur-base) var(--ease-spring); }
.see-all:active { transform: scale(0.97); }
.see-all:active ion-icon { transform: translateX(3px); }
.see-all:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }

.admin-top-bar { display: flex; justify-content: flex-end; margin-bottom: 8px; }

/* Filter kategori */
.category-scroll { display: flex; gap: 8px; margin: 0 -20px; padding: 0 20px 12px; overflow-x: auto; scrollbar-width: none; }
.category-scroll::-webkit-scrollbar { display: none; }
.category-chip { flex: 0 0 auto; min-height: 44px; padding: 0 16px; border: 1px solid var(--border-strong, #d5d0c4); border-radius: 999px; background: var(--surface-primary, #fff); color: var(--text-primary, #252525); font: 700 14px/1 var(--font-ui, 'Plus Jakarta Sans', sans-serif); cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; transition: background-color var(--dur-fast) var(--ease-out), border-color var(--dur-fast) var(--ease-out), color var(--dur-fast) var(--ease-out), transform var(--dur-base) var(--ease-spring); }
.category-chip:active { transform: scale(0.96); }
.category-chip:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }
.category-chip.active { border-color: var(--poliland-green, #355a2c); background: var(--poliland-green, #355a2c); color: #fff; box-shadow: 0 8px 18px -8px rgba(53, 90, 44, 0.6); }

.loading-container { display: flex; justify-content: center; padding: 30px 0; }

/* Daftar foto */
.gallery-scroll { display: flex; gap: 12px; margin: 0 -20px; padding: 2px 20px 12px; overflow-x: auto; scrollbar-width: none; scroll-snap-type: x proximity; scroll-padding-inline: 20px; }
.gallery-scroll::-webkit-scrollbar { display: none; }
.gallery-item { position: relative; display: flex; flex: 0 0 min(240px, 68vw); overflow: hidden; border: 1px solid var(--border-default, #eae7e0); border-radius: 16px; background: var(--surface-primary, #fff); scroll-snap-align: start; transition: transform var(--dur-base) var(--ease-spring); }
.gallery-item:active { transform: scale(0.97); }
.item-open { display: flex; flex-direction: column; width: 100%; min-width: 0; padding: 0; border: 0; background: transparent; cursor: pointer; text-align: left; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.item-open:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: -3px; }
.item-image { display: block; width: 100%; aspect-ratio: 4 / 3; overflow: hidden; background: var(--green-100, #e8eee4); }
.item-image img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform var(--dur-slow, 400ms) var(--ease-out); }
@media (hover: hover) and (pointer: fine) {
  .gallery-item:hover img { transform: scale(1.04); }
}
.item-body { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 10px 12px 12px; }
.item-category { color: var(--poliland-green, #355a2c); font-size: 0.6875rem; font-weight: 700; line-height: 1.4; }
.item-title { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; color: var(--text-primary, #252525); font-size: 0.875rem; line-height: 1.35; }
.item-date { color: var(--text-secondary, #5f5f66); font-size: 0.75rem; line-height: 1.4; }

/* Aksi admin */
.admin-item-actions { position: absolute; top: 6px; right: 6px; z-index: 10; display: flex; gap: 6px; }
.action-btn { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: #fff; font-size: 1.125rem; box-shadow: var(--shadow-sm); cursor: pointer; touch-action: manipulation; }
.action-btn { transition: transform var(--dur-base) var(--ease-spring); }
.action-btn:active { transform: scale(0.97); }
.action-btn:focus-visible { outline: 3px solid var(--poliland-gold, #cba044); outline-offset: 2px; }
.edit-btn { color: var(--poliland-gold-text, #805708); }
.delete-btn { color: var(--status-danger, #b3261e); }

.confirm-text { margin: 0; color: var(--text-secondary, #5f5f66); font-size: 0.875rem; line-height: 1.6; }

@media (prefers-reduced-motion: reduce) {
  .gallery-item:active,
  .see-all:active,
  .action-btn:active,
  .category-chip:active { transform: none; }
}
</style>
