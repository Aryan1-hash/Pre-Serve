import { useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { AlarmClock, ArrowLeft, Check, MapPin, ChefHat, Flame, PackageCheck, Receipt, SunMedium, Undo2, Zap } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { KindBadge, QrCode, SERVING_META, ServingIcon, ServingTag, Sheet, StatusPill } from '../../components/ui'
import { useSync } from '../../lib/backend'
import { useNow } from '../../lib/hooks'
import { blockOf, canteenById, dishPhoto, MINUTES_SAVED_PER_ORDER } from '../../lib/seed'
import { canCancel, collectByOf, DEAL_DISCOUNT, etaOf, NO_SHOW_MIN, opsOf, REFUND_RATE, useApp, WARM_MIN } from '../../lib/store'
import { fmtDur, fmtTime, MIN, relMin } from '../../lib/time'
import type { Order, OrderStatus } from '../../lib/types'
import { inr, toast } from '../../lib/ui'

export default function OrderDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const o = useApp((s) => s.orders.find((x) => x.id === id && x.userId === s.user?.id))
  const syncState = useSync((s) => s.state)
  const settings = useApp((s) => s.settings)
  const allOps = useApp((s) => s.ops)
  const deals = useApp((s) => s.deals)
  const cancelOrder = useApp((s) => s.cancelOrder)
  const [asking, setAsking] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const t = useNow()
  if (!o && syncState === 'connecting') return <p className="p-5 text-sm text-muted">Loading your order…</p>
  if (!o) return <Navigate to="/orders" replace />

  const ops = opsOf(allOps, o.canteenId)
  const canteen = canteenById(o.canteenId)!
  const block = blockOf(canteen)
  const eta = etaOf(o, allOps)
  const collectBy = collectByOf(o, allOps, settings)
  const cancellable = canCancel(o, t, allOps, settings)
  const refund = Math.round(o.total * REFUND_RATE)
  const myDeals = deals.filter((d) => d.fromOrderId === o.id)
  const warmLeft = (o.readyAt ?? t) + WARM_MIN * MIN - t

  return (
    <div className="pb-8">
      <header className="flex items-center gap-3 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2">
        <button onClick={() => nav('/orders')} aria-label="Back" className="tap grid size-10 place-items-center rounded-full">
          <ArrowLeft size={22} />
        </button>
        <h1 className="flex-1 font-display text-xl font-bold">Order {o.token}</h1>
        <StatusPill status={o.status} />
      </header>

      <div className="space-y-4 px-5">
        <div className="card flex items-center gap-3 p-3">
          <img src={dishPhoto(canteen.cover)} alt="" className="size-12 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate font-semibold">
              {canteen.name} <KindBadge kind={canteen.kind} />
            </p>
            <p className="flex items-center gap-1 text-xs text-muted">
              <MapPin size={11} /> {block.name} · {canteen.pickupPoint}
            </p>
          </div>
        </div>
        {o.status === 'ready' ? (
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-3xl bg-leaf p-5 text-white shadow-[0_12px_30px_-12px_rgb(47_133_90/0.6)]"
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold opacity-90">
              <PackageCheck size={16} /> Ready for pickup · {SERVING_META[o.serving ?? 'packed'].label.toLowerCase()}
            </p>
            <p className="mt-1 font-display text-4xl font-extrabold">Shelf {o.shelf}</p>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <Flame size={16} className="text-turmeric" />
              {warmLeft > 0 ? (
                <span>
                  Kept warm for <b className="tabular-nums">{fmtDur(warmLeft)}</b> · collect by {fmtTime(collectBy)}
                </span>
              ) : (
                <span>
                  Still on the shelf. Collect by <b>{fmtTime(collectBy)}</b> before it's released
                </span>
              )}
            </div>
          </motion.div>
        ) : o.status === 'collected' ? (
          <div className="rounded-3xl bg-ink p-5 text-white">
            <p className="text-sm opacity-80">Collected at {o.collectedAt && fmtTime(o.collectedAt)}</p>
            <p className="mt-1 font-display text-3xl font-extrabold">Enjoy your meal 🍽️</p>
            <p className="mt-2 text-sm opacity-90">
              Handover took <b>{Math.round((o.handoverMs ?? 0) / 1000)}s</b>. You skipped roughly{' '}
              <b className="text-turmeric">{MINUTES_SAVED_PER_ORDER} minutes</b> of queuing and waiting.
            </p>
          </div>
        ) : o.status === 'cancelled' ? (
          <div className="rounded-3xl bg-chili-50 p-5 text-chili">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <Undo2 size={16} /> Cancelled at {o.cancelledAt && fmtTime(o.cancelledAt)}
            </p>
            <p className="mt-1 font-display text-3xl font-extrabold">{inr(o.refund ?? 0)} refunded</p>
            <p className="mt-1 text-sm">
              {o.payMethod === 'wallet' ? 'Back in your campus wallet.' : 'On its way back to your UPI account (1–3 days).'} Your food went up as a
              flash deal so it doesn't go to waste.
            </p>
            {myDeals.length > 0 && (
              <ul className="mt-3 space-y-1.5 rounded-2xl bg-paper p-3 text-[13px] text-ink">
                {myDeals.map((d) => {
                  const rescued = d.qty - d.left
                  return (
                    <li key={d.id} className="flex items-center gap-2">
                      <img src={dishPhoto(d.dishId)} alt="" className="size-7 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1 truncate">
                        {d.qty}× {d.name}
                      </span>
                      <span className={`shrink-0 text-xs font-semibold ${d.status === 'expired' ? 'text-muted' : rescued ? 'text-leaf' : 'text-chili'}`}>
                        {d.status === 'sold'
                          ? 'Rescued by others ✓'
                          : d.status === 'expired'
                            ? rescued
                              ? `${rescued} rescued, rest unsold`
                              : 'Unsold'
                            : `${rescued ? `${rescued} rescued · ` : ''}live till ${fmtTime(d.expiresAt)}`}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ) : o.status === 'forfeited' ? (
          <div className="rounded-3xl bg-chili-50 p-5 text-chili">
            <p className="font-display text-2xl font-bold">Order released</p>
            <p className="mt-1 text-sm">
              It wasn't collected within {NO_SHOW_MIN} minutes of your slot, so it was released to save the kitchen's cost. In the
              real app, a late professor would count as an excused reason.
            </p>
          </div>
        ) : (
          <div className="rounded-3xl bg-indigo p-5 text-white shadow-lift">
            <p className="text-sm text-indigo-100">{o.status === 'preparing' ? 'Being prepared now' : 'Order confirmed'}</p>
            <p className="mt-1 font-display text-4xl font-extrabold">{fmtTime(eta)}</p>
            <p className="text-sm text-indigo-100">
              Expected on the shelf {eta > t ? `in ${relMin(eta - t)}` : 'any moment now'}
            </p>
            {ops.delayMin > 0 && (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-[13px]">
                <AlarmClock size={15} className="shrink-0 text-turmeric" />
                Kitchen is running {ops.delayMin} min behind. Your pickup moved from {fmtTime(o.slotStart)}.
              </p>
            )}
          </div>
        )}

        {(o.status === 'placed' || o.status === 'preparing' || o.status === 'ready') && (
          <div className="card flex flex-col items-center p-5">
            <p className="text-xs font-bold tracking-widest text-muted uppercase">Your pickup token</p>
            <p className="font-display text-4xl font-extrabold tracking-wide text-indigo">{o.token}</p>
            <div className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-line">
              <QrCode value={`PRESERVE:${o.token}`} size={o.status === 'ready' ? 210 : 160} />
            </div>
            <p className="mt-3 flex items-center gap-1.5 text-center text-xs text-muted">
              <SunMedium size={14} /> Scan at {canteen.pickupPoint}. Turn your brightness up.
            </p>
          </div>
        )}

        {(o.status === 'placed' || o.status === 'preparing' || o.status === 'ready') && (
          <p className="flex items-center gap-2 rounded-2xl bg-paper px-4 py-3 text-[13px] ring-1 ring-line">
            <ServingIcon serving={o.serving ?? 'packed'} size={16} />
            <span>
              <b>{SERVING_META[o.serving ?? 'packed'].label}.</b>{' '}
              {(o.serving ?? 'packed') === 'packed' ? "It'll be sealed in a box, ready to carry back to class." : "It'll be plated on a tray. Grab a seat at the canteen."}
            </span>
          </p>
        )}

        {o.dealId && isActiveStatus(o.status) && (
          <p className="flex items-center gap-2 rounded-2xl bg-chili-50 px-4 py-3 text-[13px] text-chili">
            <Zap size={16} className="shrink-0 fill-current" />
            <span>
              <b>Flash deal.</b> You rescued someone's cancelled order at {Math.round(DEAL_DISCOUNT * 100)}% off. Final sale, so it can't be cancelled.
            </span>
          </p>
        )}

        {o.rerouted && (
          <p className="rounded-2xl bg-turmeric-50 px-4 py-3 text-[13px]">
            Your first-choice slot was full, so the throttling engine moved you to {fmtTime(o.slotStart)}.
          </p>
        )}

        {o.status !== 'cancelled' && <Timeline o={o} />}

        <section className="card p-4">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-bold">
            <Receipt size={15} /> Items <ServingTag serving={o.serving} className="ml-auto" />
          </h2>
          {o.lines.map((l) => (
            <div key={l.itemId} className="flex items-center justify-between py-1 text-sm">
              <span className="flex items-center gap-2">
                <img src={dishPhoto(l.dishId)} alt="" className="size-7 rounded-lg object-cover" /> {l.qty}× {l.name}
              </span>
              <span>{inr(l.qty * l.price)}</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-dashed border-line pt-2 text-sm font-semibold">
            <span>Paid via {o.payMethod === 'upi' ? 'UPI' : 'campus wallet'}</span>
            <span>{inr(o.total)}</span>
          </div>
          {o.status === 'cancelled' && (
            <div className="flex justify-between pt-1 text-sm font-semibold text-leaf">
              <span>Refunded ({Math.round(REFUND_RATE * 100)}%)</span>
              <span>−{inr(o.refund ?? 0)}</span>
            </div>
          )}
        </section>

        {cancellable && (
          <button onClick={() => setAsking(true)} className="tap w-full rounded-2xl border border-chili/30 py-3 text-sm font-semibold text-chili">
            Cancel order · get {inr(refund)} back
          </button>
        )}

        <Link to="/" className="tap block rounded-2xl py-3 text-center text-sm font-semibold text-indigo">
          Back to menu
        </Link>
      </div>

      <Sheet open={asking} onClose={() => setAsking(false)} title="Cancel this order?">
        <div className="rounded-2xl bg-cream p-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted">You paid</span>
            <span>{inr(o.total)}</span>
          </div>
          <div className="mt-1 flex justify-between font-semibold">
            <span>You get back ({Math.round(REFUND_RATE * 100)}%)</span>
            <span className="text-leaf">{inr(refund)}</span>
          </div>
          <p className="mt-1 text-xs text-muted">{o.payMethod === 'wallet' ? 'Instantly, to your campus wallet' : 'To your UPI account in 1–3 days'}</p>
        </div>
        <p className="mt-4 flex gap-2 text-[13px]">
          <Zap size={16} className="mt-0.5 shrink-0 text-chili" />
          <span>
            The kitchen has already planned your food for {fmtTime(o.slotStart)}, so the other half covers it. Your items get flashed on everyone's home
            screen at <b>{Math.round(DEAL_DISCOUNT * 100)}% off</b> until {fmtTime(collectBy)}, so nothing goes to waste.
          </span>
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button onClick={() => setAsking(false)} className="tap rounded-2xl border border-line py-3 font-semibold">
            Keep order
          </button>
          <button
            disabled={cancelling}
            onClick={async () => {
              setCancelling(true)
              const r = await cancelOrder(o.id)
              setCancelling(false)
              if (!r.ok) return toast("Couldn't cancel", r.error, 'bad')
              setAsking(false)
              toast(`${inr(r.refund)} refunded`, `${r.deals.length} item${r.deals.length > 1 ? 's' : ''} now flashed at 50% off for other students.`, 'ok')
            }}
            className="tap rounded-2xl bg-chili py-3 font-semibold text-white"
          >
            {cancelling ? 'Cancelling…' : 'Cancel & refund'}
          </button>
        </div>
      </Sheet>
    </div>
  )
}

const isActiveStatus = (s: OrderStatus) => s === 'placed' || s === 'preparing' || s === 'ready'

const STEPS: { s: OrderStatus; label: string; icon: ReactNode; at: (o: Order) => number | undefined }[] = [
  { s: 'placed', label: 'Paid & confirmed', icon: <Check size={14} />, at: (o) => o.createdAt },
  { s: 'preparing', label: 'Kitchen is cooking', icon: <ChefHat size={14} />, at: (o) => o.preparingAt },
  { s: 'ready', label: 'On the shelf', icon: <PackageCheck size={14} />, at: (o) => o.readyAt },
  { s: 'collected', label: 'Collected', icon: <Check size={14} />, at: (o) => o.collectedAt },
]
const ORDER: OrderStatus[] = ['placed', 'preparing', 'ready', 'collected']

function Timeline({ o }: { o: Order }) {
  const cur = o.status === 'forfeited' ? 2 : ORDER.indexOf(o.status)
  return (
    <section className="card p-4">
      <ol className="relative">
        {STEPS.map((st, i) => {
          const done = i <= cur
          const at = st.at(o)
          return (
            <li key={st.s} className="relative flex gap-3 pb-4 last:pb-0">
              {i < STEPS.length - 1 && (
                <span className={`absolute top-7 left-[13px] h-[calc(100%-24px)] w-0.5 ${i < cur ? 'bg-indigo' : 'bg-line'}`} />
              )}
              <span
                className={`relative grid size-7 shrink-0 place-items-center rounded-full ${
                  done ? 'bg-indigo text-white' : 'bg-line text-muted'
                } ${i === cur && o.status !== 'collected' ? 'ring-4 ring-indigo-100' : ''}`}
              >
                {st.icon}
              </span>
              <div className="pt-0.5">
                <p className={`text-sm font-semibold ${done ? '' : 'text-muted'}`}>
                  {st.label}
                  {st.s === 'ready' && o.shelf ? ` · ${o.shelf}` : ''}
                </p>
                {at && done && <p className="text-xs text-muted">{fmtTime(at)}</p>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
