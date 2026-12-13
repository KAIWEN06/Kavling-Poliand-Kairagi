<script setup lang="ts">
// Dropdown seragam untuk seluruh aplikasi. Isinya tetap <option>, pemakaiannya sama
// dengan <select>. Elemen <select> asli dipertahankan sebagai tampilan tertutup dan
// sumber nilai; daftar pilihannya diganti lembar sendiri (<dialog>, jadi tetap di atas modal).
import { nextTick, onBeforeUnmount, ref, computed } from 'vue';

defineOptions({ inheritAttrs: false });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const [model] = defineModel<any>();

interface Item { index: number; label: string; disabled: boolean; selected: boolean }

const select = ref<HTMLSelectElement>();
const dialog = ref<HTMLDialogElement>();
const opened = ref(false);
const items = ref<Item[]>([]);
const title = ref('');
const query = ref('');
const searchable = computed(() => items.value.length > 8);
const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  return q ? items.value.filter((item) => item.label.toLowerCase().includes(q)) : items.value;
});

function readTitle(el: HTMLSelectElement): string {
  const aria = el.getAttribute('aria-label');
  if (aria) return aria;
  const label = el.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
  label?.querySelectorAll('.app-select').forEach((node) => node.remove());
  const first = Array.from(label?.childNodes ?? []).find((node) => node.textContent?.trim());
  return first?.textContent?.trim() || 'Pilih';
}

// Tombol kembali Android menutup lembar, bukan meninggalkan halaman.
function onBack(event: Event) {
  (event as CustomEvent<{ register(priority: number, handler: () => void): void }>).detail.register(200, close);
}

async function open() {
  const el = select.value;
  if (!el || el.matches(':disabled') || opened.value) return;
  items.value = Array.from(el.options)
    .map((option, index) => ({ index, label: option.text, disabled: option.disabled, selected: option.selected, hidden: option.hidden }))
    .filter((item) => !item.hidden);
  title.value = readTitle(el);
  query.value = '';
  opened.value = true;
  document.addEventListener('ionBackButton', onBack);
  await nextTick();
  dialog.value?.showModal?.();
  const current = dialog.value?.querySelector<HTMLElement>('[aria-selected="true"]');
  current?.focus();
  current?.scrollIntoView?.({ block: 'center' });
}

function close() {
  if (!opened.value) return;
  dialog.value?.close?.();
  opened.value = false;
  document.removeEventListener('ionBackButton', onBack);
  select.value?.focus({ preventScroll: true });
}

function pick(item: Item) {
  const el = select.value;
  if (el && el.selectedIndex !== item.index) {
    el.selectedIndex = item.index;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  close();
}

function onKeydown(event: KeyboardEvent) {
  if (!['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  void open();
}

function move(event: KeyboardEvent, step: number) {
  const rows = Array.from(dialog.value?.querySelectorAll<HTMLElement>('[role="option"]:not(:disabled)') ?? []);
  event.preventDefault();
  rows[(rows.indexOf(document.activeElement as HTMLElement) + step + rows.length) % rows.length]?.focus();
}

onBeforeUnmount(() => document.removeEventListener('ionBackButton', onBack));
</script>

<template>
  <span class="app-select">
    <select ref="select" v-model="model" v-bind="$attrs" @keydown="onKeydown">
      <slot />
    </select>
    <!-- Menangkap ketukan agar daftar bawaan perangkat tidak muncul. -->
    <span class="app-select__hit" aria-hidden="true" @click.stop.prevent="open" />

    <dialog
      v-if="opened"
      ref="dialog"
      class="app-select__sheet"
      :aria-label="title"
      @click.stop.prevent.self="close"
      @cancel.prevent.stop="close"
      @keydown.esc.stop
      @keydown.down="move($event, 1)"
      @keydown.up="move($event, -1)"
      @change.stop
      @input.stop
    >
      <div class="app-select__panel" @click.stop.prevent>
        <div class="app-select__head">
          <strong>{{ title }}</strong>
          <button type="button" class="app-select__close" aria-label="Tutup" @click.stop.prevent="close">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <input
          v-if="searchable"
          v-model="query"
          type="search"
          class="app-select__search"
          placeholder="Cari"
          aria-label="Cari pilihan"
          autocomplete="off"
          @click.stop
          @keydown.enter.prevent
        />
        <div class="app-select__list" role="listbox" :aria-label="title">
          <button
            v-for="item in shown"
            :key="item.index"
            type="button"
            role="option"
            class="app-select__option"
            :aria-selected="item.selected"
            :disabled="item.disabled"
            @click.stop.prevent="pick(item)"
          >
            {{ item.label }}
            <svg v-if="item.selected" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </button>
          <p v-if="!shown.length" class="app-select__empty">Tidak ada yang cocok.</p>
        </div>
      </div>
    </dialog>
  </span>
</template>

<style scoped>
.app-select { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); min-width: 0; max-width: 100%; }
.app-select__hit { position: absolute; inset: 0; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.app-select select:disabled + .app-select__hit { cursor: default; }

/* Direset karena dialog bisa berada di dalam <label> yang punya gaya teks sendiri. */
.app-select__sheet {
  width: min(100%, 440px); max-width: 100%; max-height: 75dvh; margin: auto auto 0; padding: 0;
  border: 0; border-radius: 18px 18px 0 0; overflow: hidden;
  background: var(--surface-primary); color: var(--text-primary); box-shadow: var(--shadow-md);
  font: 500 15px/1.4 var(--font-ui); letter-spacing: normal; text-transform: none; text-align: left; white-space: normal;
}
.app-select__sheet[open] { display: flex; flex-direction: column; animation: app-select-in 220ms var(--ease-out, ease-out); }
.app-select__sheet::backdrop { background: rgb(16 32 22 / 45%); }
.app-select__panel { display: flex; flex-direction: column; min-height: 0; max-height: 75dvh; padding-bottom: env(safe-area-inset-bottom); }

.app-select__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 8px 8px 20px; border-bottom: 1px solid var(--border-default); }
.app-select__head strong { font: 600 18px/1.3 var(--font-display); }
.app-select__close { display: grid; place-items: center; flex: none; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 12px; background: none; color: var(--text-secondary); }
.app-select__sheet svg { flex: none; width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }

.app-select__sheet .app-select__search { box-sizing: border-box; flex: none; width: calc(100% - 24px); min-height: 44px; margin: 10px 12px 2px; padding: 0 12px; border: 1px solid var(--border-default); border-radius: 10px; background: var(--surface-primary); color: var(--text-primary); font: 500 16px var(--font-ui); }

.app-select__list { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 6px 8px 10px; }
.app-select__option { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; margin: 0; padding: 10px 12px; border: 0; border-radius: 10px; background: none; color: var(--text-primary); font: inherit; text-align: left; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.app-select__option[aria-selected="true"] { background: var(--green-50); font-weight: 700; }
.app-select__option[aria-selected="true"] svg { color: var(--poliland-green); }
.app-select__option:active { background: var(--green-50); }
.app-select__option:disabled { color: var(--text-secondary); opacity: 0.55; }
.app-select__sheet button:focus-visible, .app-select__search:focus-visible { outline: 2px solid var(--poliland-green); outline-offset: -2px; }
.app-select__empty { margin: 0; padding: 16px 12px; color: var(--text-secondary); }

@media (hover: hover) and (pointer: fine) { .app-select__option:not(:disabled):hover { background: var(--green-50); } }
@media (min-width: 768px) {
  .app-select__sheet { margin: auto; border-radius: 16px; }
}
@keyframes app-select-in { from { transform: translateY(24px); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .app-select__sheet[open] { animation: none; } }
</style>
