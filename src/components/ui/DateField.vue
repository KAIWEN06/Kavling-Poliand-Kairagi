<script setup lang="ts">
// Pengganti <input type="date"> dan "datetime-local" supaya semua halaman memakai kalender yang sama.
import { computed, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { calendarOutline } from 'ionicons/icons'
import AppCalendar from '@/components/ui/AppCalendar.vue'
import { useBackToClose } from '@/composables/useBackStack'
import { currentMakassarDay } from '@/utils/financialCashflow'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  /** YYYY-MM-DD, atau YYYY-MM-DDTHH:mm bila withTime. */
  modelValue?: string | null
  min?: string
  max?: string
  disabled?: boolean
  clearable?: boolean
  withTime?: boolean
  isDisabled?: (iso: string) => boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; change: [value: string] }>()

const date = computed(() => props.modelValue?.slice(0, 10) || '')
const time = computed(() => props.modelValue?.slice(11, 16) || '00:00')
const text = computed(() =>
  date.value
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date.value}T00:00:00Z`))
    : 'Pilih tanggal',
)

const opened = ref(false)
const dialog = ref<HTMLDialogElement | null>(null)
function open() {
  if (opened.value || props.disabled) return
  opened.value = true
  // <dialog> modal tampil di lapisan teratas, juga di atas AppModal dan IonModal.
  dialog.value?.showModal?.()
}
function close() {
  opened.value = false
  dialog.value?.close?.()
}
useBackToClose(() => opened.value, close)

function commit(value: string) {
  emit('update:modelValue', value)
  emit('change', value)
}
function pick(iso: string) {
  commit(props.withTime ? `${iso}T${time.value}` : iso)
  close()
}
function setTime(event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (value) commit(`${date.value || currentMakassarDay()}T${value}`)
}
function clear() {
  commit('')
  close()
}
</script>

<template>
  <span class="date-field">
    <button
      v-bind="$attrs"
      type="button"
      class="date-field__trigger"
      :class="{ 'date-field__trigger--empty': !date }"
      :disabled="disabled"
      aria-haspopup="dialog"
      :aria-expanded="opened"
      @click="open"
    >
      <span>{{ text }}</span>
      <ion-icon :icon="calendarOutline" aria-hidden="true" />
    </button>
    <input v-if="withTime" class="date-field__time" type="time" aria-label="Jam" :value="time" :disabled="disabled" @input="setTime" />
    <!-- click.stop.prevent: dialog bisa berada di dalam <label>, yang akan membuka kalender lagi. -->
    <dialog
      ref="dialog"
      class="date-field__dialog"
      aria-label="Pilih tanggal"
      @close="opened = false"
      @click.self.stop.prevent="close"
      @click.stop.prevent
      @keydown.stop
      @pointerdown.stop
      @touchstart.stop
    >
      <AppCalendar v-if="opened" :model-value="date" :min="min" :max="max" :is-disabled="isDisabled" @pick="pick">
        <template #actions>
          <button v-if="clearable && date" type="button" class="cal__action" data-discard-change @click="clear">Hapus</button>
          <button type="button" class="cal__action" @click="close">Tutup</button>
        </template>
      </AppCalendar>
    </dialog>
  </span>
</template>

<style scoped>
.date-field { display: flex; flex-wrap: wrap; gap: 8px; width: 100%; min-width: 0; }
.date-field > .date-field__trigger { display: flex; flex: 1 1 130px; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; min-height: 44px; margin: 0; padding: 0 12px; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--surface-primary); color: var(--text-primary); font-family: var(--font-ui); font-size: 0.875rem; font-weight: 600; text-align: left; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.date-field__trigger span { color: inherit; font: inherit; }
.date-field__trigger ion-icon { flex: none; color: var(--poliland-green); font-size: 1.125rem; }
.date-field > .date-field__trigger--empty { color: var(--text-secondary); font-weight: 400; }
.date-field > .date-field__trigger[aria-invalid='true'] { border-color: var(--status-danger-text, #b13d36); }
.date-field > .date-field__trigger:disabled { opacity: .55; }
.date-field > .date-field__trigger:active:not(:disabled) { transform: scale(.98); }
.date-field > .date-field__time { flex: 0 0 110px; width: 110px; min-height: 44px; margin: 0; padding: 0 10px; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--surface-primary); color: var(--text-primary); font-family: var(--font-ui); font-size: 1rem; }
.date-field > .date-field__trigger:focus-visible, .date-field > .date-field__time:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 2px; }
.date-field__dialog { width: min(340px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); margin: auto; padding: 0; overflow: auto; border: 0; border-radius: var(--radius-card, 14px); background: transparent; }
.date-field__dialog::backdrop { background: rgba(20, 32, 18, .45); }
</style>
