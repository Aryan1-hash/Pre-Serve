import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, Camera, CameraOff, CheckCircle2, Clock, Hand, XCircle } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { blockOf, canteenById, dishPhoto } from '../../lib/seed'
import type { Canteen } from '../../lib/types'
import { CanteenSwitcher, useStaffCanteen } from './Kitchen'
import { SERVING_META, ServingIcon } from '../../components/ui'
import { useNow } from '../../lib/hooks'
import { etaOf, useApp } from '../../lib/store'
import { fmtTime } from '../../lib/time'
import { ping, toast } from '../../lib/ui'

export default function Counter() {
  const { canteen, redirect } = useStaffCanteen('/counter')
  if (!canteen) return redirect
  return <CounterView key={canteen.id} canteen={canteen} />
}

function CounterView({ canteen }: { canteen: Canteen }) {
  const orders = useApp((s) => s.orders)
  const ops = useApp((s) => s.ops)
  const collect = useApp((s) => s.collect)
  const t = useNow(200)
  const [token, setToken] = useState<string | null>(null)
  const [verifiedAt, setVerifiedAt] = useState(0)
  const [manual, setManual] = useState('')
  const [camOn, setCamOn] = useState(false)

  const order = token ? orders.find((o) => o.token === token) : undefined
  const ready = orders.filter((o) => o.canteenId === canteen.id && o.status === 'ready').sort((a, b) => (a.readyAt ?? 0) - (b.readyAt ?? 0))
  const done = orders.filter((o) => o.canteenId === canteen.id && o.status === 'collected' && o.handoverMs)
  const avg = done.length ? done.reduce((a, o) => a + (o.handoverMs ?? 0), 0) / done.length / 1000 : 0
  const under15 = done.length ? Math.round((done.filter((o) => (o.handoverMs ?? 0) < 15000).length / done.length) * 100) : 0

  const verify = (raw: string) => {
    const tk = raw.trim().toUpperCase().replace(/^PRESERVE:/, '').replace(/^(PS)?-?/, 'PS-')
    setToken(tk)
    setVerifiedAt(Date.now())
    setManual('')
    navigator.vibrate?.(40)
  }

  const handOver = () => {
    if (!order) return
    const ms = Date.now() - verifiedAt
    collect(order.id, ms)
    ping('ready')
    toast(`${order.token} handed over in ${(ms / 1000).toFixed(1)}s`, `${order.userName} is on their way back to class.`, 'ok')
    setToken(null)
  }

  return (
    <div className="paper-bg min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-cream/95 px-4 pt-[max(10px,env(safe-area-inset-top))] pb-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3">
          <Link to="/" aria-label="Back to student app" className="tap grid size-9 place-items-center rounded-full">
            <ArrowLeft size={20} />
          </Link>
          <CanteenSwitcher canteen={canteen} base="/counter" />
          <span className="max-w-28 shrink-0 truncate rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo">{canteen.pickupPoint}</span>
        </div>
        <div className="mx-auto mt-3 grid max-w-5xl grid-cols-3 gap-2">
          <Kpi n={avg ? `${avg.toFixed(1)}s` : '–'} label="Avg handover" accent />
          <Kpi n={done.length ? `${under15}%` : '–'} label="Under 15 s" />
          <Kpi n={ready.length} label="On shelf" />
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-4 px-4 pt-4 pb-24 md:grid-cols-2">
        <div className="space-y-3">
          <Scanner on={camOn} setOn={setCamOn} onResult={verify} />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (manual.trim()) verify(manual)
            }}
            className="card flex gap-2 p-2"
          >
            <input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Type token, e.g. PS-7K2"
              aria-label="Token"
              autoCapitalize="characters"
              className="min-w-0 flex-1 rounded-xl bg-cream px-3 py-3 font-display text-lg font-bold tracking-wider uppercase outline-none"
            />
            <button className="tap rounded-xl bg-indigo px-5 font-semibold text-white">Verify</button>
          </form>

          <AnimatePresence mode="wait">
            {token && (
              <motion.div key={token + verifiedAt} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
                {!order ? (
                  <Result tone="bad" icon={<XCircle size={28} />} title={`No order ${token}`} body="Check the token on the student's screen." onClose={() => setToken(null)} />
                ) : order.canteenId !== canteen.id ? (
                  <Result
                    tone="warn"
                    icon={<AlertTriangle size={28} />}
                    title="Wrong canteen"
                    body={`${order.token} is for ${canteenById(order.canteenId)?.name} (${blockOf(canteenById(order.canteenId)!).name}). Point the student there.`}
                    onClose={() => setToken(null)}
                  />
                ) : order.status === 'collected' ? (
                  <Result
                    tone="bad"
                    icon={<AlertTriangle size={28} />}
                    title="Already collected"
                    body={`${order.token} was picked up at ${order.collectedAt && fmtTime(order.collectedAt)}. Possible duplicate screenshot.`}
                    onClose={() => setToken(null)}
                  />
                ) : order.status === 'cancelled' ? (
                  <Result
                    tone="bad"
                    icon={<XCircle size={28} />}
                    title="Cancelled by student"
                    body={`${order.token} was cancelled at ${order.cancelledAt && fmtTime(order.cancelledAt)} and refunded 50%. Its food is on flash deal. Don't hand it over.`}
                    onClose={() => setToken(null)}
                  />
                ) : order.status === 'forfeited' ? (
                  <Result tone="bad" icon={<XCircle size={28} />} title="Released (no-show)" body="Collected too late. Offer it at the discounted price." onClose={() => setToken(null)} />
                ) : order.status !== 'ready' ? (
                  <Result
                    tone="warn"
                    icon={<Clock size={28} />}
                    title="Not ready yet"
                    body={`${order.userName}'s order is ${order.status === 'preparing' ? 'cooking' : 'queued'}. Expected ${fmtTime(etaOf(order, ops))}.`}
                    onClose={() => setToken(null)}
                  />
                ) : (
                  <div className="overflow-hidden rounded-3xl bg-leaf text-white shadow-[0_12px_30px_-12px_rgb(47_133_90/0.6)]">
                    <div className="flex items-start justify-between p-5">
                      <div>
                        <p className="flex items-center gap-1.5 text-sm font-semibold opacity-90">
                          <CheckCircle2 size={16} /> Verified · {order.token}
                        </p>
                        <p className="mt-1 font-display text-5xl font-extrabold">Shelf {order.shelf}</p>
                        <p className="mt-1 text-sm opacity-90">
                          {order.userName}{order.regNo && ` · ${order.regNo}`}
                        </p>
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-bold text-leaf">
                          <ServingIcon serving={order.serving ?? 'packed'} size={15} /> {SERVING_META[order.serving ?? 'packed'].label}
                        </p>
                      </div>
                      <span className="rounded-full bg-black/20 px-3 py-1 font-display text-lg font-bold tabular-nums">
                        {t && ((Date.now() - verifiedAt) / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <ul className="bg-black/10 px-5 py-3 text-[15px]">
                      {order.lines.map((l) => (
                        <li key={l.itemId} className="flex items-center gap-2 py-0.5">
                          <img src={dishPhoto(l.dishId)} alt="" className="size-7 rounded-md object-cover" /> <b>{l.qty}×</b> {l.name}
                        </li>
                      ))}
                    </ul>
                    <button onClick={handOver} className="tap flex w-full items-center justify-center gap-2 bg-white py-4 text-lg font-bold text-leaf">
                      <Hand size={20} /> Handed over
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <section>
          <h2 className="mb-1 font-display text-lg font-bold">Waiting on the shelf</h2>
          <p className="mb-3 text-xs text-muted">Demo on one phone? Tap a card to simulate scanning that student's QR.</p>
          {!ready.length && <p className="card p-6 text-center text-sm text-muted">Shelf is empty. Orders appear here once the kitchen marks them ready.</p>}
          <div className="grid grid-cols-2 gap-2">
            {ready.map((o) => (
              <button key={o.id} onClick={() => verify(o.token)} className="card tap p-3 text-left">
                <div className="flex items-center justify-between">
                  <span className="font-display text-lg font-extrabold">{o.token}</span>
                  <span className="rounded-md bg-leaf-50 px-1.5 text-xs font-bold text-leaf">{o.shelf}</span>
                </div>
                <p className="truncate text-xs text-muted">
                  {!o.simulated && '⭐ '}
                  {o.userName}
                </p>
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}

function Kpi({ n, label, accent }: { n: number | string; label: string; accent?: boolean }) {
  return (
    <div className={`rounded-2xl px-3 py-2 ${accent ? 'bg-turmeric' : 'card'}`}>
      <p className="font-display text-2xl leading-none font-extrabold">{n}</p>
      <p className="mt-1 text-[11px] font-medium opacity-75">{label}</p>
    </div>
  )
}

function Result({ tone, icon, title, body, onClose }: { tone: 'bad' | 'warn'; icon: ReactNode; title: string; body: string; onClose: () => void }) {
  return (
    <button onClick={onClose} className={`flex w-full items-start gap-3 rounded-3xl p-5 text-left ${tone === 'bad' ? 'bg-chili-50 text-chili' : 'bg-turmeric-50 text-[#7a5200]'}`}>
      {icon}
      <div>
        <p className="font-display text-xl font-bold">{title}</p>
        <p className="mt-0.5 text-sm">{body}</p>
        <p className="mt-2 text-xs opacity-70">Tap to dismiss</p>
      </div>
    </button>
  )
}

function Scanner({ on, setOn, onResult }: { on: boolean; setOn: (v: boolean) => void; onResult: (s: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const last = useRef({ v: '', at: 0 })
  const cb = useRef(onResult)
  cb.current = onResult

  useEffect(() => {
    if (!on || !video.current) return
    let scanner: { start: () => Promise<void>; stop: () => void; destroy: () => void } | undefined
    let cancelled = false
    import('qr-scanner').then(({ default: QrScanner }) => {
      if (cancelled || !video.current) return
      const s = new QrScanner(
        video.current,
        (r) => {
          const now = Date.now()
          if (r.data === last.current.v && now - last.current.at < 3000) return
          last.current = { v: r.data, at: now }
          cb.current(r.data)
        },
        { preferredCamera: 'environment', highlightScanRegion: true, highlightCodeOutline: true, returnDetailedScanResult: true },
      )
      scanner = s
      s.start().catch(() => {
        toast('Camera unavailable', 'Allow camera access, or type the token instead.', 'warn')
        setOn(false)
      })
    })
    return () => {
      cancelled = true
      scanner?.stop()
      scanner?.destroy()
    }
  }, [on, setOn])

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-ink">
      <video ref={video} className={`size-full object-cover ${on ? '' : 'hidden'}`} muted playsInline />
      {!on && (
        <button onClick={() => setOn(true)} className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
          <span className="grid size-16 place-items-center rounded-full bg-white/10">
            <Camera size={28} />
          </span>
          <span className="font-semibold">Scan student QR</span>
          <span className="text-xs text-white/60">Uses the back camera</span>
        </button>
      )}
      {on && (
        <button
          onClick={() => setOn(false)}
          aria-label="Stop camera"
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-black/50 text-white"
        >
          <CameraOff size={18} />
        </button>
      )}
    </div>
  )
}
