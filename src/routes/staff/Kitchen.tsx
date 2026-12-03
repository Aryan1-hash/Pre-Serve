import { ArrowLeft, Contrast, Flame, Minus, PackageCheck, Plus, Volume2, VolumeX, Zap } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ServingTag, Toggle } from '../../components/ui'
import { getClient, LIVE, useSync } from '../../lib/backend'
import { useChange, useNow } from '../../lib/hooks'
import { blockOf, canteenById, canteensOf, CANTEENS, dishPhoto } from '../../lib/seed'
import { etaOf, isActive, isLiveDeal, MAX_SLOT_CAP, opsOf, slotLoad, useApp } from '../../lib/store'
import { fmtDur, fmtTime, MIN, relMin } from '../../lib/time'
import type { Canteen, Order } from '../../lib/types'
import { ping, toast, unlockAudio } from '../../lib/ui'

type Tab = 'queue' | 'prep' | 'stock' | 'settings'

/** Resolves which canteen a staff screen shows: URL → last used → user's campus → first. */
export function useStaffCanteen(base: string) {
  const { canteenId } = useParams()
  const focus = useApp((s) => s.focusCanteenId)
  const campusId = useApp((s) => s.user?.campusId)
  const setFocus = useApp((s) => s.setFocus)
  const c = canteenById(canteenId)
  useEffect(() => {
    if (c && c.id !== focus) setFocus(c.id)
  }, [c, focus, setFocus])
  const fallback = canteenById(focus ?? undefined) ?? canteensOf(campusId)[0] ?? CANTEENS[0]
  return { canteen: c, redirect: c ? null : <Navigate to={`${base}/${fallback.id}`} replace /> }
}

export function CanteenSwitcher({ canteen, base, dark }: { canteen: Canteen; base: string; dark?: boolean }) {
  const nav = useNavigate()
  return (
    <div className="min-w-0 flex-1">
      <select
        value={canteen.id}
        onChange={(e) => nav(`${base}/${e.target.value}`)}
        aria-label="Canteen"
        className={`max-w-full truncate bg-transparent font-display text-lg font-bold outline-none ${dark ? 'text-white' : 'text-ink'}`}
      >
        {canteensOf(canteen.campusId).map((c) => (
          <option key={c.id} value={c.id} className="text-ink">
            {c.name}
          </option>
        ))}
      </select>
      <p className={`truncate text-xs ${dark ? 'text-zinc-400' : 'text-muted'}`}>
        {canteen.kind} · {blockOf(canteen).name} · {canteen.pickupPoint}
      </p>
    </div>
  )
}

export default function Kitchen() {
  const { canteen, redirect } = useStaffCanteen('/kitchen')
  if (!canteen) return redirect
  return <KitchenView key={canteen.id} canteen={canteen} />
}

function KitchenView({ canteen }: { canteen: Canteen }) {
  const s = useApp()
  const t = useNow()
  const [tab, setTab] = useState<Tab>('queue')
  const connection = useSync((sync) => sync.state)
  const hc = s.settings.highContrast
  const mine = s.orders.filter((o) => o.canteenId === canteen.id)

  useChange(mine.length, (a, b) => {
    if (b > a && s.settings.sound) ping('new')
  })

  const active = mine.filter(isActive)
  const collected = mine.filter((o) => o.status === 'collected')
  const avgHand = collected.length ? collected.reduce((a, o) => a + (o.handoverMs ?? 0), 0) / collected.length / 1000 : 0
  const groups = useMemo(() => {
    const m = new Map<number, Order[]>()
    for (const o of [...active].sort((a, b) => a.slotStart - b.slotStart || a.createdAt - b.createdAt)) m.set(o.slotStart, [...(m.get(o.slotStart) ?? []), o])
    return [...m.entries()]
  }, [active])

  const C = theme(hc)

  return (
    <div className={`min-h-dvh ${C.page}`} onPointerDown={unlockAudio}>
      <header className={`sticky top-0 z-30 border-b px-4 pt-[max(10px,env(safe-area-inset-top))] pb-3 ${C.header}`}>
        <div className="mx-auto flex max-w-7xl items-center gap-2">
          <Link to="/" aria-label="Back to student app" className="tap grid size-9 shrink-0 place-items-center rounded-full">
            <ArrowLeft size={20} />
          </Link>
          <CanteenSwitcher canteen={canteen} base="/kitchen" dark={hc} />
          <span className="hidden shrink-0 font-display text-lg font-bold tabular-nums sm:inline">{fmtTime(t)}</span>
          <IconBtn
            label={s.settings.sound ? 'Mute pings' : 'Unmute pings'}
            onClick={() => {
              unlockAudio()
              s.setSettings({ sound: !s.settings.sound })
            }}
            C={C}
          >
            {s.settings.sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </IconBtn>
          <IconBtn label="High contrast" onClick={() => s.setSettings({ highContrast: !hc })} C={C} on={hc}>
            <Contrast size={18} />
          </IconBtn>
        </div>

        {LIVE && (
          <div className="mx-auto mt-2 flex max-w-7xl items-center justify-between gap-2 text-xs">
            <span className={C.muted}>{connection === 'live' ? 'Shared kitchen connected' : 'Waiting for shared kitchen'}</span>
            <button className="tap underline" onClick={async () => (await getClient()).auth.signOut({ scope: 'local' })}>Sign out of kitchen</button>
          </div>
        )}
        <div className="mx-auto mt-3 grid max-w-7xl grid-cols-4 gap-2">
          <Kpi C={C} n={active.filter((o) => o.status === 'placed').length} label="To start" />
          <Kpi C={C} n={active.filter((o) => o.status === 'preparing').length} label="Cooking" accent="text-turmeric" />
          <Kpi C={C} n={active.filter((o) => o.status === 'ready').length} label="On shelf" accent="text-leaf" />
          <Kpi C={C} n={avgHand ? `${avgHand.toFixed(1)}s` : '–'} label="Avg handover" />
        </div>

        <div className={`no-scrollbar mx-auto mt-3 flex max-w-7xl gap-1 overflow-x-auto rounded-xl p-1 ${C.seg}`}>
          {(['queue', 'prep', 'stock', 'settings'] as Tab[]).map((k) => (
            <button key={k} onClick={() => setTab(k)} className={`tap flex-1 rounded-lg px-3 py-2 text-sm font-semibold whitespace-nowrap capitalize ${tab === k ? C.segOn : ''}`}>
              {k === 'prep' ? 'Prep list' : k}
            </button>
          ))}
        </div>
      </header>

      <DelayBar C={C} canteenId={canteen.id} />

      <main className="mx-auto max-w-7xl px-4 pt-3 pb-24">
        {tab === 'queue' && (
          <>
            <DealStrip canteenId={canteen.id} t={t} C={C} />
            {!groups.length && (
              <div className="flex flex-col items-center py-12 text-center">
                <img src="/img/kitchen.webp" alt="" className="mb-5 w-72 rounded-3xl opacity-90" />
                <p className="font-display text-xl font-bold">No pre-orders in the queue</p>
                <p className={`mt-1 max-w-sm text-sm ${C.muted}`}>{LIVE ? `Orders from students who choose ${canteen.name} will appear here.` : 'Open the demo panel to simulate a rush.'}</p>
              </div>
            )}
            {groups.map(([slot, list]) => (
              <SlotGroup key={slot} canteenId={canteen.id} slot={slot} list={list} t={t} C={C} />
            ))}
          </>
        )}
        {tab === 'prep' && <PrepList canteenId={canteen.id} groups={groups} C={C} t={t} />}
        {tab === 'stock' && <Stock canteenId={canteen.id} C={C} />}
        {tab === 'settings' && <SettingsTab canteen={canteen} C={C} />}
      </main>
    </div>
  )
}

function theme(hc: boolean) {
  return hc
    ? {
        page: 'bg-black text-white',
        header: 'bg-black border-zinc-800',
        card: 'bg-zinc-900 border border-zinc-700 rounded-2xl',
        muted: 'text-zinc-400',
        seg: 'bg-zinc-900',
        segOn: 'bg-white text-black',
        chip: 'bg-zinc-800',
      }
    : {
        page: 'paper-bg text-ink',
        header: 'bg-cream/95 backdrop-blur border-line',
        card: 'card',
        muted: 'text-muted',
        seg: 'bg-paper ring-1 ring-line',
        segOn: 'bg-ink text-white',
        chip: 'bg-cream',
      }
}
type Theme = ReturnType<typeof theme>

function IconBtn({ children, label, onClick, C, on }: { children: ReactNode; label: string; onClick: () => void; C: Theme; on?: boolean }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} className={`tap grid size-10 shrink-0 place-items-center rounded-full ${on ? 'bg-turmeric text-black' : C.chip}`}>
      {children}
    </button>
  )
}

function Kpi({ n, label, accent = '', C }: { n: number | string; label: string; accent?: string; C: Theme }) {
  return (
    <div className={`${C.card} px-3 py-2`}>
      <p className={`font-display text-2xl leading-none font-extrabold ${accent}`}>{n}</p>
      <p className={`mt-1 text-[11px] font-medium ${C.muted}`}>{label}</p>
    </div>
  )
}

function DelayBar({ C, canteenId }: { C: Theme; canteenId: string }) {
  const delay = useApp((s) => opsOf(s.ops, canteenId).delayMin)
  const setOps = useApp((s) => s.setOps)
  return (
    <div className="mx-auto mt-3 flex max-w-7xl items-center gap-3 px-4">
      <p className={`flex-1 text-sm ${C.muted}`}>
        {delay ? <span className="font-semibold text-turmeric">Running {delay} min late. Students see updated pickup times.</span> : 'Running late? Students get updated pickup times instantly.'}
      </p>
      <div className="flex gap-1">
        {[0, 5, 10].map((d) => (
          <button
            key={d}
            onClick={() => {
              setOps(canteenId, { delayMin: d })
              toast(d ? `Delay +${d} min broadcast` : 'Back on time', d ? 'Every waiting student sees the new pickup time.' : undefined, d ? 'warn' : 'ok')
            }}
            className={`tap rounded-lg px-3 py-2 text-xs font-bold ${delay === d ? 'bg-turmeric text-black' : C.chip}`}
          >
            {d ? `+${d}m` : 'On time'}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Cancelled food still up for grabs: keep cooking it, it has a buyer-in-waiting. */
function DealStrip({ canteenId, t, C }: { canteenId: string; t: number; C: Theme }) {
  const allDeals = useApp((s) => s.deals)
  const deals = allDeals.filter((d) => d.canteenId === canteenId)
  const orders = useApp((s) => s.orders)
  if (!deals.length) return null
  const live = deals.filter((d) => isLiveDeal(d, t))
  const cancelled = orders.filter((o) => o.canteenId === canteenId && o.status === 'cancelled')
  const kept = cancelled.reduce((a, o) => a + o.total - (o.refund ?? 0), 0)
  const resold = deals.reduce((a, d) => a + (d.qty - d.left) * d.dealPrice, 0)
  const value = cancelled.reduce((a, o) => a + o.total, 0)
  const wasted = deals.filter((d) => d.status === 'expired').reduce((a, d) => a + d.left, 0)
  return (
    <section className={`${C.card} mb-5 p-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <Zap size={16} className="fill-chili text-chili" />
        <h2 className="font-display text-lg font-bold">Flash deals</h2>
        <span className={`text-xs ${C.muted}`}>
          {cancelled.length} cancelled · recovered ₹{kept + resold} of ₹{value}
          {wasted ? ` · ${wasted} unsold` : ''}
        </span>
      </div>
      {live.length ? (
        <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {live.map((d) => (
            <li key={d.id} className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${C.chip}`}>
              <img src={dishPhoto(d.dishId)} alt="" className="size-9 rounded-lg object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-semibold">
                  {d.left}× {d.name} <span className="font-normal">· ₹{d.dealPrice}</span>
                </p>
                <p className={`truncate text-xs ${C.muted}`}>
                  {d.stage === 'ready' ? `Hold on shelf ${d.shelf}` : `Keep cooking for ${fmtTime(d.slotStart)}`} · {d.qty - d.left} claimed · ends{' '}
                  {fmtTime(d.expiresAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={`mt-1 text-sm ${C.muted}`}>No live deals. Everything cancelled has been rescued or written off.</p>
      )}
    </section>
  )
}

function SlotGroup({ canteenId, slot, list, t, C }: { canteenId: string; slot: number; list: Order[]; t: number; C: Theme }) {
  const ops = useApp((s) => opsOf(s.ops, canteenId))
  const total = useApp((s) => slotLoad(s.orders, canteenId, slot))
  const advanceBatch = useApp((s) => s.advanceBatch)
  const placed = list.filter((o) => o.status === 'placed').length
  const cooking = list.filter((o) => o.status === 'preparing').length
  const eta = slot + ops.delayMin * MIN

  return (
    <section className="mb-6">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-xl font-bold">{fmtTime(slot)}</h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${C.chip}`}>
          {total}/{ops.slotCap} booked
        </span>
        <span className={`text-xs ${C.muted}`}>{eta > t ? `due in ${relMin(eta - t)}` : 'due now'}</span>
        <div className="ml-auto flex gap-2">
          {placed > 0 && (
            <button onClick={() => advanceBatch(canteenId, slot, 'placed')} className="tap rounded-lg bg-turmeric px-3 py-1.5 text-xs font-bold text-black">
              Start all {placed}
            </button>
          )}
          {cooking > 0 && (
            <button onClick={() => advanceBatch(canteenId, slot, 'preparing')} className="tap rounded-lg bg-leaf px-3 py-1.5 text-xs font-bold text-white">
              All {cooking} ready
            </button>
          )}
        </div>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((o) => (
          <OrderCard key={o.id} o={o} t={t} C={C} />
        ))}
      </div>
    </section>
  )
}

function OrderCard({ o, t, C }: { o: Order; t: number; C: Theme }) {
  const advance = useApp((s) => s.advance)
  const allOps = useApp((s) => s.ops)
  const isNew = t - o.createdAt < 60_000 && o.status === 'placed'
  return (
    <div className={`${C.card} flex flex-col p-3 ${o.status === 'ready' ? 'opacity-70' : ''}`}>
      <div className="flex items-center gap-2">
        <span className="font-display text-xl font-extrabold tracking-wide whitespace-nowrap">{o.token}</span>
        {isNew && <span className="rounded bg-chili px-1.5 text-[10px] font-bold text-white">NEW</span>}
        {!o.simulated && <span className="rounded bg-indigo px-1.5 text-[10px] font-bold text-white">YOU</span>}
        {o.dealId && <span className="rounded bg-chili px-1.5 text-[10px] font-bold text-white">DEAL</span>}
        <ServingTag serving={o.serving} />
        <span className={`ml-auto truncate text-xs ${C.muted}`}>{o.userName}</span>
      </div>
      <ul className="my-2 space-y-1 text-[15px]">
        {o.lines.map((l) => (
          <li key={l.itemId} className="flex items-center gap-2">
            <img src={dishPhoto(l.dishId)} alt="" className="size-6 rounded-md object-cover" />
            <span>
              <b className="tabular-nums">{l.qty}×</b> {l.name}
            </span>
          </li>
        ))}
      </ul>
      {o.status === 'placed' && (
        <button onClick={() => advance(o.id)} className="tap mt-auto flex items-center justify-center gap-2 rounded-xl bg-turmeric py-3 font-bold text-black">
          <Flame size={18} /> Start cooking
        </button>
      )}
      {o.status === 'preparing' && (
        <button onClick={() => advance(o.id)} className="tap mt-auto flex items-center justify-center gap-2 rounded-xl bg-leaf py-3 font-bold text-white">
          <PackageCheck size={18} /> Mark ready
        </button>
      )}
      {o.status === 'ready' && (
        <div className={`mt-auto flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold ${C.chip}`}>
          <span>Shelf {o.shelf}</span>
          <span className={`tabular-nums ${t - (o.readyAt ?? t) > 10 * MIN ? 'text-chili' : C.muted}`}>waiting {fmtDur(t - (o.readyAt ?? t))}</span>
        </div>
      )}
      {o.status !== 'ready' && etaOf(o, allOps) < t && <p className="mt-1.5 text-center text-xs font-semibold text-chili">Overdue</p>}
    </div>
  )
}

function PrepList({ canteenId, groups, C, t }: { canteenId: string; groups: [number, Order[]][]; C: Theme; t: number }) {
  const advanceBatch = useApp((s) => s.advanceBatch)
  const pending = groups.map(([slot, list]) => [slot, list.filter((o) => o.status === 'placed' || o.status === 'preparing')] as const).filter(([, l]) => l.length)
  if (!pending.length) return <p className={`py-12 text-center ${C.muted}`}>Nothing left to cook. 🎉</p>
  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {pending.map(([slot, list]) => {
        const agg = new Map<string, { name: string; dishId: string; qty: number }>()
        for (const o of list) for (const l of o.lines) agg.set(l.itemId, { name: l.name, dishId: l.dishId, qty: (agg.get(l.itemId)?.qty ?? 0) + l.qty })
        const rows = [...agg.values()].sort((a, b) => b.qty - a.qty)
        const placed = list.filter((o) => o.status === 'placed').length
        return (
          <section key={slot} className={`${C.card} p-4`}>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="font-display text-xl font-bold">For {fmtTime(slot)}</h2>
              <span className={`text-xs ${C.muted}`}>
                {list.length} order{list.length === 1 ? '' : 's'} · {slot > t ? relMin(slot - t) : 'now'}
              </span>
            </div>
            <div className="mb-1 flex gap-2">
              <span className={`rounded-lg px-2 py-1 text-xs font-bold ${C.chip}`}>📦 {list.filter((o) => (o.serving ?? 'packed') === 'packed').length} to go</span>
              <span className={`rounded-lg px-2 py-1 text-xs font-bold ${C.chip}`}>🍽️ {list.filter((o) => o.serving === 'dine-in').length} dine-in</span>
            </div>
            <ul className="divide-y divide-current/10">
              {rows.map((r) => (
                <li key={r.name} className="flex items-center gap-3 py-2">
                  <img src={dishPhoto(r.dishId)} alt="" className="size-9 rounded-lg object-cover" />
                  <span className="flex-1 font-medium">{r.name}</span>
                  <span className="font-display text-2xl font-extrabold tabular-nums">×{r.qty}</span>
                </li>
              ))}
            </ul>
            {placed > 0 && (
              <button onClick={() => advanceBatch(canteenId, slot, 'placed')} className="tap mt-3 w-full rounded-xl bg-turmeric py-2.5 text-sm font-bold text-black">
                Start this batch ({placed} order{placed === 1 ? '' : 's'})
              </button>
            )}
          </section>
        )
      })}
    </div>
  )
}

function Stock({ canteenId, C }: { canteenId: string; C: Theme }) {
  const all = useApp((s) => s.menu)
  const menu = all.filter((m) => m.canteenId === canteenId)
  const setStock = useApp((s) => s.setStock)
  return (
    <div className="grid gap-2 md:grid-cols-2">
      {menu.map((m) => (
        <div key={m.id} className={`${C.card} flex items-center gap-3 p-3`}>
          <img src={dishPhoto(m.dishId)} alt="" className={`size-12 shrink-0 rounded-xl object-cover ${m.stock ? '' : 'grayscale'}`} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{m.name}</p>
            <button
              onClick={() => setStock(m.id, m.stock ? 0 : 20)}
              className={`tap mt-0.5 rounded-md px-2 py-0.5 text-[11px] font-bold ${m.stock ? 'bg-chili-50 text-chili' : 'bg-leaf text-white'}`}
            >
              {m.stock ? (m.stock <= 5 ? 'Low · mark sold out' : 'Mark sold out') : 'Sold out · restock 20'}
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button aria-label="Less" onClick={() => setStock(m.id, m.stock - 1)} className={`tap grid size-9 place-items-center rounded-lg ${C.chip}`}>
              <Minus size={16} />
            </button>
            <span className={`w-9 text-center font-display text-lg font-bold tabular-nums ${m.stock === 0 ? 'text-chili' : ''}`}>{m.stock}</span>
            <button aria-label="More" onClick={() => setStock(m.id, m.stock + 1)} className={`tap grid size-9 place-items-center rounded-lg ${C.chip}`}>
              <Plus size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}

function SettingsTab({ canteen, C }: { canteen: Canteen; C: Theme }) {
  const st = useApp((s) => s.settings)
  const set = useApp((s) => s.setSettings)
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <div className={`${C.card} p-4`}>
        <p className="font-semibold">{canteen.name}</p>
        <p className={`text-xs ${C.muted}`}>
          Open {canteen.opens}–{canteen.closes} · {blockOf(canteen).name}
        </p>
      </div>
      <SlotCapacity canteenId={canteen.id} C={C} />
      <div className={`${C.card} flex items-center justify-between gap-3 p-4`}>
        <div>
          <p className="font-semibold">Order cut-off</p>
          <p className={`text-xs ${C.muted}`}>How early students must order before their slot (all canteens)</p>
        </div>
        <div className="flex gap-1">
          {[10, 15, 20].map((m) => (
            <button key={m} onClick={() => set({ leadMin: m })} className={`tap rounded-lg px-3 py-2 text-xs font-bold ${st.leadMin === m ? 'bg-turmeric text-black' : C.chip}`}>
              {m}m
            </button>
          ))}
        </div>
      </div>
      <div className={`${C.card} flex items-center justify-between gap-3 p-4`}>
        <div>
          <p className="font-semibold">Auto-run kitchen (demo)</p>
          <p className={`text-xs ${C.muted}`}>Simulates cooks moving orders along in time for each slot</p>
        </div>
        <Toggle on={st.autoKitchen} onChange={(v) => set({ autoKitchen: v })} label="Auto-run kitchen" />
      </div>
      <div className={`${C.card} flex items-center justify-between gap-3 p-4`}>
        <div>
          <p className="font-semibold">Low-bandwidth / high-contrast mode</p>
          <p className={`text-xs ${C.muted}`}>Big type, dark screen for a busy kitchen on any old phone</p>
        </div>
        <Toggle on={st.highContrast} onChange={(v) => set({ highContrast: v })} label="High contrast" />
      </div>
    </div>
  )
}

function SlotCapacity({ canteenId, C }: { canteenId: string; C: Theme }) {
  const cap = useApp((s) => opsOf(s.ops, canteenId).slotCap)
  const setOps = useApp((s) => s.setOps)
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? String(cap)
  const limit = Number(value)
  const valid = Number.isInteger(limit) && limit >= 1 && limit <= MAX_SLOT_CAP

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || limit === cap) return
    setOps(canteenId, { slotCap: limit })
    setDraft(null)
  }

  return (
    <form onSubmit={save} className={`${C.card} flex flex-wrap items-end justify-between gap-3 p-4`}>
      <div className="min-w-0 flex-1 basis-44">
        <label htmlFor="slot-capacity" className="block font-semibold">Orders per 5-minute slot</label>
        <p className={`text-xs ${C.muted}`}>Set this canteen’s limit for new bookings.</p>
      </div>
      <div className="flex items-center gap-2">
        <input
          id="slot-capacity"
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX_SLOT_CAP}
          required
          value={value}
          onChange={(event) => setDraft(event.target.value)}
          className={`tap w-20 rounded-xl px-2 text-center font-display font-bold outline-offset-2 focus-visible:outline-2 ${C.chip}`}
        />
        <button type="submit" disabled={!valid || limit === cap} className={`tap rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${C.segOn}`}>
          Save
        </button>
      </div>
    </form>
  )
}
