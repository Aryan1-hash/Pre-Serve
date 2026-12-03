import { WifiOff } from 'lucide-react'
import { LIVE, useSync } from '../lib/backend'
import { useOnline } from '../lib/hooks'

/** Deck slide 18: basement Wi-Fi dead spots, so the app keeps working offline. */
export function OfflineBanner() {
  const online = useOnline()
  const state = useSync((s) => s.state)
  if (online && state !== 'offline') return null
  return (
    <div className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 pt-[max(8px,env(safe-area-inset-top))] text-xs font-medium text-white">
      <WifiOff size={14} /> {LIVE ? 'Shared demo is disconnected. Reconnect to send orders and see kitchen updates.' : 'Offline. The menu and pickup token are still available.'}
    </div>
  )
}
