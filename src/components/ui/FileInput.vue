<script setup lang="ts">
// Pengganti tampilan bawaan <input type="file">, yang teksnya mengikuti bahasa browser.
// Nama file ditampilkan oleh pemakai komponen, bukan di sini.
import { ref } from 'vue'

defineOptions({ inheritAttrs: false })
defineProps<{ selected?: boolean }>()

const input = ref<HTMLInputElement | null>(null)
defineExpose({
  reset: () => {
    if (input.value) input.value.value = ''
  },
})
</script>

<template>
  <span class="file-input">
    <input ref="input" v-bind="$attrs" type="file" :data-selected="selected ? 'true' : undefined" />
    <span class="file-input__button" aria-hidden="true">{{ selected ? 'Ganti berkas' : 'Pilih berkas' }}</span>
  </span>
</template>

<style scoped>
.file-input { position: relative; display: block; width: fit-content; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
/* Input tetap menutupi tombol supaya ketuk, seret berkas, dan pesan "wajib diisi" tetap jalan. */
.file-input > input[type='file'] { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; min-height: 0; margin: 0; padding: 0; border: 0; opacity: 0; font-size: 0; cursor: pointer; }
.file-input > input[type='file']:disabled { cursor: not-allowed; }
.file-input__button { display: flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 18px; border: 1px solid var(--border-default); border-radius: var(--radius-control, 10px); background: var(--green-50); color: var(--poliland-green); font-family: var(--font-ui); font-size: 0.8125rem; font-weight: 700; }
input:focus-visible + .file-input__button { outline: 3px solid var(--poliland-green); outline-offset: 2px; }
input:disabled + .file-input__button { opacity: .55; }
.file-input:active > input:not(:disabled) + .file-input__button { scale: .97; }
</style>
