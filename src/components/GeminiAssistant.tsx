import { ArrowRight, Footprints, Loader2, Mic, MicOff, Send, ShoppingBag } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { blockById, canteenById, canteensOf, CATEGORY_LABEL, dishPhoto, walkMin } from '../lib/seed'
import { collectByOf, etaOf, isActive, now, useApp } from '../lib/store'
import { fmtTime, openState } from '../lib/time'
import { inr } from '../lib/ui'
import { PetuIcon } from './PetuIcon'
import { Sheet } from './ui'

type Lines = { itemId: string; qty: number }[]
type Cart = { canteenId: string; items: Lines; total: number }
interface Result {
  status: 'ok' | 'over_budget' | 'not_found' | 'need_info' | 'answer'
  reply: string
  budget: number | null
  pick: Cart | null
  alternatives: (Cart & { note: string })[]
  chips: string[]
}
interface Msg {
  role: 'user' | 'assistant'
  text: string
  result?: Result
  error?: boolean
}

const STARTERS = ['2 samosa and a chai under ₹60', 'Kuch spicy, 80 ke andar', 'Mera order ready hua?']

// Minimal typing for the browser speech API (Chrome/Edge/Android).
type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onend: () => void
  onerror: () => void
  start: () => void
  stop: () => void
}
const SpeechCtor = (typeof window !== 'undefined' &&
  ((window as unknown as { SpeechRecognition?: new () => Recognition }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition)) as (new () => Recognition) | undefined

/** Petu, the floating food buddy (powered by Gemini): speak or type what you want, get a ready-to-pay cart. */
export function GeminiAssistant() {
  const { pathname } = useLocation()
  const nav = useNavigate()
  const user = useApp((s) => s.user)
  const here = useApp((s) => s.here)
  const menu = useApp((s) => s.menu)
  const cart = useApp((s) => s.cart)
  const cartCanteenId = useApp((s) => s.cartCanteenId)
  const setCart = useApp((s) => s.setCart)
  const orders = useApp((s) => s.orders)
  const ops = useApp((s) => s.ops)
  const settings = useApp((s) => s.settings)
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [added, setAdded] = useState<string | null>(null)
  const rec = useRef<Recognition | null>(null)
  const end = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Braces matter: newer Chrome returns a Promise from scrollIntoView, which React would treat as a cleanup.
    end.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs, busy])

  if (!user || pathname === '/checkout') return null
  const cartUp = pathname.startsWith('/c/') && cart.length > 0

  const key = (c: Cart) => `${c.canteenId}:${c.items.map((l) => `${l.itemId}x${l.qty}`).join(',')}`
  const inCart = (c: Cart) =>
    cartCanteenId === c.canteenId && cart.length === c.items.length && c.items.every((l) => cart.some((x) => x.itemId === l.itemId && x.qty === l.qty))

  const fill = (c: Cart) => {
    setCart(c.canteenId, c.items)
    setAdded(key(c))
  }

  const send = async (raw: string) => {
    const message = raw.trim()
    if (!message || busy) return
    setText('')
    const history = msgs.slice(-6).map((m) => ({ role: m.role, text: m.result ? `${m.result.reply}` : m.text }))
    setMsgs((m) => [...m, { role: 'user', text: message }])
    setBusy(true)
    const t = now()
    const canteens = canteensOf(user.campusId).map((c) => ({
      id: c.id,
      name: c.name,
      block: blockById(c.campusId, c.blockId)?.name ?? '',
      walkMin: here ? walkMin(c.campusId, here, c.blockId) : null,
      open: openState(c, t).open,
    }))
    const ids = new Set(canteens.map((c) => c.id))
    const items = menu
      .filter((m) => ids.has(m.canteenId))
      .map((m) => ({ itemId: m.id, canteenId: m.canteenId, name: m.name, price: m.price, veg: m.veg, prepMin: m.prepMin, stock: m.stock, category: CATEGORY_LABEL[m.category] }))
    // The student's own recent orders, so Petu can answer "is it ready?", "which shelf?", "kab milega?".
    const myOrders = orders
      .filter((o) => o.userId === user.id)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5)
      .map((o) => {
        const c = canteenById(o.canteenId)
        return {
          token: o.token,
          canteen: c?.name ?? o.canteenId,
          pickupPoint: c?.pickupPoint ?? '',
          status: o.status,
          active: isActive(o),
          items: o.lines.map((l) => `${l.qty}× ${l.name}`).join(', '),
          total: o.total,
          serving: o.serving ?? 'packed',
          orderedAt: fmtTime(o.createdAt),
          pickupSlot: fmtTime(o.slotStart),
          expectedReady: o.status === 'placed' || o.status === 'preparing' ? fmtTime(etaOf(o, ops)) : null,
          minutesUntilReady: o.status === 'placed' || o.status === 'preparing' ? Math.max(0, Math.round((etaOf(o, ops) - t) / 60000)) : null,
          shelf: o.shelf ?? null,
          readyAt: o.readyAt ? fmtTime(o.readyAt) : null,
          collectBy: isActive(o) ? fmtTime(collectByOf(o, ops, settings)) : null,
          collectedAt: o.collectedAt ? fmtTime(o.collectedAt) : null,
          refund: o.refund ?? null,
          flashDeal: !!o.dealId,
        }
      })
    try {
      const r = await fetch('/api/assist', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ message, history, time: fmtTime(t), here: here ? (blockById(user.campusId, here)?.name ?? null) : null, canteens, items, orders: myOrders }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error ?? 'Petu is having trouble reaching Gemini. Try again in a moment.')
      const result = data as Result
      // Ready-to-pay: a clean match goes straight into the cart unless it would wipe another canteen's cart.
      if (result.status === 'ok' && result.pick && (!cart.length || cartCanteenId === result.pick.canteenId)) fill(result.pick)
      // A clean match needs no alternatives; they only add noise.
      if (result.status === 'ok' && result.pick) result.alternatives = []
      setMsgs((m) => [...m, { role: 'assistant', text: result.reply, result }])
    } catch (e) {
      setMsgs((m) => [...m, { role: 'assistant', text: e instanceof Error ? e.message : 'Petu is having trouble reaching Gemini. Try again in a moment.', error: true }])
    } finally {
      setBusy(false)
    }
  }

  const toggleMic = () => {
    if (!SpeechCtor) return
    if (listening) {
      rec.current?.stop()
      return
    }
    const r = new SpeechCtor()
    r.lang = 'en-IN'
    r.interimResults = true
    r.continuous = false
    let finalText = ''
    r.onresult = (e) => {
      const parts = Array.from(e.results)
      finalText = parts.map((p) => p[0].transcript).join(' ')
      setText(finalText)
    }
    r.onend = () => {
      setListening(false)
      if (finalText.trim()) void send(finalText)
    }
    r.onerror = () => setListening(false)
    rec.current = r
    setListening(true)
    r.start()
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Ask Petu to build your order"
        className={`tap fixed left-4 z-40 flex items-center gap-1.5 rounded-full bg-gradient-to-br from-indigo to-[#4a5bd6] py-2.5 pr-4 pl-3 text-sm font-bold text-white shadow-lift lg:absolute ${
          cartUp ? 'bottom-[calc(156px+env(safe-area-inset-bottom))]' : 'bottom-[calc(84px+env(safe-area-inset-bottom))]'
        }`}
      >
        <span className="-my-1 -ml-1.5 grid size-8 place-items-center rounded-full bg-paper"><PetuIcon size={26} /></span> Ask Petu
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Ask Petu · your food buddy">
        <div className="flex max-h-[62dvh] min-h-[40dvh] flex-col">
          <div className="flex-1 space-y-3 overflow-y-auto pb-3">
            {!msgs.length && (
              <div className="rounded-2xl bg-indigo-50 p-4 text-[13px] text-indigo">
                <p className="font-semibold">Tell me what you want and your budget.</p>
                <p className="mt-1 text-indigo/80">
                  I'll check every open canteen{here ? ' near you' : ''}, fill your cart, and you just pay. Speak or type, Hinglish is fine.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button key={s} onClick={() => void send(s)} className="tap rounded-full bg-paper px-3 py-1.5 text-xs font-semibold text-indigo ring-1 ring-indigo-100">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m, i) =>
              m.role === 'user' ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-indigo px-3.5 py-2 text-sm text-white">
                  {m.text}
                </p>
              ) : (
                <div key={i} className="max-w-[95%] space-y-2">
                  <p className={`w-fit rounded-2xl rounded-bl-md px-3.5 py-2 text-sm ${m.error ? 'bg-chili-50 text-chili' : 'bg-cream'}`}>
                    <PetuIcon size={18} className="mr-1.5 -mt-0.5 inline" />
                    {m.text}
                  </p>
                  {m.result?.pick && (
                    <CartCard
                      c={m.result.pick}
                      label={m.result.status === 'over_budget' && m.result.budget ? `${inr(m.result.pick.total - m.result.budget)} over your budget` : undefined}
                      action={inCart(m.result.pick) || added === key(m.result.pick) ? 'added' : m.result.status === 'over_budget' ? 'Add anyway' : 'Add to cart'}
                      conflict={!!cart.length && cartCanteenId !== m.result.pick.canteenId}
                      onAdd={() => fill(m.result!.pick!)}
                      onCheckout={() => {
                        setOpen(false)
                        nav('/checkout')
                      }}
                    />
                  )}
                  {!!m.result?.alternatives.length && (
                    <p className="pt-1 text-xs font-semibold text-muted">{m.result.pick ? 'Within your budget instead' : 'You could try'}</p>
                  )}
                  {m.result?.alternatives.map((a) => (
                    <CartCard
                      key={key(a)}
                      c={a}
                      label={a.note}
                      action={inCart(a) || added === key(a) ? 'added' : 'Use this'}
                      conflict={!!cart.length && cartCanteenId !== a.canteenId}
                      onAdd={() => fill(a)}
                      onCheckout={() => {
                        setOpen(false)
                        nav('/checkout')
                      }}
                    />
                  ))}
                  {i === msgs.length - 1 && !!m.result?.chips.length && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {m.result.chips.map((c) => (
                        <button key={c} onClick={() => void send(c)} className="tap rounded-full bg-paper px-3 py-1 text-xs font-semibold text-indigo ring-1 ring-indigo-100">
                          {c}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ),
            )}
            {busy && (
              <p className="flex items-center gap-2 text-sm text-muted">
                <Loader2 size={15} className="animate-spin" /> Petu is checking open canteens…
              </p>
            )}
            <div ref={end} />
          </div>

          <form
            className="flex items-center gap-2 border-t border-line pt-3"
            onSubmit={(e) => {
              e.preventDefault()
              void send(text)
            }}
          >
            {SpeechCtor && (
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop listening' : 'Speak your order'}
                className={`tap grid size-11 shrink-0 place-items-center rounded-2xl ${listening ? 'animate-pulse bg-chili text-white' : 'bg-indigo-50 text-indigo'}`}
              >
                {listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
            )}
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={listening ? 'Listening…' : 'e.g. 2 samosa + chai under ₹60'}
              aria-label="Tell Petu what you want"
              className="min-w-0 flex-1 rounded-2xl border border-line bg-cream px-3.5 py-2.5 text-base outline-none focus:border-indigo"
            />
            <button disabled={busy || !text.trim()} aria-label="Send" className="tap grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo text-white disabled:opacity-50">
              <Send size={17} />
            </button>
          </form>
          <p className="pt-2 text-center text-[11px] text-muted">Petu is powered by Google Gemini · picks are checked against live menus and stock</p>
        </div>
      </Sheet>
    </>
  )

  function CartCard({
    c,
    label,
    action,
    conflict,
    onAdd,
    onCheckout,
  }: {
    c: Cart
    label?: string
    action: string
    conflict: boolean
    onAdd: () => void
    onCheckout: () => void
  }) {
    const canteen = canteenById(c.canteenId)
    if (!canteen) return null
    const walk = here ? walkMin(canteen.campusId, here, canteen.blockId) : null
    return (
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <p className="min-w-0 truncate text-sm font-semibold">{canteen.name}</p>
          {walk !== null && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted">
              <Footprints size={12} /> {walk} min
            </span>
          )}
        </div>
        <ul className="space-y-1.5 px-3 py-2">
          {c.items.map((l) => {
            const m = menu.find((x) => x.id === l.itemId)
            if (!m) return null
            return (
              <li key={l.itemId} className="flex items-center gap-2 text-sm">
                <img src={dishPhoto(m.dishId)} alt="" className="size-8 rounded-lg object-cover" />
                <span className="min-w-0 flex-1 truncate">
                  {l.qty}× {m.name}
                </span>
                <span className="text-muted">{inr(l.qty * m.price)}</span>
              </li>
            )
          })}
        </ul>
        {label && <p className="px-3 pb-1 text-xs text-[#9a6700]">{label}</p>}
        <div className="flex items-center justify-between gap-2 px-3 pt-1 pb-3">
          <span className="font-display text-lg font-bold">{inr(c.total)}</span>
          {action === 'added' ? (
            <button onClick={onCheckout} className="tap flex items-center gap-1.5 rounded-full bg-leaf px-4 py-2 text-sm font-bold text-white">
              <ShoppingBag size={15} /> In cart · Checkout <ArrowRight size={15} />
            </button>
          ) : (
            <button onClick={onAdd} className="tap rounded-full bg-indigo px-4 py-2 text-sm font-bold text-white">
              {conflict ? 'Replace cart' : action}
            </button>
          )}
        </div>
      </div>
    )
  }
}

