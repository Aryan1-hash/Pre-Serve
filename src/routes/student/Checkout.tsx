import { motion } from 'motion/react'
import { AlarmClock, ArrowLeft, Check, Footprints, Info, Loader2, ShieldCheck, Sparkles, Wallet } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { ItemArt, QtyStepper, Sheet, VegDot } from '../../components/ui'
import { useNow } from '../../lib/hooks'
import { slotLoad, useApp } from '../../lib/store'
import { fmtShort, fmtTime, isTomorrow, MIN, orderableBreaks, slotsFor } from '../../lib/time'
import type { Order, PayMethod } from '../../lib/types'
import { inr, toast } from '../../lib/ui'

const UPI_APPS = ['GPay', 'PhonePe', 'Paytm', 'BHIM']

export default function Checkout() {
  const nav = useNavigate()
  const t = useNow(10_000)
  const user = useApp((s) => s.user)!
  const menu = useApp((s) => s.menu)
  const cart = useApp((s) => s.cart)
  const orders = useApp((s) => s.orders)
  const settings = useApp((s) => s.settings)
  const add = useApp((s) => s.addToCart)
  const placeOrder = useApp((s) => s.placeOrder)

  const breaks = useMemo(() => orderableBreaks(t, settings.leadMin, settings.slotMinutes), [t, settings.leadMin, settings.slotMinutes])
  const [bIdx, setBIdx] = useState(0)
  const br = breaks[Math.min(bIdx, breaks.length - 1)]
  const slots = br ? slotsFor(br, settings.slotMinutes) : []
  const isOpen = (s: number) => s >= t + settings.leadMin * MIN
  const hasRoom = (s: number) => slotLoad(orders, s) < settings.slotCap
  const recommended = br
    ? (slots.find((s) => isOpen(s) && hasRoom(s) && s >= br.start + user.walkMin * MIN) ?? slots.find((s) => isOpen(s) && hasRoom(s)))
    : undefined

  const [slot, setSlot] = useState<number | undefined>(recommended)
  useEffect(() => {
    if (slot === undefined || !slots.includes(slot) || !isOpen(slot) || !hasRoom(slot)) setSlot(recommended)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommended, br?.start])

  const [pay, setPay] = useState<PayMethod>(user.wallet >= 50 ? 'wallet' : 'upi')
  const [upiApp, setUpiApp] = useState('GPay')
  const [phase, setPhase] = useState<'idle' | 'paying' | 'done'>('idle')
  const [placed, setPlaced] = useState<Order | null>(null)

  const lines = cart.map((c) => ({ ...c, item: menu.find((m) => m.id === c.itemId)! })).filter((l) => l.item)
  const total = lines.reduce((a, l) => a + l.qty * l.item.price, 0)
  const fresh = lines.filter((l) => l.item.bestFresh).map((l) => l.item.name)
  const walletShort = pay === 'wallet' && user.wallet < total

  if (!cart.length && phase === 'idle') return <Navigate to="/" replace />

  const startPay = () => {
    if (!slot) return toast('Pick a pickup slot first', undefined, 'warn')
    if (walletShort) return toast('Not enough wallet balance', 'Switch to UPI to continue.', 'warn')
    setPhase('paying')
    setTimeout(
      () => {
        const r = placeOrder(slot, pay)
        if (!r.ok) {
          setPhase('idle')
          toast("Couldn't place order", r.error, 'bad')
          return
        }
        setPlaced(r.order)
        setPhase('done')
        setTimeout(() => nav(`/orders/${r.order.id}`, { replace: true }), 1400)
      },
      pay === 'upi' ? 1900 : 900,
    )
  }

  return (
    <div className="pb-[calc(110px+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-cream/95 px-3 pt-[max(10px,env(safe-area-inset-top))] pb-2 backdrop-blur">
        <button onClick={() => nav(-1)} aria-label="Back" className="tap grid size-10 place-items-center rounded-full">
          <ArrowLeft size={22} />
        </button>
        <h1 className="font-display text-xl font-bold">Checkout</h1>
      </header>

      <div className="space-y-5 px-5">
        <section className="card divide-y divide-line">
          {lines.map(({ item, qty }) => (
            <div key={item.id} className="flex items-center gap-3 p-3">
              <ItemArt item={item} size={44} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <VegDot veg={item.veg} />
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                </div>
                <p className="text-sm text-muted">{inr(item.price * qty)}</p>
              </div>
              <QtyStepper qty={qty} max={item.stock} onChange={(d) => add(item.id, d)} />
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-1 font-display text-lg font-bold">Pickup slot</h2>
          <p className="mb-3 text-[13px] text-muted">
            Each 5-min slot takes at most {settings.slotCap} orders, so the kitchen never gets swamped.
          </p>

          {breaks.length > 1 && (
            <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
              {breaks.map((b, i) => (
                <button
                  key={b.start}
                  onClick={() => setBIdx(i)}
                  className={`tap shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    i === bIdx ? 'bg-ink text-white' : 'bg-paper ring-1 ring-line'
                  }`}
                >
                  {isTomorrow(b.start, t) ? 'Tmrw · ' : ''}
                  {b.label} {fmtShort(b.start)}
                </button>
              ))}
            </div>
          )}

          {br ? (
            <>
              <div className="mb-3 flex items-center gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-[13px] text-indigo">
                <Footprints size={15} className="shrink-0" />
                <span>
                  Bell at <b>{fmtTime(br.start)}</b> + {user.walkMin} min walk → you arrive around{' '}
                  <b>{fmtTime(br.start + user.walkMin * MIN)}</b>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {slots.map((s) => {
                  const load = slotLoad(orders, s)
                  const left = settings.slotCap - load
                  const open = isOpen(s)
                  const full = left <= 0
                  const sel = slot === s
                  const disabled = !open || full
                  return (
                    <button
                      key={s}
                      disabled={disabled}
                      onClick={() => setSlot(s)}
                      className={`tap relative rounded-2xl border-2 px-2 pt-2.5 pb-2 text-left transition disabled:active:scale-100 ${
                        sel
                          ? 'border-indigo bg-indigo text-white shadow-lift'
                          : disabled
                            ? 'border-transparent bg-line/50 text-muted'
                            : 'border-line bg-paper'
                      }`}
                    >
                      {s === recommended && !sel && (
                        <span className="absolute -top-2 right-1.5 rounded-full bg-turmeric px-1.5 text-[9px] font-bold text-ink">BEST</span>
                      )}
                      <span className="block font-display text-[17px] font-bold">{fmtShort(s)}</span>
                      <span className={`block text-[11px] font-medium ${sel ? 'text-indigo-100' : ''}`}>
                        {!open ? 'Closed' : full ? 'Full' : `${left} left`}
                      </span>
                      <span className={`mt-1.5 block h-1 overflow-hidden rounded-full ${sel ? 'bg-white/25' : 'bg-line'}`}>
                        <span
                          className={`block h-full rounded-full ${sel ? 'bg-turmeric' : full ? 'bg-chili' : left <= 4 ? 'bg-turmeric' : 'bg-leaf'}`}
                          style={{ width: `${Math.min(100, (load / settings.slotCap) * 100)}%` }}
                        />
                      </span>
                    </button>
                  )
                })}
              </div>
              {settings.delayMin > 0 && slot && (
                <p className="mt-3 flex items-center gap-2 text-[13px] text-[#9a6700]">
                  <AlarmClock size={15} /> Kitchen is ~{settings.delayMin} min behind. Expect it at {fmtTime(slot + settings.delayMin * MIN)}.
                </p>
              )}
            </>
          ) : (
            <p className="rounded-2xl bg-paper p-4 text-sm text-muted">No slots open right now. Try again before the next break.</p>
          )}

          {fresh.length > 0 && (
            <p className="mt-3 flex gap-2 text-[13px] text-muted">
              <Sparkles size={15} className="mt-0.5 shrink-0 text-turmeric" />
              {fresh.join(' & ')} {fresh.length > 1 ? 'are' : 'is'} best fresh. It's held warm for 10 min, so pick a slot you'll
              definitely make.
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-3 font-display text-lg font-bold">Pay upfront</h2>
          <div className="space-y-2">
            <PayOption on={pay === 'wallet'} onClick={() => setPay('wallet')}>
              <Wallet size={20} className="text-indigo" />
              <div className="flex-1">
                <p className="font-semibold">Campus wallet</p>
                <p className={`text-xs ${user.wallet < total ? 'text-chili' : 'text-muted'}`}>Balance {inr(user.wallet)}</p>
              </div>
            </PayOption>
            <PayOption on={pay === 'upi'} onClick={() => setPay('upi')}>
              <span className="grid size-5 place-items-center text-[10px] font-black text-indigo">UPI</span>
              <div className="flex-1">
                <p className="font-semibold">UPI</p>
                <p className="text-xs text-muted">Auto-confirmed. No screenshots at the counter</p>
              </div>
            </PayOption>
            {pay === 'upi' && (
              <div className="flex gap-2 pl-1">
                {UPI_APPS.map((a) => (
                  <button
                    key={a}
                    onClick={() => setUpiApp(a)}
                    className={`tap rounded-full px-3 py-1 text-xs font-semibold ${upiApp === a ? 'bg-indigo-50 text-indigo ring-1 ring-indigo' : 'bg-paper ring-1 ring-line'}`}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="card space-y-1.5 p-4 text-sm">
          <Row k="Item total" v={inr(total)} />
          <Row k="Convenience fee" v={<span><s className="text-muted">₹5</s> <span className="font-semibold text-leaf">FREE in pilot</span></span>} />
          <div className="my-2 border-t border-dashed border-line" />
          <Row k={<b>To pay</b>} v={<b className="font-display text-lg">{inr(total)}</b>} />
        </section>

        <p className="flex gap-2 text-xs text-muted">
          <Info size={14} className="mt-0.5 shrink-0" />
          Orders not collected within {15} min of your slot are released (no-show policy). The kitchen still cooked them.
        </p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-paper/95 px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur lg:absolute">
        <button
          onClick={startPay}
          disabled={!slot || walletShort}
          className="tap flex w-full items-center justify-between rounded-2xl bg-indigo px-5 py-4 font-semibold text-white shadow-lift disabled:opacity-40"
        >
          <span>{slot ? `Pickup ${fmtTime(slot)}` : 'Pick a slot'}</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck size={18} /> Pay {inr(total)}
          </span>
        </button>
      </div>

      <Sheet open={phase !== 'idle'} onClose={() => {}} title={phase === 'done' ? 'Payment successful' : 'Processing payment'}>
        <div className="flex flex-col items-center py-6 text-center">
          {phase === 'paying' ? (
            <>
              <Loader2 size={48} className="animate-spin text-indigo" />
              <p className="mt-4 font-semibold">
                {pay === 'upi' ? `Approve ${inr(total)} in ${upiApp}` : `Debiting ${inr(total)} from campus wallet`}
              </p>
              <p className="mt-1 text-sm text-muted">Simulated. No real money moves in this demo.</p>
            </>
          ) : (
            <>
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 300, damping: 15 }}
                className="grid size-20 place-items-center rounded-full bg-leaf text-white"
              >
                <Check size={44} strokeWidth={3} />
              </motion.div>
              <p className="mt-4 font-display text-2xl font-bold">{placed?.token}</p>
              <p className="text-sm text-muted">Pickup at {placed && fmtTime(placed.slotStart)}. We'll ping you when it's on the shelf.</p>
            </>
          )}
        </div>
      </Sheet>
    </div>
  )
}

function PayOption({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`tap flex w-full items-center gap-3 rounded-2xl border-2 bg-paper p-3.5 text-left ${on ? 'border-indigo' : 'border-line'}`}
    >
      {children}
      <span className={`grid size-5 place-items-center rounded-full border-2 ${on ? 'border-indigo' : 'border-line'}`}>
        {on && <span className="size-2.5 rounded-full bg-indigo" />}
      </span>
    </button>
  )
}

function Row({ k, v }: { k: ReactNode; v: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <span>{k}</span>
      <span>{v}</span>
    </div>
  )
}
