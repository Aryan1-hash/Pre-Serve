import { Bell, CalendarClock, ChefHat, Download, LogOut, ScanLine, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Toggle } from '../../components/ui'
import { useNow } from '../../lib/hooks'
import { MINUTES_SAVED_PER_ORDER, TIMETABLE } from '../../lib/seed'
import { useApp } from '../../lib/store'
import { inr, isIOS, toast, useInstall } from '../../lib/ui'

export default function Me() {
  const user = useApp((s) => s.user)!
  const orders = useApp((s) => s.orders).filter((o) => o.userId === user.id)
  const signOut = useApp((s) => s.signOut)
  const { evt, installed } = useInstall()
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'denied'))
  useNow(60_000)

  const collected = orders.filter((o) => o.status === 'collected')
  const saved = collected.length * MINUTES_SAVED_PER_ORDER
  const avgHand = collected.length ? collected.reduce((a, o) => a + (o.handoverMs ?? 0), 0) / collected.length / 1000 : 0

  return (
    <div className="px-5 pt-[max(18px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-4">
        <div className="grid size-16 place-items-center rounded-full bg-indigo font-display text-2xl font-bold text-white">{user.name[0]}</div>
        <div>
          <h1 className="font-display text-2xl font-extrabold">{user.name}</h1>
          <p className="text-sm text-muted">
            {user.roll} · {user.dept}
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <Stat big={`${saved}m`} label="Time saved" accent />
        <Stat big={String(collected.length)} label="Meals picked up" />
        <Stat big={avgHand ? `${avgHand.toFixed(0)}s` : '–'} label="Avg. pickup" />
      </div>

      <div className="card mt-4 flex items-center gap-3 p-4">
        <Wallet className="text-indigo" />
        <div className="flex-1">
          <p className="text-sm text-muted">Campus wallet</p>
          <p className="font-display text-xl font-bold">{inr(user.wallet)}</p>
        </div>
        <button
          onClick={() => {
            useApp.setState({ user: { ...user, wallet: user.wallet + 200 } })
            toast('₹200 added', 'Mock top-up. Razorpay in the real app.', 'ok')
          }}
          className="tap rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo"
        >
          + ₹200
        </button>
      </div>

      <section className="card mt-4 divide-y divide-line">
        <div className="flex items-center gap-3 p-4">
          <Bell size={20} className="text-indigo" />
          <div className="flex-1">
            <p className="text-sm font-semibold">“Food is ready” alerts</p>
            <p className="text-xs text-muted">{perm === 'denied' ? 'Blocked in browser settings' : 'Buzzes you when your order hits the shelf'}</p>
          </div>
          <Toggle
            on={perm === 'granted'}
            label="Notifications"
            onChange={async () => {
              if (!('Notification' in window)) return toast('Not supported here', isIOS ? 'Add to Home Screen first (iOS 16.4+).' : undefined, 'warn')
              setPerm(await Notification.requestPermission())
            }}
          />
        </div>
        {!installed && (
          <button
            onClick={async () => {
              if (evt) {
                await evt.prompt()
                useInstall.setState({ evt: null })
              } else toast('Install PreServe', isIOS ? 'Tap Share, then “Add to Home Screen”.' : 'Use your browser menu → “Install app”.')
            }}
            className="flex w-full items-center gap-3 p-4 text-left"
          >
            <Download size={20} className="text-indigo" />
            <div className="flex-1">
              <p className="text-sm font-semibold">Install the app</p>
              <p className="text-xs text-muted">Home-screen icon, works offline</p>
            </div>
          </button>
        )}
      </section>

      <section className="card mt-4 p-4">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <CalendarClock size={18} className="text-indigo" /> Your break timetable
        </h2>
        {TIMETABLE.map((b) => (
          <div key={b.label} className="flex justify-between border-t border-line py-2 text-sm first-of-type:border-0">
            <span>{b.label}</span>
            <span className="font-medium tabular-nums">
              {b.start}–{b.end}
            </span>
          </div>
        ))}
        <p className="mt-1 text-xs text-muted">Mock data. The real app would sync this from the college ERP.</p>
      </section>

      <section className="mt-4">
        <h2 className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">Staff views (demo)</h2>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/kitchen" className="card tap flex items-center gap-2 p-4 text-sm font-semibold">
            <ChefHat size={18} className="text-indigo" /> Kitchen
          </Link>
          <Link to="/counter" className="card tap flex items-center gap-2 p-4 text-sm font-semibold">
            <ScanLine size={18} className="text-indigo" /> Pickup counter
          </Link>
        </div>
      </section>

      <button onClick={signOut} className="tap mt-6 mb-4 flex w-full items-center justify-center gap-2 py-3 text-sm font-semibold text-chili">
        <LogOut size={16} /> Sign out
      </button>
    </div>
  )
}

function Stat({ big, label, accent }: { big: string; label: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl p-3 ${accent ? 'bg-turmeric text-ink' : 'card'}`}>
      <p className="font-display text-2xl font-extrabold">{big}</p>
      <p className="text-[11px] leading-tight font-medium opacity-80">{label}</p>
    </div>
  )
}
