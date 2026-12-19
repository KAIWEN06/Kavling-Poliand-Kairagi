
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import pkg from './package.json'

/*
 * Mode 'web' membuat versi PWA yang disajikan poliland-web di alamat /app/.
 * Hasilnya masuk ke dist-web lalu disalin oleh scripts/publish-web.mjs.
 * Mode lain (APK, dev server) tetap memakai base '/' dan folder dist.
 */
export default defineConfig(({ mode }) => {
  const isWeb = mode === 'web'

  return {
  base: isWeb ? '/app/' : '/',
  build: isWeb ? { outDir: 'dist-web', emptyOutDir: true } : undefined,
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(pkg.version),
  },

  plugins: [
    vue(),
    tailwindcss(),
  ],

  resolve: {
    alias: {
      '@': fileURLToPath(
        new URL('./src', import.meta.url)
      ),
    },
  },
  }
})
