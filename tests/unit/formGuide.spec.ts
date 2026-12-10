// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { guideForm, guideTo } from '@/utils/formGuide'

function form(html: string) {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.replaceChildren(root)
  return root
}
const notes = (root: HTMLElement) => [...root.querySelectorAll('.field-guide-note')].map((n) => n.textContent)

describe('formGuide', () => {
  it('menandai semua yang kosong dan memfokuskan yang pertama', () => {
    const root = form(`
      <label>Nama<input id="nama" required></label>
      <label>Email<input type="email" value="salah"></label>
      <div data-missing="Belum ada kaveling dipilih"><button>A1</button></div>
      <label>KTP<input type="file" required></label>
      <label><input type="checkbox" required>Setuju</label>`)

    expect(guideForm(root)).toBe(false)
    expect(notes(root)).toEqual([
      'Belum diisi', 'Format email belum benar', 'Belum ada kaveling dipilih', 'Belum diunggah', 'Belum dicentang',
    ])
    expect(document.activeElement?.id).toBe('nama')
  })

  it('lolos bila sudah lengkap, termasuk berkas yang tersimpan di state', () => {
    const root = form(`
      <label><input required value="Budi"></label>
      <label><input type="file" required data-selected="true"></label>
      <div data-guide-skip><input required></div>`)

    expect(guideForm(root)).toBe(true)
    expect(notes(root)).toEqual([])
  })

  it('tanda hilang setelah isiannya dilengkapi', async () => {
    const root = form('<label><input required></label>')
    guideForm(root)
    const input = root.querySelector('input')!
    input.value = 'Budi'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await new Promise((resolve) => setTimeout(resolve))

    expect(notes(root)).toEqual([])
  })

  it('guideTo menandai isian data-field yang disebut saja', () => {
    const root = form('<label data-field="Provinsi"><select></select></label><label data-field="City"><input></label>')

    expect(guideTo(root, ['Provinsi'])).toBe(false)
    expect(notes(root)).toEqual(['Belum diisi'])
    expect(guideTo(root, [])).toBe(true)
  })
})
