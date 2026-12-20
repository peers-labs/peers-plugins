import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// The migrated Dashboard web console builds as a plugin-owned static surface.
// The source-repo UI authority Vite plugin remains a peers-social development
// gate and is intentionally not imported from this independent plugin tree.
const stationBase = process.env.PEERS_DASHBOARD_WEB_BASE ?? './';

export default defineConfig({
  plugins: [react()],
  base: stationBase,
  resolve: {
    // The local @peers-touch/ui link resolves React from peers-social's
    // workspace unless Vite/Vitest deduplicates it against this package.
    dedupe: ['react', 'react-dom'],
    alias: [
      // The migrated tree is built outside the peers-social pnpm workspace.
      // Keep the Lobe icon/UI pair aligned until this package publishes its
      // own locked dependency set.
      {
        find: /^@lobehub\/icons$/,
        replacement: fileURLToPath(new URL('./node_modules/@lobehub/icons/es/index.js', import.meta.url)),
      },
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  server: {
    port: 3211,
    strictPort: true,
    proxy: {
      '/dashboard/api': {
        target: process.env.PEERS_DASHBOARD_API_TARGET ?? 'http://127.0.0.1:18080',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
