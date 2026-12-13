<script setup lang="ts">
import { vChoiceGroup } from '@/directives/choiceGroup'
// Pengganti <select> untuk daftar panjang: ketuk, ketik, pilih.
import { computed, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmark, chevronDown, searchOutline } from 'ionicons/icons'
import AppModal from '@/components/ui/AppModal.vue'

type Value = string | number | null
interface Option { value: Value; label: string; hint?: string }

const LIMIT = 50
const props = defineProps<{
  modelValue: Value
  options: Option[]
  /** Judul lembar pilihan sekaligus nama kontrol bagi pembaca layar. */
  title: string
  placeholder?: string
  searchPlaceholder?: string
}>()
const emit = defineEmits<{ 'update:modelValue': [value: Value] }>()

const opened = ref(false)
const query = ref('')
const selected = computed(() => props.options.find((option) => option.value === props.modelValue))
const matches = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return props.options.filter((option) => {
    const text = `${option.label} ${option.hint ?? ''}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
})

function open() {
  query.value = ''
  opened.value = true
}
function pick(value: Value) {
  emit('update:modelValue', value)
  opened.value = false
}
</script>

<template>
  <div class="search-select">
    <button type="button" class="trigger" :class="{ empty: !selected }" :aria-label="`${title}: ${selected?.label ?? 'belum dipilih'}`" aria-haspopup="dialog" @click="open">
      <span>{{ selected?.label ?? placeholder ?? title }}</span>
      <ion-icon :icon="chevronDown" aria-hidden="true" />
    </button>

    <AppModal v-model="opened" :title="title" :show-footer="false" max-height="80dvh">
      <div class="sheet">
        <label class="search">
          <ion-icon :icon="searchOutline" aria-hidden="true" />
          <!-- Enter tidak boleh ikut mengirim formulir di belakangnya. -->
          <input v-model="query" type="search" enterkeyhint="search" autocomplete="off" :aria-label="searchPlaceholder ?? 'Cari'" :placeholder="searchPlaceholder ?? 'Cari'" @keydown.enter.prevent />
        </label>
        <ul v-choice-group.manual aria-label="Pilihan" role="radiogroup" v-if="matches.length">
          <li v-for="option in matches.slice(0, LIMIT)" :key="String(option.value)">
            <button type="button" role="radio" :aria-checked="option.value === modelValue" @click="pick(option.value)">
              <span><strong>{{ option.label }}</strong><small v-if="option.hint">{{ option.hint }}</small></span>
              <ion-icon v-if="option.value === modelValue" :icon="checkmark" aria-hidden="true" />
            </button>
          </li>
        </ul>
        <p v-else class="note" role="status">Tidak ditemukan. Coba kata lain.</p>
        <p v-if="matches.length > LIMIT" class="note">{{ LIMIT }} dari {{ matches.length }} ditampilkan. Ketik untuk mempersempit.</p>
      </div>
    </AppModal>
  </div>
</template>

<style scoped>
.search-select { min-width: 0; font-family: var(--font-ui); font-weight: 400; }
button { font-family: var(--font-ui); text-align: left; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
button:active { transform: scale(.98); }
button:focus-visible, input:focus-visible { outline: 3px solid var(--poliland-green); outline-offset: 2px; }
.trigger { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--text-primary); font-size: 0.875rem; font-weight: 600; }
.trigger.empty { color: var(--text-secondary); font-weight: 400; }
.trigger span { min-width: 0; overflow-wrap: anywhere; }
.trigger ion-icon { flex: none; color: var(--poliland-green); }
.sheet { display: grid; gap: 8px; min-height: 45dvh; align-content: start; }
.search { position: sticky; top: -14px; display: flex; align-items: center; gap: 8px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); }
.search ion-icon { flex: none; color: var(--text-secondary); }
.search input { flex: 1; min-width: 0; min-height: 44px; border: 0; background: none; color: var(--text-primary); font: inherit; font-size: 16px; }
ul { margin: 0; padding: 0; list-style: none; }
li + li { border-top: 1px solid var(--border-default); }
li button { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 52px; padding: 8px 4px; border: 0; background: none; color: var(--text-primary); }
li span { display: grid; gap: 2px; min-width: 0; overflow-wrap: anywhere; }
li strong { font-size: 0.875rem; font-weight: 600; }
li small { color: var(--text-secondary); font-size: 0.75rem; }
li ion-icon { flex: none; color: var(--poliland-green); font-size: 1.25rem; }
.note { margin: 0; color: var(--text-secondary); font-size: 0.8125rem; }
</style>
