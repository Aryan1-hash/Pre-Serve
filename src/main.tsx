import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import './index.css'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { useSync } from './lib/backend'
import { startSync } from './lib/sync'

registerSW({ immediate: true })
void startSync().catch(() => useSync.setState({ state: 'offline' }))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
