import { Bell, Camera, ChefHat, ChevronRight, Download, LogOut, MapPin, ScanLine, Wallet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Sheet, Toggle } from '../../components/ui'
import { PHOTO_CREDITS } from '../../lib/photoCredits'
import { campusById, DISHES, MINUTES_SAVED_PER_ORDER } from '../../lib/seed'
import { useApp } from '../../lib/store'
import { inr, isIOS, toast, useInstall } from '../../lib/ui'
import { campusInitials, CampusList } from './Welcome'

export default function Me() {
  const user = useApp((s) => s.user)!
  const orders = useApp((s) => s.orders).filter((o) => o.userId === user.id)
  const signOut = useApp((s) => s.signOut)
  const setCampus = useApp((s) => s.setCampus)
  const { evt, installed } = useInstall()
  const [perm, setPerm] = useState(() => ('Notification' in window ? Notification.permission : 'denied'))
  const [sheet, setSheet] = useState<'campus' | 'credits' | null>(null)
  const campus = campusById(user.campusId)!

  const collected = orders.filter((o) => o.status === 'collected')
  const saved = collected.length * MINUTES_SAVED_PER_ORDER
  const avgHand = collected.length ? collected.reduce((a, o) => a + (o.handoverMs ?? 0), 0) / collected.length / 1000 : 0

  return (
    <div className="px-5 pt-[max(18px,env(safe-area-inset-top))]">
      <div className="flex items-center gap-4">
        <div className="grid size-16 shrink-0 place-items-center rounded-full bg-indigo font-display text-2xl font-bold text-white">{user.name[0]}</div>
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold">{user.name}</h1>
          <p className="text-sm text-muted">
            {user.regNo ? `Reg. no. ${user.regNo} · ${user.dept}` : 'Class demo profile'}
          </p>
        </div>
      </div>

      <button onClick={() => setSheet('campus')} className="card tap mt-4 flex w-full items-center gap-3 p-3.5 text-left">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 font-display font-bold text-indigo">{campusInitials(campus.name)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{campus.name}</span>
          <span className="flex items-center gap-1 text-xs text-muted">
            <MapPin size={11} /> {campus.city}
          </span>
        </span>
        <span className="text-xs font-semibold text-indigo">Change</span>
      </button>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat big={`${saved}m`} label="Time saved" accent />
        <Stat big={String(collected.length)} label="Meals picked up" />
        <Stat big={avgHand ? `${avgHand.toFixed(0)}s` : '–'} label="Avg. pickup" />
      </div>

      <div className="card mt-3 flex items-center gap-3 p-4">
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

      <section className="card mt-3 divide-y divide-line">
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
        <button onClick={() => setSheet('credits')} className="flex w-full items-center gap-3 p-4 text-left">
          <Camera size={20} className="text-indigo" />
          <div className="flex-1">
            <p className="text-sm font-semibold">Photo credits</p>
            <p className="text-xs text-muted">Food photos from Wikimedia Commons</p>
          </div>
          <ChevronRight size={18} className="text-muted" />
        </button>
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

      <Sheet open={sheet === 'campus'} onClose={() => setSheet(null)} title="Change campus">
        <p className="mb-3 text-sm text-muted">Switching clears your cart. Past orders stay in your history.</p>
        <CampusList
          value={user.campusId}
          onPick={(id) => {
            if (id !== user.campusId) {
              setCampus(id)
              toast('Campus changed', campusById(id)?.name, 'ok')
            }
            setSheet(null)
          }}
        />
      </Sheet>

      <Sheet open={sheet === 'credits'} onClose={() => setSheet(null)} title="Photo credits">
        <p className="mb-3 text-sm text-muted">Food photos are from Wikimedia Commons, used under their Creative Commons licenses. Tap any to see the original.</p>
        <ul className="divide-y divide-line text-sm">
          {Object.entries(PHOTO_CREDITS).map(([id, c]) => (
            <li key={id} className="py-2">
              <a href={c.page} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                <img src={`/food/${id}.webp`} alt="" className="size-10 rounded-lg object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{DISHES.find((d) => d.id === id)?.name ?? id}</span>
                  <span className="block truncate text-xs text-muted">
                    {c.author || 'Unknown'} · {c.license}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </Sheet>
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
