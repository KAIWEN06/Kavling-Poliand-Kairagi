<template>
  <AppModal
    guard-unsaved
    :model-value="modelValue"
    :title="(item ? 'Ubah ' : 'Tambah ') + noun"
    :loading="saving"
    :confirm-disabled="saving"
    @update:model-value="$emit('update:modelValue', $event)"
    @confirm="save"
  >
    <div class="fields">
      <label class="field wide">{{ type === 'faq' ? 'Pertanyaan' : 'Judul' }} *
        <textarea v-model="form.title" required maxlength="140" rows="2" @keydown.enter.prevent></textarea>
      </label>
      <label v-if="type === 'gallery'" class="field">Kategori
        <input v-model="form.category" maxlength="40" placeholder="Umum">
      </label>
      <template v-if="type === 'progress'">
        <label class="field" :data-missing="form.progress_date ? null : 'Belum dipilih'">Tanggal kabar *
          <DateField v-model="form.progress_date" />
        </label>
        <div class="field wide">
          <span id="progress-status-label">Status</span>
          <div v-choice-group class="status-options" role="radiogroup" aria-labelledby="progress-status-label">
            <button
              v-for="option in PROGRESS_STATUSES"
              :key="option.value"
              type="button"
              class="btn status-option"
              :class="{ 'btn-primary': form.status === option.value }"
              role="radio" :aria-checked="form.status === option.value"
              data-discard-change
              @click="form.status = option.value"
            >
              {{ option.label }}
            </button>
          </div>
        </div>
        <label v-if="form.status === 'ongoing'" class="field">Persentase selesai (1–99) *
          <input v-model.number="form.percentage" required type="number" min="1" max="99" inputmode="numeric">
        </label>
      </template>
      <label class="field wide">{{ type === 'faq' ? 'Jawaban *' : 'Deskripsi' }}
        <textarea v-model="form.description" :required="type === 'faq'" rows="4" maxlength="800"></textarea>
      </label>
      <div v-if="type !== 'faq'" class="field wide" :data-missing="type === 'gallery' && !previewSrc ? 'Foto belum dipilih' : null">
        <span>Foto{{ type === 'gallery' ? ' *' : '' }}</span>
        <img v-if="previewSrc" :src="previewSrc" alt="Pratinjau foto" class="preview" width="480" height="270">
        <label class="btn btn-secondary file-btn">
          {{ previewSrc ? 'Ganti foto' : 'Pilih foto' }}
          <input type="file" accept="image/jpeg,image/png,image/webp" @change="selectFile">
        </label>
        <span class="hint">JPG, PNG, atau WEBP. Maksimal 5 MB.</span>
      </div>
      <label class="field">Urutan tampil
        <input v-model.number="form.sort_order" type="number" min="0" inputmode="numeric">
      </label>
      <label class="switch">
        <input v-model="form.is_active" type="checkbox">
        <span>Tampilkan di halaman</span>
      </label>
    </div>
    <AppNotice v-if="formError" tone="error">
      {{ formError }}
    </AppNotice>
  </AppModal>
</template>

<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
import { todayIso } from '@/utils/marketingStatus'
import DateField from '@/components/ui/DateField.vue'
import AppNotice from '@/components/ui/AppNotice.vue'
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import AppModal from '@/components/ui/AppModal.vue'
import { galleryService } from '@/services/galleryService'
import { progressService } from '@/services/progressService'
import { faqService } from '@/services/faqService'
import { GALLERY_BUCKET, removePublicFile, uploadErrorMessage } from '@/utils/storageFiles'
import { PROGRESS_STATUSES, progressStatusFromPercentage, type ProgressStatus } from '@/utils/progressStatus'

export type CmsItemType = 'gallery' | 'progress' | 'faq'

const props = defineProps<{
  modelValue: boolean
  type: CmsItemType
  /** Data yang diedit. `null` berarti menambah data baru. */
  item?: any | null
  /** Jumlah data saat ini, dipakai sebagai urutan tampil awal data baru. */
  count?: number
}>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; saved: [message: string] }>()

const NOUN: Record<CmsItemType, string> = { gallery: 'foto galeri', progress: 'kabar kemajuan', faq: 'pertanyaan' }
const noun = computed(() => NOUN[props.type])

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const blankForm = () => ({ title: '', description: '', category: 'Umum', image_url: '', progress_date: todayIso(), status: 'ongoing' as ProgressStatus, percentage: '' as number | '', sort_order: 0, is_active: true })

const saving = ref(false)
const file = ref<File | null>(null)
const localPreview = ref('')
const formError = ref('')
const form = reactive(blankForm())
const previewSrc = computed(() => localPreview.value || form.image_url || '')

function resetPreview() {
  if (localPreview.value) URL.revokeObjectURL(localPreview.value)
  localPreview.value = ''
  file.value = null
}

function fill() {
  resetPreview()
  formError.value = ''
  const item = props.item
  if (!item) {
    Object.assign(form, blankForm(), { sort_order: props.count ?? 0 })
    return
  }
  Object.assign(form, blankForm(), {
    title: item.title || item.question || '',
    description: item.description || item.answer || '',
    category: item.category || 'Umum',
    image_url: item.image_url || '',
    progress_date: item.progress_date || todayIso(),
    status: progressStatusFromPercentage(Number(item.percentage) || 0),
    // Kolom persentase hanya terisi untuk pekerjaan yang sedang berjalan.
    percentage: progressStatusFromPercentage(Number(item.percentage) || 0) === 'ongoing' ? Number(item.percentage) : '',
    sort_order: item.sort_order ?? 0,
    is_active: item.is_active !== false,
  })
}

watch(() => props.modelValue, (open) => { if (open) fill() }, { immediate: true })

function selectFile(event: Event) {
  const input = event.target as HTMLInputElement
  const picked = input.files?.[0]
  if (!picked) return
  if (!IMAGE_TYPES.includes(picked.type)) { formError.value = 'Format foto harus JPG, PNG, atau WEBP.'; input.value = ''; return }
  if (picked.size > MAX_IMAGE_BYTES) { formError.value = 'Ukuran foto maksimal 5 MB.'; input.value = ''; return }
  formError.value = ''
  resetPreview()
  file.value = picked
  localPreview.value = URL.createObjectURL(picked)
}

function validate(): string {
  if (!form.title.trim()) return props.type === 'faq' ? 'Pertanyaan wajib diisi.' : 'Judul wajib diisi.'
  if (props.type === 'faq' && !form.description.trim()) return 'Jawaban wajib diisi.'
  if (props.type === 'gallery' && !file.value && !form.image_url) return 'Pilih foto untuk galeri.'
  if (props.type === 'progress' && !form.progress_date) return 'Tanggal kabar wajib diisi.'
  if (props.type === 'progress' && form.status === 'ongoing' && !(Number(form.percentage) > 0 && Number(form.percentage) < 100)) return 'Isi persentase antara 1 dan 99.'
  return ''
}

const photoBucket = () => (props.type === 'gallery' ? GALLERY_BUCKET : 'progress')
/** Foto yang baru terunggah pada percobaan simpan ini; dibuang bila datanya gagal disimpan. */
let uploadedUrl = ''
async function uploadPhoto(picked: File): Promise<string> {
  uploadedUrl = props.type === 'gallery'
    ? (await galleryService.uploadImage(picked)).url
    : await progressService.uploadImage(picked)
  return uploadedUrl
}

/** Hanya kirim kolom yang benar-benar ada di tabel masing-masing. */
async function buildPayload(): Promise<Record<string, unknown>> {
  const base = { sort_order: Number(form.sort_order) || 0, is_active: form.is_active }
  if (props.type === 'faq') return { question: form.title.trim(), answer: form.description.trim(), ...base }
  if (props.type === 'gallery') {
    const imageUrl = file.value ? await uploadPhoto(file.value) : form.image_url
    return { title: form.title.trim(), description: form.description.trim(), category: form.category.trim() || 'Umum', image_url: imageUrl, ...base }
  }
  const imageUrl = file.value ? await uploadPhoto(file.value) : form.image_url
  const percentage = form.status === 'completed' ? 100 : form.status === 'planned' ? 0 : Number(form.percentage)
  return { title: form.title.trim(), description: form.description.trim(), progress_date: form.progress_date, percentage, status: form.status, image_url: imageUrl || null, ...base }
}

async function save() {
  formError.value = validate()
  if (formError.value) return
  saving.value = true
  uploadedUrl = ''
  const previousUrl: string = props.item?.image_url || ''
  try {
    const payload = await buildPayload()
    const id = props.item?.id
    if (props.type === 'gallery') id ? await galleryService.updateGallery(id, payload as any) : await galleryService.createGallery(payload as any)
    else if (props.type === 'progress') id ? await progressService.updateProgress(id, payload as any) : await progressService.createProgress(payload as any)
    else id ? await faqService.updateFaq(id, payload as any) : await faqService.createFaq(payload as any)
    if (uploadedUrl && previousUrl) await removePublicFile(photoBucket(), previousUrl)
    resetPreview()
    emit('update:modelValue', false)
    emit('saved', 'Tersimpan dan langsung tampil di halaman publik.')
  } catch (error) {
    if (uploadedUrl) await removePublicFile(photoBucket(), uploadedUrl)
    formError.value = uploadErrorMessage(error, 'Data gagal disimpan.')
  } finally {
    saving.value = false
  }
}

onBeforeUnmount(resetPreview)
</script>

<style scoped src="./cmsPanel.css"></style>
<style scoped>
.preview { inline-size: 100%; max-block-size: 200px; object-fit: cover; border-radius: var(--radius-control); }
.status-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.status-option { padding: 6px; line-height: 1.25; white-space: normal; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.status-option:active { transform: scale(0.97); }
</style>
