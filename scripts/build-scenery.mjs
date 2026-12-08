/*
 * Merender lanskap denah (src/utils/siteplanScenery.ts) menjadi satu berkas WebP.
 * Dijalankan di komputer pengembang: `npm run scenery`. Butuh Chrome atau Edge.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const SIZE = 3072
const OUTPUT = 'src/assets/siteplan/scenery.webp'

const browser = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].find((path) => path && existsSync(path))

if (!browser) throw new Error('Chrome atau Edge tidak ditemukan. Isi CHROME_PATH.')

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
let markup
try {
  const scenery = await server.ssrLoadModule('/src/utils/siteplanScenery.ts')
  markup = scenery.buildSceneryMarkup()
} finally {
  await server.close()
}

const folder = mkdtempSync(join(tmpdir(), 'scenery-'))
try {
  const page = join(folder, 'render.html')
  const svg = Buffer.from(markup).toString('base64')
  writeFileSync(
    page,
    `<!doctype html><body><script>
      const image = new Image()
      image.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = ${SIZE}
        canvas.getContext('2d').drawImage(image, 0, 0, ${SIZE}, ${SIZE})
        document.body.textContent = canvas.toDataURL('image/webp', 0.8)
      }
      image.src = 'data:image/svg+xml;base64,${svg}'
    </script></body>`
  )

  const dom = execFileSync(
    browser,
    [
      '--headless=new',
      '--disable-gpu',
      `--user-data-dir=${join(folder, 'profile')}`,
      '--virtual-time-budget=60000',
      '--dump-dom',
      pathToFileURL(page).href
    ],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
  )

  const data = dom.match(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/)
  if (!data) throw new Error('Browser tidak menghasilkan gambar.')
  const bytes = Buffer.from(data[1], 'base64')
  writeFileSync(OUTPUT, bytes)
  console.log(`${OUTPUT}: ${SIZE}x${SIZE}, ${Math.round(bytes.length / 1024)} KB`)
} finally {
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
