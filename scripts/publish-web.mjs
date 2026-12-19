/*
 * Menerbitkan versi web (PWA) ke poliland-web.
 *   npm run build:web
 * 1) vue-tsc + vite build --mode web  -> dist-web
 * 2) cap nomor build ke sw.js agar browser pengguna tahu ada versi baru
 * 3) salin ke ../poliland-web/public/app (folder lama dihapus dulu)
 * Setelah itu commit dan push poliland-web; Vercel yang menayangkan.
 */
import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = resolve(root, 'dist-web')
const target = resolve(root, '..', 'poliland-web', 'public', 'app')
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

function run(args) {
  const r = spawnSync(npx, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' })
  if (r.status !== 0) {
    console.error(`\nGagal: npx ${args.join(' ')}`)
    process.exit(r.status ?? 1)
  }
}

run(['vue-tsc'])
run(['vite', 'build', '--mode', 'web'])

const swPath = resolve(dist, 'sw.js')
const buildId = new Date().toISOString().replace(/\D/g, '').slice(0, 14)
const sw = readFileSync(swPath, 'utf8')
if (!sw.includes('__BUILD_ID__')) {
  console.error('sw.js tidak memuat penanda __BUILD_ID__.')
  process.exit(1)
}
writeFileSync(swPath, sw.replace('__BUILD_ID__', buildId))

const indexHtml = readFileSync(resolve(dist, 'index.html'), 'utf8')
if (!indexHtml.includes('<base href="/app/"')) {
  console.error('index.html tidak memakai base /app/. Build web tidak valid.')
  process.exit(1)
}

if (!existsSync(resolve(root, '..', 'poliland-web'))) {
  console.error('Folder ../poliland-web tidak ditemukan.')
  process.exit(1)
}
rmSync(target, { recursive: true, force: true })
cpSync(dist, target, { recursive: true })
console.log(`\nSelesai: build ${buildId} disalin ke ${target}`)
console.log('Langkah berikut: commit dan push poliland-web.')
