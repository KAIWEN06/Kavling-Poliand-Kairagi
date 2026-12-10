// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { createRouter, createWebHistory } from 'vue-router'
import { useBackTo } from '@/composables/useSmartBack'

const page = { template: '<div />' }

async function setup() {
  window.history.replaceState(null, '', '/')
  const router = createRouter({
    history: createWebHistory(),
    routes: ['/', '/menu', '/konten'].map((path) => ({ path, component: page })),
  })
  await router.push('/menu')
  let backTo!: ReturnType<typeof useBackTo>
  mount(defineComponent({ setup() { backTo = useBackTo(); return () => null } }), { global: { plugins: [router] } })

  /** Tunggu popstate jsdom selesai, apa pun jumlah langkahnya. */
  const settle = async () => { await new Promise((done) => setTimeout(done, 30)); await flushPromises() }
  const go = async (action: () => void) => { action(); await settle() }
  return { router, backTo, go }
}

describe('useBackTo', () => {
  it('mundur, bukan menambah riwayat, bila halaman sebelumnya memang tujuannya', async () => {
    const { router, backTo, go } = await setup()
    await router.push('/konten')
    await router.push('/konten?tab=gallery')

    await go(() => backTo('/konten'))
    expect(router.currentRoute.value.fullPath).toBe('/konten')

    // Dulu di sini kembali ke Galeri lagi, dan seterusnya berputar.
    await go(() => router.back())
    expect(router.currentRoute.value.fullPath).toBe('/menu')
  })

  it('mengganti entri bila halaman sebelumnya bukan tujuannya', async () => {
    const { router, backTo, go } = await setup()
    await router.push('/konten?tab=gallery')

    await go(() => backTo('/konten'))
    expect(router.currentRoute.value.fullPath).toBe('/konten')

    await go(() => router.back())
    expect(router.currentRoute.value.fullPath).toBe('/menu')
  })
})

/* Penjaga: tombol "kembali" tidak boleh memakai router.push (penyebab bug berputar). */
describe('tombol kembali di src/', () => {
  const sources = (readdirSync('src', { recursive: true }) as string[])
    .filter((file) => /\.(vue|ts)$/.test(file))
    .map((file) => join('src', file))
  const patterns = [
    // fungsi bernama back…, …Back, leave…, showOverview yang berisi push
    /function (?:back\w*|\w+Back|leave\w*|showOverview)\s*\([^)]*\)[^{]*\{[^}]*\.push\(/,
    // elemen ber-class "back…" yang langsung memanggil push
    /class="[^"]*\bback\b[^"]*"[^<>]*@click="[^"]*\.push\(/,
    // fungsi panah ke Beranda atau "kembali" yang memakai push
    /const (?:back\w*|\w+Back|goTo\w*Home|leave\w*)\s*=\s*\([^)]*\)\s*=>\s*\{?[^}\n]*\.push\(/,
    // tautan "Kembali" tanpa atribut replace
    /<RouterLink(?![^>]*\breplace\b)[^>]*>\s*Kembali/,
  ]

  it('tidak ada yang memakai push', () => {
    const offenders = sources.filter((file) => {
      const text = readFileSync(file, 'utf8')
      return patterns.some((pattern) => pattern.test(text))
    })
    expect(offenders).toEqual([])
  })
})
