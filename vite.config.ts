import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url))

const port = loadEnv('development', process.cwd(), 'PORT').PORT ?? 8787

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // VITE_BASE=./ makes a build that can be hosted from any folder (used for the static demo).
  base: process.env.VITE_BASE ?? '/',
  resolve: { alias: { '@': at('./src'), '@shared': at('./shared') } },
  server: {
    port: 5173,
    // The browser only ever talks to our own backend; the AI key stays on the server.
    proxy: { '/api': { target: `http://localhost:${port}`, changeOrigin: false } },
  },
  build: {
    chunkSizeWarningLimit: 700,
    // Some hosts serve ".mjs" with the wrong type, which would stop the PDF viewer.
    rolldownOptions: { output: { assetFileNames: (a) => `assets/[name]-[hash]${a.names[0]?.endsWith('.mjs') ? '.js' : '[extname]'}` } },
  },
})
