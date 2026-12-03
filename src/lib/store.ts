/**
 * The whole "backend" for the prototype. Every action here maps 1:1 to a future
 * API call / Postgres function (see README → Production stack). State persists to
 * localStorage and syncs across tabs/iframes via the `storage` event.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { canteenById, canteensOf, MOCK_NAMES, SEED_SETTINGS, seedMenu, seedOps } from './seed'
import { ceilTo, MIN, slotsFor } from './time'
import type { CanteenOps, CartLine, MenuItem, Order, OrderStatus, PayMethod, Serving, Settings, User } from './types'

const STORE_KEY = 'preserve-v2'
const SHELVES = ['A', 'B', 'C', 'D', 'E'].flatMap((r) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `${r}${n}`))
const TOKEN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

function newToken(existing: Set<string>) {
  for (;;) {
    let t = 'PS-'
    for (let i = 0; i < 3; i++) t += TOKEN_ALPHABET[Math.floor(Math.random() * TOKEN_ALPHABET.length)]
    if (!existing.has(t)) return t
  }
}

const maxPrep = (o: Order, menu: MenuItem[]) => Math.max(2, ...o.lines.map((l) => menu.find((m) => m.id === l.itemId)?.prepMin ?? 3))

export const isActive = (o: Order) => o.status === 'placed' || o.status === 'preparing' || o.status === 'ready'

const DEFAULT_OPS: CanteenOps = { slotCap: 15, delayMin: 0 }
export const opsOf = (ops: Record<string, CanteenOps>, canteenId: string) => ops[canteenId] ?? DEFAULT_OPS

/** When the order is expected on the shelf, after any kitchen delay. */
export const etaOf = (o: Order, ops: Record<string, CanteenOps>) =>
  o.status === 'ready' || o.status === 'collected' ? (o.readyAt ?? o.slotStart) : o.slotStart + opsOf(ops, o.canteenId).delayMin * MIN

/** Hot-shelf window from the deck: 10 min warm, forfeited 15 min after the slot. */
export const WARM_MIN = 10
export const NO_SHOW_MIN = 15

export function slotLoad(orders: Order[], canteenId: string, slotStart: number) {
  return orders.filter((o) => o.canteenId === canteenId && o.slotStart === slotStart && o.status !== 'forfeited').length
}

export type PlaceResult = { ok: true; order: Order } | { ok: false; error: string }

interface AppState {
  clockOffset: number
  user: User | null
  /** Block the student is in right now (rooms change daily, so it's asked each time). */
  here: string | null
  /** Canteen used by the kitchen/counter/demo tools. */
  focusCanteenId: string | null
  menu: MenuItem[]
  ops: Record<string, CanteenOps>
  orders: Order[]
  cartCanteenId: string | null
  cart: CartLine[]
  settings: Settings
  installDismissed: boolean

  onboard: (u: Omit<User, 'id' | 'wallet'>) => void
  setCampus: (campusId: string) => void
  signOut: () => void
  setHere: (blockId: string | null) => void
  setFocus: (canteenId: string) => void
  /** Returns false when the cart holds another canteen's items. */
  addToCart: (itemId: string, delta: number) => boolean
  replaceCartWith: (itemId: string) => void
  clearCart: () => void
  placeOrder: (slotStart: number, pay: PayMethod, serving: Serving) => PlaceResult
  setStatus: (orderId: string, status: OrderStatus) => void
  advance: (orderId: string) => void
  advanceBatch: (canteenId: string, slotStart: number, from: OrderStatus) => void
  collect: (orderId: string, handoverMs: number) => void
  setStock: (itemId: string, stock: number) => void
  setOps: (canteenId: string, patch: Partial<CanteenOps>) => void
  setSettings: (patch: Partial<Settings>) => void
  setClock: (demoMs: number | null) => void
  shiftClock: (minutes: number) => void
  tick: () => void
  simulateRush: (canteenId: string, n: number) => { placed: number; rerouted: number; rejected: number }
  dismissInstall: () => void
  resetDemo: () => void
}

const freshState = () => ({
  /** 0 = real time. The demo panel can shift it for presentations. */
  clockOffset: 0,
  user: null as User | null,
  here: null as string | null,
  focusCanteenId: null as string | null,
  menu: seedMenu(),
  ops: seedOps(),
  orders: [] as Order[],
  cartCanteenId: null as string | null,
  cart: [] as CartLine[],
  settings: { ...SEED_SETTINGS },
  installDismissed: false,
})

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...freshState(),

      onboard: (u) => set({ user: { ...u, id: uid(), wallet: 500 }, here: null, focusCanteenId: canteensOf(u.campusId)[0]?.id ?? null }),
      setCampus: (campusId) =>
        set((s) => ({
          user: s.user ? { ...s.user, campusId } : s.user,
          here: null,
          cart: [],
          cartCanteenId: null,
          focusCanteenId: canteensOf(campusId)[0]?.id ?? null,
        })),
      signOut: () => set({ user: null, cart: [], cartCanteenId: null, here: null }),
      setHere: (here) => set({ here }),
      setFocus: (focusCanteenId) => set({ focusCanteenId }),

      addToCart: (itemId, delta) => {
        const s = get()
        const item = s.menu.find((m) => m.id === itemId)
        if (!item) return true
        if (s.cart.length && s.cartCanteenId && s.cartCanteenId !== item.canteenId) return false
        const cur = s.cart.find((c) => c.itemId === itemId)?.qty ?? 0
        const qty = Math.max(0, Math.min(item.stock, cur + delta, 10))
        const rest = s.cart.filter((c) => c.itemId !== itemId)
        const cart = qty ? [...rest, { itemId, qty }].sort(byMenu(s.menu)) : rest
        set({ cart, cartCanteenId: cart.length ? item.canteenId : null })
        return true
      },
      replaceCartWith: (itemId) => {
        const item = get().menu.find((m) => m.id === itemId)
        if (item) set({ cart: [{ itemId, qty: 1 }], cartCanteenId: item.canteenId })
      },
      clearCart: () => set({ cart: [], cartCanteenId: null }),

      placeOrder: (slotStart, pay, serving) => {
        const s = get()
        const u = s.user
        const canteenId = s.cartCanteenId
        if (!u) return { ok: false, error: 'Please sign in first.' }
        if (!s.cart.length || !canteenId) return { ok: false, error: 'Your cart is empty.' }
        if (slotLoad(s.orders, canteenId, slotStart) >= opsOf(s.ops, canteenId).slotCap)
          return { ok: false, error: 'That slot just filled up. Pick the next one.' }
        const lines = s.cart.map((c) => {
          const m = s.menu.find((x) => x.id === c.itemId)!
          return { itemId: m.id, dishId: m.dishId, name: m.name, qty: c.qty, price: m.price }
        })
        for (const l of lines) {
          const m = s.menu.find((x) => x.id === l.itemId)!
          if (m.stock < l.qty) return { ok: false, error: `${m.name} just sold out. Only ${m.stock} left.` }
        }
        const total = lines.reduce((a, l) => a + l.qty * l.price, 0)
        if (pay === 'wallet' && u.wallet < total) return { ok: false, error: 'Not enough campus wallet balance.' }
        const order: Order = {
          id: uid(),
          token: newToken(new Set(s.orders.map((o) => o.token))),
          canteenId,
          userId: u.id,
          userName: u.name,
          regNo: u.regNo,
          lines,
          total,
          slotStart,
          payMethod: pay,
          serving,
          status: 'placed',
          createdAt: now(),
        }
        set({
          orders: [...s.orders, order],
          cart: [],
          cartCanteenId: null,
          focusCanteenId: canteenId,
          menu: s.menu.map((m) => {
            const l = lines.find((x) => x.itemId === m.id)
            return l ? { ...m, stock: m.stock - l.qty } : m
          }),
          user: pay === 'wallet' ? { ...u, wallet: u.wallet - total } : u,
        })
        return { ok: true, order }
      },

      setStatus: (orderId, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? transition(o, status, s.orders) : o)) })),

      advance: (orderId) => {
        const o = get().orders.find((x) => x.id === orderId)
        const next: Partial<Record<OrderStatus, OrderStatus>> = { placed: 'preparing', preparing: 'ready' }
        const to = o && next[o.status]
        if (to) get().setStatus(orderId, to)
      },

      advanceBatch: (canteenId, slotStart, from) =>
        set((s) => {
          const to: OrderStatus = from === 'placed' ? 'preparing' : 'ready'
          let orders = s.orders
          for (const o of s.orders)
            if (o.canteenId === canteenId && o.slotStart === slotStart && o.status === from)
              orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders) : x))
          return { orders }
        }),

      collect: (orderId, handoverMs) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: 'collected', collectedAt: now(), handoverMs } : o)) })),

      setStock: (itemId, stock) => set((s) => ({ menu: s.menu.map((m) => (m.id === itemId ? { ...m, stock: Math.max(0, stock) } : m)) })),
      setOps: (canteenId, patch) => set((s) => ({ ops: { ...s.ops, [canteenId]: { ...opsOf(s.ops, canteenId), ...patch } } })),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      setClock: (demoMs) => set({ clockOffset: demoMs === null ? 0 : demoMs - Date.now() }),
      shiftClock: (minutes) => set((s) => ({ clockOffset: s.clockOffset + minutes * MIN })),

      tick: () => {
        const s = get()
        const t = now()
        let changed = false
        let orders = s.orders
        for (const o of s.orders) {
          let to: OrderStatus | null = null
          const delay = opsOf(s.ops, o.canteenId).delayMin
          const eta = etaOf(o, s.ops)
          if (o.status === 'ready' && t > o.slotStart + (s.settings.slotMinutes + NO_SHOW_MIN + delay) * MIN) to = 'forfeited'
          else if (o.simulated && o.status === 'ready' && t >= (o.readyAt ?? t) + (30 + (hash(o.token) % 200)) * 1000) to = 'collected'
          else if (s.settings.autoKitchen) {
            if (o.status === 'placed' && t >= eta - (maxPrep(o, s.menu) + 2) * MIN) to = 'preparing'
            else if (o.status === 'preparing' && t >= eta - MIN) to = 'ready'
          }
          if (to) {
            changed = true
            orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders) : x))
          }
        }
        if (changed) set({ orders })
      },

      simulateRush: (canteenId, n) => {
        const s = get()
        const t = now()
        const c = canteenById(canteenId)
        if (!c) return { placed: 0, rerouted: 0, rejected: n }
        const cap = opsOf(s.ops, canteenId).slotCap
        // Demand piles onto the slots right after the next class change (:00 / :30).
        const bell = ceilTo(t + s.settings.leadMin * MIN, 30)
        const all = slotsFor(c, t, s.settings.leadMin, s.settings.slotMinutes)
        const slots = all.filter((x) => x >= bell).length >= 3 ? all.filter((x) => x >= bell) : all
        if (!slots.length) return { placed: 0, rerouted: 0, rejected: n }
        const load = new Map(slots.map((x) => [x, slotLoad(s.orders, canteenId, x)]))
        const menu = s.menu.map((m) => ({ ...m }))
        const mine = menu.filter((m) => m.canteenId === canteenId)
        const tokens = new Set(s.orders.map((o) => o.token))
        const created: Order[] = []
        let rerouted = 0
        let rejected = 0
        for (let i = 0; i < n; i++) {
          const r = Math.random()
          const want = Math.min(slots.length - 1, r < 0.5 ? 0 : r < 0.78 ? 1 : r < 0.9 ? 2 : Math.floor(Math.random() * slots.length))
          let idx = want
          while (idx < slots.length && (load.get(slots[idx]) ?? 0) >= cap) idx++
          const avail = mine.filter((m) => m.stock > 0)
          if (idx >= slots.length || !avail.length) {
            rejected++
            continue
          }
          const lines: Order['lines'] = []
          for (let k = 0; k < 1 + Math.floor(Math.random() * 2.4); k++) {
            const m = avail[Math.floor(Math.random() * avail.length)]
            if (m.stock < 1) continue
            m.stock--
            const ex = lines.find((l) => l.itemId === m.id)
            if (ex) ex.qty++
            else lines.push({ itemId: m.id, dishId: m.dishId, name: m.name, qty: 1, price: m.price })
          }
          if (!lines.length) {
            rejected++
            continue
          }
          if (idx !== want) rerouted++
          load.set(slots[idx], (load.get(slots[idx]) ?? 0) + 1)
          const token = newToken(tokens)
          tokens.add(token)
          created.push({
            id: uid(),
            token,
            canteenId,
            userId: 'sim',
            userName: MOCK_NAMES[Math.floor(Math.random() * MOCK_NAMES.length)],
            regNo: String(12200000 + Math.floor(Math.random() * 99999)),
            lines,
            total: lines.reduce((a, l) => a + l.qty * l.price, 0),
            slotStart: slots[idx],
            payMethod: Math.random() < 0.6 ? 'upi' : 'wallet',
            serving: Math.random() < 0.7 ? 'packed' : 'dine-in',
            status: 'placed',
            createdAt: t - Math.floor(Math.random() * 8 * MIN),
            simulated: true,
            rerouted: idx !== want,
          })
        }
        set({ orders: [...s.orders, ...created], menu })
        return { placed: created.length, rerouted, rejected }
      },

      dismissInstall: () => set({ installDismissed: true }),

      resetDemo: () => {
        const { user, focusCanteenId } = get()
        set({ ...freshState(), user: user ? { ...user, wallet: 500 } : null, focusCanteenId })
      },
    }),
    {
      name: STORE_KEY,
      version: 3,
      // v3: the clock follows real time by default (earlier versions started at 12:38).
      migrate: (state, version) => (version < 3 ? { ...(state as object), clockOffset: 0 } : state) as AppState,
    },
  ),
)

function byMenu(menu: MenuItem[]) {
  return (a: CartLine, b: CartLine) => menu.findIndex((m) => m.id === a.itemId) - menu.findIndex((m) => m.id === b.itemId)
}

function transition(o: Order, to: OrderStatus, all: Order[]): Order {
  const t = now()
  switch (to) {
    case 'preparing':
      return { ...o, status: to, preparingAt: t }
    case 'ready': {
      const used = new Set(all.filter((x) => x.status === 'ready' && x.canteenId === o.canteenId).map((x) => x.shelf))
      const shelf = SHELVES.find((sh) => !used.has(sh)) ?? 'Counter'
      return { ...o, status: to, readyAt: t, shelf, preparingAt: o.preparingAt ?? t }
    }
    case 'collected':
      return { ...o, status: to, collectedAt: t, handoverMs: o.handoverMs ?? 5000 + (hash(o.token) % 9000) }
    case 'forfeited':
      return { ...o, status: to, forfeitedAt: t }
    default:
      return { ...o, status: to }
  }
}

/** Current time on the demo clock. */
export function now(): number {
  return Date.now() + useApp.getState().clockOffset
}

// Cross-tab / iframe sync: other documents write → we re-read.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORE_KEY) useApp.persist.rehydrate()
  })
}
