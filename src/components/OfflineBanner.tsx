import { WifiOff } from 'lucide-react'
import { useOnline } from '../lib/hooks'

/** Deck slide 18: basement Wi-Fi dead spots, so the app keeps working offline. */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div className="sticky top-0 z-40 flex items-center justify-center gap-2 bg-ink px-4 py-2 pt-[max(8px,env(safe-area-inset-top))] text-xs font-medium text-white">
      <WifiOff size={14} /> Offline. Menu and your token still work and will sync when you're back.
    </div>
  )
}
