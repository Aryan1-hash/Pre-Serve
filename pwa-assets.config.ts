import { defineConfig, minimal2023Preset as preset } from '@vite-pwa/assets-generator/config'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: { ...preset.maskable, resizeOptions: { background: '#1F2C8F' } },
    apple: { ...preset.apple, resizeOptions: { background: '#1F2C8F' } },
  },
  images: ['public/logo.svg'],
})
