import type { Directive } from 'vue'

// Pola radiogroup/tablist WAI-ARIA: satu perhentian Tab, tombol panah berpindah pilihan.
// `.manual` hanya memindah fokus; Spasi atau Enter yang memilih. Dipakai bila memilih
// menutup atau menciutkan daftar, sehingga panah tidak boleh langsung memilih.
const GROUP = '[role="radiogroup"], [role="tablist"]'
const ITEM = '[role="radio"], [role="tab"]'
const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

const itemsOf = (group: HTMLElement) =>
  Array.from(group.querySelectorAll<HTMLButtonElement>(ITEM))
    .filter(item => !item.disabled && item.closest(GROUP) === group)

function sync(group: HTMLElement) {
  const items = itemsOf(group)
  const chosen = items.find(item =>
    item.getAttribute('aria-checked') === 'true' || item.getAttribute('aria-selected') === 'true')
  for (const item of items) item.tabIndex = item === (chosen ?? items[0]) ? 0 : -1
}

export const vChoiceGroup: Directive<HTMLElement> = {
  mounted(group, { modifiers }) {
    group.addEventListener('keydown', (event) => {
      const items = itemsOf(group)
      const from = items.indexOf(event.target as HTMLButtonElement)
      if (from < 0 || event.altKey || event.ctrlKey || event.metaKey) return
      const to = event.key === 'Home' ? 0
        : event.key === 'End' ? items.length - 1
          : event.key in STEP ? (from + STEP[event.key] + items.length) % items.length
            : -1
      if (to < 0) return
      event.preventDefault()
      items.forEach((item, index) => { item.tabIndex = index === to ? 0 : -1 })
      items[to].focus()
      if (!modifiers.manual) items[to].click()
    })
    sync(group)
  },
  updated: sync,
}
