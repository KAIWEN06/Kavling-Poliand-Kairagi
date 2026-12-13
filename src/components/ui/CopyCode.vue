<template>
  <button type="button" class="copy-code" :aria-label="`Salin ${label} ${value}`" @click.stop="copy">
    {{ value }}
    <ion-icon :icon="copied ? checkmarkOutline : copyOutline" aria-hidden="true" />
  </button>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { IonIcon } from '@ionic/vue'
import { checkmarkOutline, copyOutline } from 'ionicons/icons'

import { useToast } from '@/composables/useToast'

/** Kode yang bisa disalin sekali ketuk. Huruf dan warnanya mengikuti induk. */
const props = withDefaults(defineProps<{ value: string; label?: string }>(), { label: 'nomor SPK' })
const toast = useToast()
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
  try {
    await navigator.clipboard.writeText(props.value)
    copied.value = true
    clearTimeout(timer)
    timer = setTimeout(() => { copied.value = false }, 1500)
    toast.show('success', `${props.value} disalin.`)
  } catch {
    toast.show('error', `Tidak dapat menyalin ${props.label} dari browser ini.`)
  }
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
/* Kode tidak pernah dipecah; bila sempit, induknya yang memindahkan elemen tetangga ke baris baru. */
.copy-code { position: relative; display: inline-flex; align-items: center; gap: 6px; max-width: 100%; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; text-align: left; white-space: nowrap; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
/* Area ketuk 44px tanpa mengubah tinggi baris. */
.copy-code::after { content: ''; position: absolute; top: 50%; right: -8px; left: -8px; height: 44px; transform: translateY(-50%); }
.copy-code ion-icon { flex: 0 0 auto; font-size: 1.1em; }
.copy-code:active { opacity: 0.6; }
.copy-code:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: 2px; border-radius: 4px; }
</style>
