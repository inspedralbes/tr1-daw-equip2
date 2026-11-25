import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // Escolta a totes les interfícies perquè sigui accessible des del contenidor Docker (HUG-02)
    host: true,
    port: 5173,
    strictPort: true,
    // Dins de Docker a Windows els canvis dels fitxers no arriben com a esdeveniments:
    // el contenidor posa VITE_POLLING=true i Vite comprova els fitxers cada 300 ms. Fora de Docker no fa res.
    watch: process.env.VITE_POLLING === 'true' ? { usePolling: true, interval: 300 } : undefined,
  },
})
