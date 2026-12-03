import type { ReactNode } from 'react'
import { ReceiptText, Store, UserRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { GeminiAssistant } from '../../components/GeminiAssistant'
import { useChange } from '../../lib/hooks'
import { canteenById } from '../../lib/seed'
import { isActive, useApp } from '../../lib/store'
import { notify, ping, toast } from '../../lib/ui'

export default function StudentLayout() {
  const { pathname } = useLocation()
  const userId = useApp((s) => s.user?.id)
  const sig = useApp((s) =>
    s.orders
      .filter((o) => o.userId === userId)
      .map((o) => `${o.id}:${o.status}:${o.token}:${o.shelf ?? ''}:${o.canteenId}`)
      .join('|'),
  )
  const campusId = useApp((s) => s.user?.campusId)
  const dealSig = useApp((s) =>
    s.deals
      .filter((d) => d.status !== 'expired' && canteenById(d.canteenId)?.campusId === campusId)
      .map((d) => `${d.id}:${d.sellerId === userId ? 'me' : 'other'}:${d.qty - d.left}`)
      .join('|'),
  )
  const activeCount = useApp((s) => s.orders.filter((o) => o.userId === userId && isActive(o)).length)

  // Watch my orders → in-app toast + system notification on key transitions.
  useChange(sig, (prev, next) => {
    const before = new Map(prev.split('|').filter(Boolean).map((x) => [x.split(':')[0], x.split(':')[1]]))
    for (const row of next.split('|').filter(Boolean)) {
      const [id, status, token, shelf, cid] = row.split(':')
      const where = canteenById(cid)?.name ?? 'the canteen'
      const was = before.get(id)
      if (!was || was === status) continue
      if (status === 'preparing') toast(`${token} is being prepared`, 'The kitchen started cooking for your slot.')
      if (status === 'ready') {
        ping('ready')
        toast(`${token} is ready on shelf ${shelf}`, `At ${where}. Show your QR at the counter. Kept warm for 10 min.`, 'ok')
        void notify(`Your food is ready · ${token}`, `Shelf ${shelf} at ${where}. Kept warm for 10 minutes.`, id)
      }
      if (status === 'forfeited') toast(`${token} wasn't collected`, 'It was released after the 15-minute hold.', 'bad')
    }
  })

  // New flash deals from other students, and rescues of my own cancelled food.
  useChange(dealSig, (prev, next) => {
    const before = new Map(prev.split('|').filter(Boolean).map((x) => [x.split(':')[0], Number(x.split(':')[2])]))
    const deals = useApp.getState().deals
    const fresh: string[] = []
    for (const row of next.split('|').filter(Boolean)) {
      const [id, who, sold] = row.split(':')
      const d = deals.find((x) => x.id === id)
      if (!d) continue
      const was = before.get(id)
      if (was === undefined && who === 'other' && d.status === 'live') fresh.push(id)
      else if (was !== undefined && who === 'me' && Number(sold) > was) toast(`Someone rescued your ${d.name}`, 'Nothing went to waste.', 'ok')
    }
    if (fresh.length) {
      const first = deals.find((x) => x.id === fresh[0])!
      ping('new')
      toast(
        `Flash deal: ${first.name}${fresh.length > 1 ? ` + ${fresh.length - 1} more` : ''} at 50% off`,
        `${canteenById(first.canteenId)?.name}. Someone cancelled, first to grab it wins.`,
        'warn',
      )
    }
  })

  const hideNav = pathname === '/checkout'
  return (
    <div className="paper-bg min-h-dvh lg:py-6">
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col bg-cream lg:min-h-[calc(100dvh-48px)] lg:overflow-hidden lg:rounded-[2rem] lg:border lg:border-line lg:shadow-2xl">
        <main className={`flex-1 ${hideNav ? '' : 'pb-[calc(76px+env(safe-area-inset-bottom))]'}`}>
          <Outlet />
          <GeminiAssistant />
        </main>
        {!hideNav && (
          <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-paper/95 pb-safe backdrop-blur lg:absolute">
            <div className="grid grid-cols-3">
              <Tab to="/" icon={<Store size={21} />} label="Canteens" />
              <Tab to="/orders" icon={<ReceiptText size={21} />} label="Orders" badge={activeCount} />
              <Tab to="/me" icon={<UserRound size={21} />} label="Me" />
            </div>
          </nav>
        )}
      </div>
    </div>
  )
}

function Tab({ to, icon, label, badge }: { to: string; icon: ReactNode; label: string; badge?: number }) {
  const { pathname } = useLocation()
  const inCanteen = to === '/' && pathname.startsWith('/c/')
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
          isActive || inCanteen ? 'text-indigo' : 'text-muted'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span className={`grid h-7 w-12 place-items-center rounded-full transition ${isActive || inCanteen ? 'bg-indigo-50' : ''}`}>{icon}</span>
          {label}
          {!!badge && (
            <span className="absolute top-2 left-1/2 ml-2 grid min-w-4 place-items-center rounded-full bg-turmeric px-1 text-[10px] font-bold text-ink">
              {badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}
