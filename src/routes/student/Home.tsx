import { AnimatePresence, motion } from 'motion/react'
import { AlarmClock, ArrowRight, ChevronRight, Clock3, Download, Flame, Search, Timer, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, ItemArt, QtyStepper, StatusPill, VegDot } from '../../components/ui'
import { useNow } from '../../lib/hooks'
import { CATEGORIES } from '../../lib/seed'
import { etaOf, isActive, slotLoad, useApp } from '../../lib/store'
import { breaksFrom, fmtShort, fmtTime, MIN, openSlots, orderableBreaks, relMin } from '../../lib/time'
import type { Category, MenuItem } from '../../lib/types'
import { inr, isIOS, useInstall } from '../../lib/ui'

export default function Home() {
  const user = useApp((s) => s.user)!
  const menu = useApp((s) => s.menu)
  const cart = useApp((s) => s.cart)
  const settings = useApp((s) => s.settings)
  const orders = useApp((s) => s.orders)
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const t = useNow(5000)

  const active = orders.filter((o) => o.userId === user.id && isActive(o)).sort((a, b) => a.slotStart - b.slotStart)
  const items = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return menu.filter(
      (m) => (cat === 'all' || m.category === cat) && (!needle || `${m.name} ${m.desc}`.toLowerCase().includes(needle)),
    )
  }, [menu, cat, q])
  const popular = menu.filter((m) => m.popular && m.stock > 0)
  const count = cart.reduce((a, c) => a + c.qty, 0)
  const total = cart.reduce((a, c) => a + c.qty * (menu.find((m) => m.id === c.itemId)?.price ?? 0), 0)

  return (
    <div>
      <header className="px-5 pt-[max(18px,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-muted">{greeting(t)},</p>
            <h1 className="font-display text-2xl font-extrabold">{user.name.split(' ')[0]} 👋</h1>
          </div>
          <Link to="/me" className="grid size-11 place-items-center rounded-full bg-indigo font-display text-lg font-bold text-white">
            {user.name[0]}
          </Link>
        </div>
        <BreakCard t={t} />
      </header>

      <div className="space-y-3 px-5 pt-3">
        {settings.delayMin > 0 && (
          <div className="flex items-start gap-3 rounded-2xl bg-turmeric-50 px-4 py-3 text-sm">
            <AlarmClock size={18} className="mt-0.5 shrink-0 text-[#9a6700]" />
            <p>
              <b>Kitchen is running ~{settings.delayMin} min behind.</b> Pickup times shown already include the delay.
            </p>
          </div>
        )}
        {active.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card tap flex items-center gap-3 p-3.5">
            <div className="grid size-12 place-items-center rounded-xl bg-indigo font-display text-[13px] font-bold text-white">
              {o.status === 'ready' ? o.shelf : '⏳'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold">{o.token}</span>
                <StatusPill status={o.status} />
              </div>
              <p className="truncate text-[13px] text-muted">
                {o.status === 'ready' ? `On shelf ${o.shelf}. Show your QR` : `Pickup ${fmtTime(etaOf(o, settings))}`} ·{' '}
                {o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}
              </p>
            </div>
            <ChevronRight size={18} className="text-muted" />
          </Link>
        ))}
        <InstallBanner />
      </div>

      <div className="sticky top-0 z-20 bg-cream/95 px-5 pt-4 pb-2 backdrop-blur">
        <div className="relative">
          <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search dosa, chai, maggi…"
            aria-label="Search menu"
            className="w-full rounded-2xl border border-line bg-paper py-3 pr-10 pl-10 text-base outline-none focus:border-indigo"
          />
          {q && (
            <button onClick={() => setQ('')} aria-label="Clear" className="absolute top-1/2 right-3 -translate-y-1/2 text-muted">
              <X size={17} />
            </button>
          )}
        </div>
        <div className="no-scrollbar -mx-5 mt-3 flex gap-2 overflow-x-auto px-5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`tap shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${
                cat === c.id ? 'bg-ink text-white' : 'bg-paper text-ink ring-1 ring-line'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {cat === 'all' && !q && (
        <section className="pt-3">
          <h2 className="flex items-center gap-1.5 px-5 font-display text-lg font-bold">
            <Flame size={18} className="text-chili" /> Popular this week
          </h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto px-5 pt-3 pb-1">
            {popular.map((m) => (
              <PopularCard key={m.id} item={m} />
            ))}
          </div>
        </section>
      )}

      <section className="px-5 pt-5">
        <h2 className="mb-3 font-display text-lg font-bold">
          {q ? `Results for “${q}”` : cat === 'all' ? 'Full menu' : CATEGORIES.find((c) => c.id === cat)?.label}
        </h2>
        <div className="space-y-3">
          {items.map((m) => (
            <ItemRow key={m.id} item={m} />
          ))}
          {!items.length && <p className="py-10 text-center text-sm text-muted">Nothing matches. Try “roll” or “chai”.</p>}
        </div>
        <p className="py-6 text-center text-xs text-muted">Stock updates live from the kitchen.</p>
      </section>

      <AnimatePresence>
        {count > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md px-4 lg:absolute"
          >
            <button
              onClick={() => nav('/checkout')}
              className="tap flex w-full items-center justify-between rounded-2xl bg-indigo px-5 py-3.5 text-white shadow-lift"
            >
              <span className="text-left">
                <span className="block text-xs opacity-80">
                  {count} item{count > 1 ? 's' : ''} · {inr(total)}
                </span>
                <span className="font-semibold">Choose pickup slot</span>
              </span>
              <ArrowRight />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function greeting(t: number) {
  const h = new Date(t).getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function BreakCard({ t }: { t: number }) {
  const user = useApp((s) => s.user)!
  const settings = useApp((s) => s.settings)
  const orders = useApp((s) => s.orders)
  const br = breaksFrom(t)[0]
  const ob = orderableBreaks(t, settings.leadMin, settings.slotMinutes)[0]
  const inBreak = br && t >= br.start
  const len = br ? (br.end - br.start) / MIN : 0
  const eat = Math.max(0, len - 2 * user.walkMin - 1)
  const same = !!ob && !!br && ob.start === br.start

  let rec: number | undefined
  if (ob) {
    const slots = openSlots(ob, t, settings.leadMin, settings.slotMinutes)
    rec =
      slots.find((s) => s >= ob.start + user.walkMin * MIN && slotLoad(orders, s) < settings.slotCap) ??
      slots.find((s) => slotLoad(orders, s) < settings.slotCap)
  }

  return (
    <div className="relative mt-4 overflow-hidden rounded-3xl bg-indigo p-5 text-white shadow-lift">
      <div className="absolute -top-10 -right-10 size-40 rounded-full bg-turmeric/25" />
      <div className="absolute -right-4 -bottom-16 size-32 rounded-full bg-white/5" />
      <div className="relative">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-100 uppercase">
          <Clock3 size={14} /> {inBreak ? 'On break now' : 'Next break'}
        </div>
        <p className="mt-1 font-display text-2xl font-bold">
          {br?.label} · {br && `${fmtShort(br.start)}–${fmtTime(br.end)}`}
        </p>
        <p className="text-sm text-indigo-100">
          {inBreak ? `Ends in ${relMin(br.end - t)}` : `Bell rings in ${relMin(br.start - t)}`}
        </p>

        {rec && ob ? (
          <div className="mt-4 rounded-2xl bg-white/10 p-3 backdrop-blur">
            <p className="text-sm">
              {!same && <span className="text-indigo-100">Too late for this one. </span>}
              Order by <b className="text-turmeric">{fmtTime(rec - settings.leadMin * MIN)}</b> to grab it at{' '}
              <b className="text-turmeric">{fmtTime(rec)}</b>
              {!same && <> ({ob.label.toLowerCase()})</>}
            </p>
            {!inBreak && same && (
              <div className="mt-3 flex h-2 overflow-hidden rounded-full text-[0px]">
                <span className="bg-white/40" style={{ flex: user.walkMin }} title="Walk" />
                <span className="bg-turmeric" style={{ flex: 1 }} title="Grab" />
                <span className="bg-leaf" style={{ flex: eat }} title="Eat" />
                <span className="bg-white/40" style={{ flex: user.walkMin }} title="Walk back" />
              </div>
            )}
            {!inBreak && same && (
              <p className="mt-1.5 text-[11px] text-indigo-100">
                {user.walkMin}m walk · 10s grab · <b className="text-white">{eat} min to actually eat</b> · walk back
              </p>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-indigo-100">No pickup slots open right now.</p>
        )}
      </div>
    </div>
  )
}

function ItemRow({ item }: { item: MenuItem }) {
  const qty = useApp((s) => s.cart.find((c) => c.itemId === item.id)?.qty ?? 0)
  const add = useApp((s) => s.addToCart)
  const out = item.stock <= 0
  return (
    <div className={`card flex gap-3.5 p-3 ${out ? 'opacity-55' : ''}`}>
      <ItemArt item={item} size={76} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5">
          <VegDot veg={item.veg} />
          <h3 className="truncate font-semibold">{item.name}</h3>
        </div>
        <p className="line-clamp-1 text-[13px] text-muted">{item.desc}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone="info">
            <Timer size={11} /> {item.prepMin} min
          </Badge>
          {out ? (
            <Badge tone="bad">Sold out</Badge>
          ) : item.stock <= 5 ? (
            <Badge tone="warn">Only {item.stock} left</Badge>
          ) : null}
          {item.bestFresh && !out && <Badge tone="ok">Best fresh</Badge>}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-display text-lg font-bold">{inr(item.price)}</span>
          {out ? (
            <span className="text-xs font-medium text-muted">Back tomorrow</span>
          ) : qty ? (
            <QtyStepper qty={qty} max={item.stock} onChange={(d) => add(item.id, d)} />
          ) : (
            <button
              onClick={() => add(item.id, 1)}
              className="tap rounded-full border-2 border-indigo px-5 py-1.5 text-sm font-bold text-indigo"
            >
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function PopularCard({ item }: { item: MenuItem }) {
  const qty = useApp((s) => s.cart.find((c) => c.itemId === item.id)?.qty ?? 0)
  const add = useApp((s) => s.addToCart)
  return (
    <div className="card flex w-36 shrink-0 flex-col p-3">
      <ItemArt item={item} size={112} />
      <p className="mt-2 truncate text-sm font-semibold">{item.name}</p>
      <div className="mt-1 flex items-center justify-between">
        <span className="font-display font-bold">{inr(item.price)}</span>
        <button
          onClick={() => add(item.id, 1)}
          aria-label={`Add ${item.name}`}
          className="tap grid size-8 place-items-center rounded-full bg-indigo text-sm font-bold text-white"
        >
          {qty || '+'}
        </button>
      </div>
    </div>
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
