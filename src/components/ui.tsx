import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus, ShoppingBag, UtensilsCrossed, X } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState, type ReactNode } from 'react'
import { dishPhoto } from '../lib/seed'
import type { CanteenKind, OrderStatus, Serving } from '../lib/types'

export function Logo({ size = 32, withText = true, light = false }: { size?: number; withText?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/logo.svg" width={size} height={size} alt="" className="rounded-[28%]" />
      {withText && (
        <span className={`font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-indigo'}`}>
          pre<span className="text-turmeric">serve</span>
        </span>
      )}
    </span>
  )
}

const KIND_STYLE: Record<CanteenKind, string> = {
  CC: 'bg-indigo text-white',
  Canteen: 'bg-turmeric text-ink',
  Café: 'bg-chili text-white',
}

/** Outlet type tag: CC, Canteen or Café. */
export function KindBadge({ kind, className = '' }: { kind: CanteenKind; className?: string }) {
  return <span className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${KIND_STYLE[kind]} ${className}`}>{kind}</span>
}

export const SERVING_META: Record<Serving, { label: string; short: string; hint: string }> = {
  packed: { label: 'Packed to go', short: 'To go', hint: 'Sealed box. Carry it back to class' },
  'dine-in': { label: 'Dine-in tray', short: 'Dine-in', hint: 'Served on a tray. Eat at the canteen' },
}

export function ServingIcon({ serving, size = 14 }: { serving: Serving; size?: number }) {
  return serving === 'packed' ? <ShoppingBag size={size} /> : <UtensilsCrossed size={size} />
}

/** Small tag for staff screens and order pages. */
export function ServingTag({ serving = 'packed', className = '' }: { serving?: Serving; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase ${
        serving === 'packed' ? 'bg-turmeric-50 text-[#7a5200] ring-1 ring-turmeric/60' : 'bg-leaf-50 text-leaf ring-1 ring-leaf/40'
      } ${className}`}
    >
      <ServingIcon serving={serving} size={11} /> {SERVING_META[serving].short}
    </span>
  )
}

export function VegDot({ veg }: { veg: boolean }) {
  return (
    <span
      title={veg ? 'Veg' : 'Non-veg'}
      className={`inline-grid size-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px] ${veg ? 'border-leaf' : 'border-chili'}`}
    >
      <span className={`size-1.5 rounded-full ${veg ? 'bg-leaf' : 'bg-chili'}`} />
    </span>
  )
}

/** Real food photo (Wikimedia Commons), square-cropped. */
export function DishPhoto({ dishId, size = 64, className = '' }: { dishId: string; size?: number; className?: string }) {
  return (
    <img
      src={dishPhoto(dishId)}
      alt=""
      loading="lazy"
      decoding="async"
      width={size}
      height={size}
      className={`shrink-0 rounded-2xl bg-line object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  )
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) return <Badge tone="bad">Sold out</Badge>
  if (stock <= 5) return <Badge tone="warn">Only {stock} left</Badge>
  return <Badge tone="ok">In stock</Badge>
}

const TONES = {
  ok: 'bg-leaf-50 text-leaf',
  warn: 'bg-turmeric-50 text-[#9a6700]',
  bad: 'bg-chili-50 text-chili',
  info: 'bg-indigo-50 text-indigo',
  dark: 'bg-ink text-white',
} as const

export function Badge({ tone = 'info', children, className = '' }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${TONES[tone]} ${className}`}>
      {children}
    </span>
  )
}

export const STATUS_META: Record<OrderStatus, { label: string; tone: keyof typeof TONES }> = {
  placed: { label: 'Order placed', tone: 'info' },
  preparing: { label: 'Preparing', tone: 'warn' },
  ready: { label: 'Ready at shelf', tone: 'ok' },
  collected: { label: 'Collected', tone: 'dark' },
  forfeited: { label: 'Not collected', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'bad' },
}

export function StatusPill({ status }: { status: OrderStatus }) {
  const m = STATUS_META[status]
  return (
    <Badge tone={m.tone}>
      {status === 'preparing' && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
      {m.label}
    </Badge>
  )
}

export function QtyStepper({ qty, onChange, max, size = 'md' }: { qty: number; onChange: (d: number) => void; max: number; size?: 'md' | 'lg' }) {
  const btn = size === 'lg' ? 'size-11' : 'size-9'
  return (
    <div className="flex items-center rounded-full bg-indigo text-white shadow-lift">
      <button aria-label="Remove one" onClick={() => onChange(-1)} className={`tap grid ${btn} place-items-center`}>
        <Minus size={16} strokeWidth={3} />
      </button>
      <span className="min-w-5 text-center text-sm font-bold tabular-nums">{qty}</span>
      <button
        aria-label="Add one"
        disabled={qty >= max}
        onClick={() => onChange(1)}
        className={`tap grid ${btn} place-items-center disabled:opacity-40`}
      >
        <Plus size={16} strokeWidth={3} />
      </button>
    </div>
  )
}

export function QrCode({ value, size = 200 }: { value: string; size?: number }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    QRCode.toString(value, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#1A1F3D', light: '#FFFFFF' } }).then(setSvg)
  }, [value])
  return <div style={{ width: size, height: size }} className="[&>svg]:size-full" dangerouslySetInnerHTML={{ __html: svg }} />
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title}
            className="relative max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-paper pb-safe shadow-2xl sm:rounded-3xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between bg-paper/95 px-5 pt-3 pb-2 backdrop-blur">
              <div className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-line sm:hidden" />
              <h2 className="mt-2 font-display text-lg font-bold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="tap mt-2 grid size-9 place-items-center rounded-full bg-cream">
                <X size={18} />
              </button>
            </div>
            <div className="px-5 pb-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-indigo' : 'bg-line'}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

export function Empty({ img, title, body, children }: { img?: string; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {img && <img src={img} alt="" className="mb-5 w-56 rounded-3xl opacity-95" />}
      <p className="font-display text-lg font-bold">{title}</p>
      {body && <p className="mt-1 max-w-xs text-sm text-muted">{body}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  )
}
