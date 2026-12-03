import { AnimatePresence, motion } from 'motion/react'
import { AlarmClock, ArrowLeft, ArrowRight, Clock3, Flame, Footprints, MapPin, Star, Timer } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Badge, DishPhoto, KindBadge, QtyStepper, Sheet, VegDot } from '../../components/ui'
import { BUSY_TONE, useCanteenLive } from '../../lib/canteen'
import { useNow } from '../../lib/hooks'
import { canteenById, CATEGORY_LABEL, dishPhoto } from '../../lib/seed'
import { useApp } from '../../lib/store'
import { fmtTime } from '../../lib/time'
import type { Category, MenuItem } from '../../lib/types'
import { inr } from '../../lib/ui'

export default function CanteenPage() {
  const { id } = useParams()
  const c = canteenById(id)
  const user = useApp((s) => s.user)!
  if (!c || c.campusId !== user.campusId) return <Navigate to="/" replace />
  return <CanteenView key={c.id} id={c.id} />
}

function CanteenView({ id }: { id: string }) {
  const c = canteenById(id)!
  const nav = useNavigate()
  const t = useNow(5000)
  const live = useCanteenLive(c, t)
  const allMenu = useApp((s) => s.menu)
  const cart = useApp((s) => s.cart)
  const cartCanteenId = useApp((s) => s.cartCanteenId)
  const replaceCartWith = useApp((s) => s.replaceCartWith)
  const [cat, setCat] = useState<Category | 'all'>('all')
  const [conflict, setConflict] = useState<string | null>(null)

  const menu = useMemo(() => allMenu.filter((m) => m.canteenId === id), [allMenu, id])
  const cats = [...new Set(menu.map((m) => m.category))]
  const items = menu.filter((m) => cat === 'all' || m.category === cat)
  const mine = cartCanteenId === id
  const count = mine ? cart.reduce((a, x) => a + x.qty, 0) : 0
  const total = mine ? cart.reduce((a, x) => a + x.qty * (menu.find((m) => m.id === x.itemId)?.price ?? 0), 0) : 0
  const other = cartCanteenId && !mine ? canteenById(cartCanteenId) : undefined

  return (
    <div className="pb-6">
      <div className="relative h-56">
        <img src={dishPhoto(c.cover)} alt="" className="size-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
        <button
          onClick={() => (history.length > 1 ? nav(-1) : nav('/'))}
          aria-label="Back"
          className="tap absolute top-[max(12px,env(safe-area-inset-top))] left-3 grid size-10 place-items-center rounded-full bg-paper/90 text-ink"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="absolute right-5 bottom-4 left-5 text-white">
          <p className="text-xs font-semibold text-white/80">
            {live.block.name} · {live.block.label}
          </p>
          <h1 className="flex items-center gap-2 font-display text-3xl leading-tight font-extrabold">
            {c.name} <KindBadge kind={c.kind} className="text-[11px]" />
          </h1>
          <p className="text-sm text-white/85">{c.tagline}</p>
        </div>
      </div>

      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pt-3">
        <InfoChip>
          <Star size={13} className="fill-turmeric text-turmeric" /> {c.rating.toFixed(1)}
        </InfoChip>
        <InfoChip tone={live.open ? 'ok' : 'muted'}>
          <Clock3 size={13} /> {live.label}
        </InfoChip>
        <InfoChip tone="ok">
          <Timer size={13} /> Ready in {c.readyIn[0]}–{c.readyIn[1]} mins
        </InfoChip>
        <InfoChip>
          <MapPin size={13} /> {c.pickupPoint}
        </InfoChip>
        {live.walk !== null && (
          <InfoChip>
            <Footprints size={13} /> {live.walk} min walk
          </InfoChip>
        )}
        {live.nextSlot && (
          <InfoChip>
            <span className={`size-2 rounded-full ${BUSY_TONE[live.busy]}`} /> {live.busy} · next {fmtTime(live.nextSlot)}
          </InfoChip>
        )}
      </div>

      {live.delayMin > 0 && (
        <p className="mx-5 mt-3 flex items-center gap-2 rounded-2xl bg-turmeric-50 px-4 py-2.5 text-[13px] text-[#7a5200]">
          <AlarmClock size={15} /> Kitchen is running ~{live.delayMin} min behind. Slots already account for it.
        </p>
      )}
      {other && (
        <p className="mx-5 mt-3 rounded-2xl bg-indigo-50 px-4 py-2.5 text-[13px] text-indigo">
          Your cart has items from <b>{other.name}</b>. One order = one canteen.
        </p>
      )}

      <div className="sticky top-0 z-20 mt-2 bg-cream/95 px-5 pt-2 pb-2 backdrop-blur">
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {(['all', ...cats] as const).map((k) => (
            <button
              key={k}
              onClick={() => setCat(k)}
              className={`tap shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${cat === k ? 'bg-ink text-white' : 'bg-paper text-ink ring-1 ring-line'}`}
            >
              {k === 'all' ? `All (${menu.length})` : CATEGORY_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 px-5 pt-2">
        {items.map((m) => (
          <ItemRow key={m.id} item={m} onConflict={() => setConflict(m.id)} />
        ))}
        <p className="pt-3 text-center text-xs text-muted">Stock updates live from the kitchen.</p>
      </div>

      <AnimatePresence>
        {count > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md px-4 lg:absolute"
          >
            <button onClick={() => nav('/checkout')} className="tap flex w-full items-center justify-between rounded-2xl bg-indigo px-5 py-3.5 text-white shadow-lift">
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

      <Sheet open={!!conflict} onClose={() => setConflict(null)} title="Start a new cart?">
        <p className="text-sm text-muted">
          Your cart has items from <b className="text-ink">{other?.name}</b>. Each order is picked up from one canteen's shelf, so we'll clear that cart.
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => setConflict(null)} className="tap rounded-2xl border border-line py-3 font-semibold">
            Keep old cart
          </button>
          <button
            onClick={() => {
              if (conflict) replaceCartWith(conflict)
              setConflict(null)
            }}
            className="tap rounded-2xl bg-indigo py-3 font-semibold text-white"
          >
            Start new
          </button>
        </div>
        {other && (
          <Link to={`/c/${other.id}`} onClick={() => setConflict(null)} className="mt-3 block text-center text-sm font-semibold text-indigo">
            Go back to {other.name}
          </Link>
        )}
      </Sheet>
    </div>
  )
}

function InfoChip({ children, tone }: { children: React.ReactNode; tone?: 'ok' | 'muted' }) {
  return (
    <span
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
        tone === 'ok' ? 'bg-leaf-50 text-leaf' : tone === 'muted' ? 'bg-line text-muted' : 'bg-paper ring-1 ring-line'
      }`}
    >
      {children}
    </span>
  )
}

function ItemRow({ item, onConflict }: { item: MenuItem; onConflict: () => void }) {
  const qty = useApp((s) => (s.cartCanteenId === item.canteenId ? (s.cart.find((c) => c.itemId === item.id)?.qty ?? 0) : 0))
  const add = useApp((s) => s.addToCart)
  const out = item.stock <= 0
  const tryAdd = (d: number) => {
    if (!add(item.id, d)) onConflict()
  }
  return (
    <div className={`card flex gap-3.5 p-3 ${out ? 'opacity-55' : ''}`}>
      <DishPhoto dishId={item.dishId} size={96} className={out ? 'grayscale' : ''} />
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-1.5">
          <VegDot veg={item.veg} />
          <h3 className="truncate font-semibold">{item.name}</h3>
        </div>
        <p className="line-clamp-2 text-[13px] leading-snug text-muted">{item.desc}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone="info">
            <Timer size={11} /> {item.prepMin} min
          </Badge>
          {out ? <Badge tone="bad">Sold out</Badge> : item.stock <= 5 ? <Badge tone="warn">Only {item.stock} left</Badge> : null}
          {item.popular && !out && (
            <Badge tone="warn">
              <Flame size={11} /> Popular
            </Badge>
          )}
          {item.bestFresh && !out && <Badge tone="ok">Best fresh</Badge>}
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="font-display text-lg font-bold">{inr(item.price)}</span>
          {out ? (
            <span className="text-xs font-medium text-muted">Back tomorrow</span>
          ) : qty ? (
            <QtyStepper qty={qty} max={item.stock} onChange={tryAdd} />
          ) : (
            <button onClick={() => tryAdd(1)} className="tap rounded-full border-2 border-indigo px-5 py-1.5 text-sm font-bold text-indigo">
              ADD
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
