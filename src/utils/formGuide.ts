/**
 * Menunjukkan isian wajib yang belum lengkap tepat di tempatnya: tiap isian diberi
 * keterangan, lalu yang pertama digulir ke layar dan difokuskan.
 *
 * Sumber "belum lengkap":
 * - atribut bawaan `required` (dan format email);
 * - `data-missing="pesan"` untuk syarat yang tidak bisa dinyatakan browser
 *   (pilih kaveling, minimal 5 karakter, dst.). Kosongkan (null) bila sudah terpenuhi;
 * - `guideTo()` untuk isian bertanda `data-field` yang syaratnya diperiksa saat menyimpan.
 */
import { useToast } from '@/composables/useToast'
import '@/theme/form-guide.css'

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement

interface Missing {
  box: HTMLElement
  message: string
}

const MARK = 'data-guide-error'
const NOTE = 'field-guide-note'
const CONTROLS = 'input:not([type="hidden"]), textarea, select'
const watched = new WeakSet<HTMLElement>()

function skipped(element: Element, root: HTMLElement) {
  const skip = element.closest('[data-guide-skip]')
  return Boolean(skip && skip !== root && root.contains(skip))
}

function nativeProblem(control: Control): string | null {
  if (control.matches(':disabled') || (control as HTMLInputElement).readOnly) return null

  if (control instanceof HTMLInputElement && (control.type === 'checkbox' || control.type === 'radio')) {
    return control.required && !control.validity.valid ? 'Belum dicentang' : null
  }
  if (control instanceof HTMLInputElement && control.type === 'file') {
    // FileInput menandai berkas yang sudah tersimpan di state walau input aslinya dibuat ulang.
    return control.required && !control.files?.length && !control.dataset.selected ? 'Belum diunggah' : null
  }
  if (control.required && !control.value.trim()) {
    return control instanceof HTMLSelectElement ? 'Belum dipilih' : 'Belum diisi'
  }
  if (control.validity.typeMismatch && control.getAttribute('type') === 'email') return 'Format email belum benar'
  return null
}

/** Pembungkus yang diberi tanda: kolom beserta labelnya. */
function boxOf(element: HTMLElement): HTMLElement {
  const field = element.closest<HTMLElement>('.app-field')
  if (field) return field
  if (!element.matches(CONTROLS)) return element
  return element.closest<HTMLElement>('label') ?? element
}

function collect(root: HTMLElement, fields: Record<string, string> = {}): Missing[] {
  const found = new Map<HTMLElement, string>()
  const add = (element: HTMLElement, message: string) => {
    if (skipped(element, root)) return
    const box = boxOf(element)
    if (!found.has(box)) found.set(box, message)
  }

  root.querySelectorAll<HTMLElement>(`[data-missing], [data-field], ${CONTROLS}`).forEach((element) => {
    const custom = element.getAttribute('data-missing')
    const named = fields[element.getAttribute('data-field') ?? '']
    if (custom) add(element, custom)
    else if (named) add(element, named)
    else if (element.matches(CONTROLS)) {
      const problem = nativeProblem(element as Control)
      if (problem) add(element, problem)
    }
  })

  return [...found].map(([box, message]) => ({ box, message }))
}

function noteOf(box: HTMLElement) {
  const inside = !box.matches(CONTROLS)
  const candidate = inside ? box.querySelector(`:scope > .${NOTE}`) : box.nextElementSibling
  return candidate?.classList.contains(NOTE) ? (candidate as HTMLElement) : null
}

function mark({ box, message }: Missing) {
  box.setAttribute(MARK, box.matches('label, .app-field, input, textarea, select') ? 'field' : 'group')
  let note = noteOf(box)
  if (!note) {
    note = document.createElement('small')
    note.className = NOTE
    note.setAttribute('role', 'alert')
    if (box.matches(CONTROLS)) box.after(note)
    else box.append(note)
  }
  if (note.textContent !== message) note.textContent = message
}

function unmark(box: HTMLElement) {
  noteOf(box)?.remove()
  box.removeAttribute(MARK)
}

/** Tanda hilang begitu isiannya dilengkapi. */
function watch(root: HTMLElement) {
  if (watched.has(root)) return
  watched.add(root)

  const refresh = () => window.setTimeout(() => {
    const marked = root.querySelectorAll<HTMLElement>(`[${MARK}]`)
    if (!marked.length) return
    const still = new Map(collect(root).map((item) => [item.box, item.message]))
    marked.forEach((box) => {
      const message = still.get(box)
      if (message) mark({ box, message })
      // Isian dari guideTo tidak punya aturan sendiri: tandanya hilang setelah disentuh.
      else if (!box.matches('[data-field]') || box.contains(document.activeElement)) unmark(box)
    })
  })

  for (const type of ['input', 'change', 'click']) root.addEventListener(type, refresh)
}

function scroller(element: HTMLElement): HTMLElement | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight && /auto|scroll/.test(getComputedStyle(parent).overflowY)) {
      return parent
    }
  }
  return null
}

function reveal(box: HTMLElement) {
  const behavior = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const area = scroller(box)
  if (area) {
    // Diletakkan di bagian atas area gulir supaya tidak tertutup keyboard.
    area.scrollBy?.({ top: box.getBoundingClientRect().top - area.getBoundingClientRect().top - 24, behavior })
  } else {
    box.scrollIntoView?.({ block: 'center', behavior })
  }

  const control = box.matches(CONTROLS)
    ? box
    : box.querySelector<HTMLElement>(CONTROLS) ?? box.querySelector<HTMLElement>('button')
  control?.focus({ preventScroll: true })
}

function show(root: HTMLElement, missing: Missing[]) {
  root.querySelectorAll<HTMLElement>(`[${MARK}]`).forEach((box) => {
    if (!skipped(box, root)) unmark(box)
  })
  if (!missing.length) return true

  missing.forEach(mark)
  watch(root)
  reveal(missing[0].box)
  if (missing.length > 1) {
    useToast().show('warning', `${missing.length} isian belum lengkap, sudah ditandai.`)
  }
  return false
}

/** true bila semua isian wajib di dalam `root` sudah lengkap. */
export function guideForm(root: HTMLElement | null | undefined): boolean {
  return root ? show(root, collect(root)) : true
}

/** Tandai isian `data-field` tertentu, misalnya hasil `missingBasicAddressFields`. */
export function guideTo(root: HTMLElement | null | undefined, names: string[], message = 'Belum diisi'): boolean {
  if (!root || !names.length) return true
  const fields = Object.fromEntries(names.map((name) => [name, message]))
  return show(root, collect(root, fields))
}
