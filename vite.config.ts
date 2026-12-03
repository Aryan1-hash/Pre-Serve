import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Serves /api/ask during `npm run dev` (Vercel runs api/ask.ts in production). */
function geminiDevApi(): Plugin {
  return {
    name: 'gemini-dev-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [path, fn] of [['/api/ask', 'askGemini'], ['/api/assist', 'assistOrder']] as const)
        server.middlewares.use(path, async (req, res) => {
          let raw = ''
          for await (const chunk of req) raw += chunk
          const mod = await server.ssrLoadModule('/api/_gemini.ts')
          if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL
          const r = await mod[fn](raw ? JSON.parse(raw) : {}, env.GEMINI_API_KEY)
          res.statusCode = r.status
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify(r.json))
        })
    },
  }
}

export default defineConfig({
  build: { chunkSizeWarningLimit: 700 },
  plugins: [
    geminiDevApi(),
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
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
