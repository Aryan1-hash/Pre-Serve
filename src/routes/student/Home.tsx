import { AlarmClock, ChevronRight, Clock3, Download, Footprints, MapPin, Search, Star, X } from 'lucide-react'
import { Link } from 'react-router'
import { useMemo, useState } from 'react'
import { AskAI } from '../../components/AskAI'
import { FlashDeals } from '../../components/FlashDeals'
import { ScrollRow } from '../../components/ScrollRow'
import { KindBadge, StatusPill } from '../../components/ui'
import { BUSY_TONE, useCanteenLive } from '../../lib/canteen'
import { useNow } from '../../lib/hooks'
import { campusById, canteenById, canteensOf, dishPhoto, walkMin } from '../../lib/seed'
import { etaOf, isActive, useApp } from '../../lib/store'
import { fmtTime } from '../../lib/time'
import type { Canteen, MenuItem } from '../../lib/types'
import { isIOS, useInstall } from '../../lib/ui'

export default function Home() {
  const user = useApp((s) => s.user)!
  const here = useApp((s) => s.here)
  const setHere = useApp((s) => s.setHere)
  const menu = useApp((s) => s.menu)
  const orders = useApp((s) => s.orders)
  const ops = useApp((s) => s.ops)
  const [q, setQ] = useState('')
  const t = useNow(5000)
  const campus = campusById(user.campusId)!

  const active = orders.filter((o) => o.userId === user.id && isActive(o)).sort((a, b) => a.slotStart - b.slotStart)
  const needle = q.trim().toLowerCase()

  const list = useMemo(() => {
    const cs = canteensOf(user.campusId).map((c) => {
      const dishes = menu.filter((m) => m.canteenId === c.id)
      const matches = needle ? dishes.filter((m) => m.name.toLowerCase().includes(needle)) : []
      const nameHit = !needle || `${c.name} ${c.kind} ${c.tags.join(' ')}`.toLowerCase().includes(needle)
      return { c, matches, show: nameHit || matches.length > 0, walk: here ? walkMin(c.campusId, here, c.blockId) : 99 }
    })
    return cs.filter((x) => x.show).sort((a, b) => a.walk - b.walk || a.c.name.localeCompare(b.c.name))
  }, [user.campusId, menu, needle, here])

  return (
    <div>
      <header className="px-5 pt-[max(18px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted">{greeting(t)},</p>
            <h1 className="font-display text-2xl font-extrabold">{user.name.split(' ')[0]} 👋</h1>
          </div>
          <Link to="/me" className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo font-display text-lg font-bold text-white">
            {user.name[0]}
          </Link>
        </div>
        <Link to="/me" className="mt-1 flex items-center gap-1 text-[13px] font-medium text-indigo">
          <MapPin size={13} /> <span className="truncate">{campus.name}</span>
        </Link>
      </header>

      <section className="mx-5 mt-4 overflow-hidden rounded-3xl bg-indigo p-4 text-white shadow-lift">
        <div className="flex items-center gap-2">
          <Footprints size={17} className="text-turmeric" />
          <p className="font-display text-lg font-bold">Where's your class right now?</p>
        </div>
        <p className="mt-0.5 text-[13px] text-indigo-100">Rooms change day to day. Pick your block and we'll sort canteens by walking time.</p>
        <ScrollRow className="-mx-4 mt-3 snap-x gap-2 px-4 [scroll-padding-inline:16px]" barClassName="mx-0">
          {campus.blocks.map((b) => (
            <button
              key={b.id}
              onClick={() => setHere(here === b.id ? null : b.id)}
              className={`tap shrink-0 snap-start rounded-2xl px-3.5 py-2 text-left ${here === b.id ? 'bg-turmeric text-ink' : 'bg-white/10 text-white'}`}
            >
              <span className="block text-sm font-bold">{b.name}</span>
              <span className={`block text-[11px] ${here === b.id ? 'text-ink/70' : 'text-indigo-100'}`}>{b.label}</span>
            </button>
          ))}
        </ScrollRow>
      </section>

      <div className="space-y-3 px-5 pt-3">
        {active.map((o) => {
          const c = canteenById(o.canteenId)
          return (
            <Link key={o.id} to={`/orders/${o.id}`} className="card tap flex items-center gap-3 p-3.5">
              <img src={dishPhoto(o.lines[0].dishId)} alt="" className="size-12 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-display font-bold">{o.token}</span>
                  <StatusPill status={o.status} />
                </div>
                <p className="truncate text-[13px] text-muted">
                  {o.status === 'ready' ? `Shelf ${o.shelf}` : `Pickup ${fmtTime(etaOf(o, ops))}`} · {c?.name}
                </p>
              </div>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          )
        })}
        <InstallBanner />
      </div>

      <AskAI />

      <FlashDeals />

      <div className="sticky top-0 z-20 bg-cream/95 px-5 pt-4 pb-2 backdrop-blur">
        <div className="relative">
          <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search canteens or dishes (dosa, biryani…)"
            aria-label="Search canteens or dishes"
            className="w-full rounded-2xl border border-line bg-paper py-3 pr-10 pl-10 text-base outline-none focus:border-indigo"
          />
          {q && (
            <button onClick={() => setQ('')} aria-label="Clear" className="absolute top-1/2 right-3 -translate-y-1/2 text-muted">
              <X size={17} />
            </button>
          )}
        </div>
      </div>

      <section className="px-5 pt-2 pb-6">
        <h2 className="mb-3 font-display text-lg font-bold">
          {needle ? `Canteens with “${q}”` : here ? 'Canteens near you' : `Canteens on campus (${list.length})`}
        </h2>
        <div className="space-y-4">
          {list.map(({ c, matches }) => (
            <CanteenCard key={c.id} c={c} t={t} matches={matches} />
          ))}
          {!list.length && <p className="py-10 text-center text-sm text-muted">No canteen serves that yet. Try “chai” or “dosa”.</p>}
        </div>
      </section>
    </div>
  )
}

function greeting(t: number) {
  const h = new Date(t).getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function CanteenCard({ c, t, matches }: { c: Canteen; t: number; matches: MenuItem[] }) {
  const live = useCanteenLive(c, t)
  return (
    <Link to={`/c/${c.id}`} className="card tap block overflow-hidden">
      <div className="relative h-40">
        <img src={dishPhoto(c.cover)} alt="" loading="lazy" className={`size-full object-cover ${live.open ? '' : 'grayscale-[60%]'}`} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${live.open ? 'bg-leaf text-white' : 'bg-ink/85 text-white'}`}
        >
          {live.label}
        </span>
        {live.walk !== null && (
          <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-paper/95 px-2.5 py-1 text-[11px] font-bold text-ink">
            <Footprints size={12} /> {live.walk} min walk
          </span>
        )}
        <div className="absolute right-3 bottom-3 left-3 text-white">
          <p className="flex items-center gap-2 font-display text-xl leading-tight font-bold">
            {c.name} <KindBadge kind={c.kind} />
          </p>
          <p className="text-xs text-white/85">
            {live.block.name} · {live.block.label}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3 px-3.5 py-3">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate text-[13px] text-muted">
            <Star size={13} className="shrink-0 fill-turmeric text-turmeric" /> <b className="text-ink">{c.rating.toFixed(1)}</b> · {c.tags.join(' · ')}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <MapPin size={11} className="shrink-0" /> {c.pickupPoint}
          </p>
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-leaf-50 px-2 py-0.5 text-[11px] font-bold text-leaf">
            <Clock3 size={11} /> Ready in {c.readyIn[0]}–{c.readyIn[1]} mins
          </span>
        </div>
        <div className="text-right">
          {live.nextSlot ? (
            <>
              <p className="text-[11px] text-muted">Next pickup</p>
              <p className="flex items-center justify-end gap-1.5 text-sm font-bold">
                <span className={`size-2 rounded-full ${BUSY_TONE[live.busy]}`} title={live.busy} />
                {fmtTime(live.nextSlot)}
              </p>
            </>
          ) : (
            <p className="text-xs font-semibold text-muted">No slots left today</p>
          )}
        </div>
      </div>
      {live.delayMin > 0 && (
        <p className="flex items-center gap-1.5 border-t border-line bg-turmeric-50 px-3.5 py-2 text-xs font-medium text-[#7a5200]">
          <AlarmClock size={13} /> Kitchen running ~{live.delayMin} min behind
        </p>
      )}
      {matches.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-t border-line px-3.5 py-2.5">
          {matches.map((m) => (
            <span key={m.id} className="flex shrink-0 items-center gap-1.5 rounded-full bg-cream py-1 pr-2.5 pl-1 text-xs font-semibold">
              <img src={dishPhoto(m.dishId)} alt="" className="size-6 rounded-full object-cover" /> {m.name} · ₹{m.price}
            </span>
          ))}
        </div>
      )}
    </Link>
  )
}

function InstallBanner() {
  const { evt, installed } = useInstall()
  const dismissed = useApp((s) => s.installDismissed)
  const dismiss = useApp((s) => s.dismissInstall)
  if (installed || dismissed || (!evt && !isIOS)) return null
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-indigo-100 bg-paper p-3">
      <img src="/pwa-64x64.png" alt="" className="size-10 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Add PreServe to your home screen</p>
        <p className="text-xs text-muted">{isIOS ? 'Tap Share, then “Add to Home Screen”' : 'Opens instantly, even on bad Wi-Fi'}</p>
      </div>
      {evt && (
        <button
          onClick={async () => {
            await evt.prompt()
            useInstall.setState({ evt: null })
          }}
          className="tap flex items-center gap-1 rounded-full bg-indigo px-3 py-1.5 text-xs font-bold text-white"
        >
          <Download size={13} /> Install
        </button>
      )}
      <button onClick={dismiss} aria-label="Dismiss" className="text-muted">
        <X size={16} />
      </button>
    </div>
  )
}
