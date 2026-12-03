import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png', 'img/*.webp'],
      manifest: {
        id: '/',
        name: 'PreServe: Pre-order. Pick up. Save your break.',
        short_name: 'PreServe',
        description:
          'Pre-order campus canteen food for your exact break slot, pay upfront, and grab it from the shelf in seconds.',
        lang: 'en-IN',
        theme_color: '#1F2C8F',
        background_color: '#FBF7EF',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        categories: ['food', 'education', 'productivity'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'My orders', url: '/orders', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Kitchen view', url: '/kitchen', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Pickup counter', url: '/counter', icons: [{ src: 'pwa-192x192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webp,woff2}'],
        // Only precache Latin font subsets; others load on demand.
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
