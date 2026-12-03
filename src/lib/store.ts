/**
 * The whole "backend" for the prototype. Every action here maps 1:1 to a future
 * API call / Postgres function (see README → Production stack). State persists to
 * localStorage and syncs across tabs/iframes via the `storage` event.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEMO_USER, MOCK_NAMES, SEED_MENU, SEED_SETTINGS } from './seed'
import { MIN, openSlots, orderableBreaks, todayAt } from './time'
import type { CartLine, MenuItem, Order, OrderStatus, PayMethod, Settings, User } from './types'

const STORE_KEY = 'preserve-v1'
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

const maxPrep = (o: Order, menu: MenuItem[]) =>
  Math.max(2, ...o.lines.map((l) => menu.find((m) => m.id === l.itemId)?.prepMin ?? 3))

export const isActive = (o: Order) => o.status === 'placed' || o.status === 'preparing' || o.status === 'ready'

/** When the order is expected on the shelf, after any kitchen delay. */
export const etaOf = (o: Order, s: Settings) =>
  o.status === 'ready' || o.status === 'collected' ? (o.readyAt ?? o.slotStart) : o.slotStart + s.delayMin * MIN

/** Hot-shelf window from the deck: 10 min warm, forfeited 15 min after the slot. */
export const WARM_MIN = 10
export const NO_SHOW_MIN = 15

export function slotLoad(orders: Order[], slotStart: number) {
  return orders.filter((o) => o.slotStart === slotStart && o.status !== 'forfeited').length
}

export type PlaceResult = { ok: true; order: Order } | { ok: false; error: string }

interface AppState {
  clockOffset: number
  user: User | null
  menu: MenuItem[]
  orders: Order[]
  cart: CartLine[]
  settings: Settings
  installDismissed: boolean

  onboard: (u: Omit<User, 'id' | 'wallet'>) => void
  signOut: () => void
  addToCart: (itemId: string, delta: number) => void
  clearCart: () => void
  placeOrder: (slotStart: number, pay: PayMethod) => PlaceResult
  setStatus: (orderId: string, status: OrderStatus) => void
  advance: (orderId: string) => void
  advanceBatch: (slotStart: number, from: OrderStatus) => void
  collect: (orderId: string, handoverMs: number) => void
  setStock: (itemId: string, stock: number) => void
  setSettings: (patch: Partial<Settings>) => void
  setClock: (demoMs: number | null) => void
  shiftClock: (minutes: number) => void
  tick: () => void
  simulateRush: (n: number) => { placed: number; rerouted: number; rejected: number; firstSlot?: number }
  dismissInstall: () => void
  resetDemo: () => void
}

const freshState = () => ({
  clockOffset: todayAt('12:38') - Date.now(),
  user: null as User | null,
  menu: SEED_MENU.map((m) => ({ ...m })),
  orders: [] as Order[],
  cart: [] as CartLine[],
  settings: { ...SEED_SETTINGS },
  installDismissed: false,
})

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...freshState(),

      onboard: (u) => set({ user: { ...u, id: uid(), wallet: 500 } }),
      signOut: () => set({ user: null, cart: [] }),

      addToCart: (itemId, delta) =>
        set((s) => {
          const item = s.menu.find((m) => m.id === itemId)
          if (!item) return s
          const cur = s.cart.find((c) => c.itemId === itemId)?.qty ?? 0
          const qty = Math.max(0, Math.min(item.stock, cur + delta, 10))
          const rest = s.cart.filter((c) => c.itemId !== itemId)
          return { cart: qty ? [...rest, { itemId, qty }].sort(byMenu(s.menu)) : rest }
        }),
      clearCart: () => set({ cart: [] }),

      placeOrder: (slotStart, pay) => {
        const s = get()
        const u = s.user
        if (!u) return { ok: false, error: 'Please sign in first.' }
        if (!s.cart.length) return { ok: false, error: 'Your cart is empty.' }
        if (slotLoad(s.orders, slotStart) >= s.settings.slotCap)
          return { ok: false, error: 'That slot just filled up. Pick the next one.' }
        const lines = s.cart.map((c) => {
          const m = s.menu.find((x) => x.id === c.itemId)!
          return { itemId: m.id, name: m.name, emoji: m.emoji, qty: c.qty, price: m.price }
        })
        for (const l of lines) {
          const m = s.menu.find((x) => x.id === l.itemId)!
          if (m.stock < l.qty) return { ok: false, error: `${m.name} just sold out. Only ${m.stock} left.` }
        }
        const total = lines.reduce((a, l) => a + l.qty * l.price, 0)
        if (pay === 'wallet' && u.wallet < total) return { ok: false, error: 'Not enough campus wallet balance.' }
        const t = now()
        const order: Order = {
          id: uid(),
          token: newToken(new Set(s.orders.map((o) => o.token))),
          userId: u.id,
          userName: u.name,
          roll: u.roll,
          lines,
          total,
          slotStart,
          payMethod: pay,
          status: 'placed',
          createdAt: t,
        }
        set({
          orders: [...s.orders, order],
          cart: [],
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
        if (!o) return
        const next: Partial<Record<OrderStatus, OrderStatus>> = { placed: 'preparing', preparing: 'ready' }
        const to = next[o.status]
        if (to) get().setStatus(orderId, to)
      },

      advanceBatch: (slotStart, from) =>
        set((s) => {
          const to: OrderStatus = from === 'placed' ? 'preparing' : 'ready'
          let orders = s.orders
          for (const o of s.orders)
            if (o.slotStart === slotStart && o.status === from)
              orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders) : x))
          return { orders }
        }),

      collect: (orderId, handoverMs) =>
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, status: 'collected', collectedAt: now(), handoverMs } : o,
          ),
        })),

      setStock: (itemId, stock) =>
        set((s) => ({ menu: s.menu.map((m) => (m.id === itemId ? { ...m, stock: Math.max(0, stock) } : m)) })),

      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      setClock: (demoMs) => set({ clockOffset: demoMs === null ? 0 : demoMs - Date.now() }),
      shiftClock: (minutes) => set((s) => ({ clockOffset: s.clockOffset + minutes * MIN })),

      tick: () => {
        const s = get()
        const t = now()
        const { settings, menu } = s
        let changed = false
        let orders = s.orders
        for (const o of s.orders) {
          let to: OrderStatus | null = null
          const eta = etaOf(o, settings)
          if (o.status === 'ready' && t > o.slotStart + (settings.slotMinutes + NO_SHOW_MIN) * MIN + settings.delayMin * MIN) {
            to = 'forfeited'
          } else if (o.simulated && o.status === 'ready' && t >= (o.readyAt ?? t) + (30 + (hash(o.token) % 200)) * 1000) {
            to = 'collected'
          } else if (settings.autoKitchen) {
            if (o.status === 'placed' && t >= eta - (maxPrep(o, menu) + 2) * MIN) to = 'preparing'
            else if (o.status === 'preparing' && t >= eta - 1 * MIN) to = 'ready'
          }
          if (to) {
            changed = true
            orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders) : x))
          }
        }
        if (changed) set({ orders })
      },

      simulateRush: (n) => {
        const s = get()
        const t = now()
        const br = orderableBreaks(t, s.settings.leadMin, s.settings.slotMinutes)[0]
        if (!br) return { placed: 0, rerouted: 0, rejected: n }
        const slots = openSlots(br, t, s.settings.leadMin, s.settings.slotMinutes)
        const load = new Map(slots.map((x) => [x, slotLoad(s.orders, x)]))
        const menu = s.menu.map((m) => ({ ...m }))
        const tokens = new Set(s.orders.map((o) => o.token))
        const created: Order[] = []
        let rerouted = 0
        let rejected = 0
        for (let i = 0; i < n; i++) {
          // Most students want the very first slot after the bell.
          const r = Math.random()
          const want = r < 0.5 ? 0 : r < 0.78 ? 1 : r < 0.9 ? 2 : Math.floor(Math.random() * slots.length)
          let idx = Math.min(want, slots.length - 1)
          while (idx < slots.length && (load.get(slots[idx]) ?? 0) >= s.settings.slotCap) idx++
          if (idx >= slots.length) {
            rejected++
            continue
          }
          const avail = menu.filter((m) => m.stock > 0)
          if (!avail.length) {
            rejected++
            continue
          }
          const lines = Array.from({ length: 1 + Math.floor(Math.random() * 2.4) }, () => {
            const m = avail[Math.floor(Math.random() * avail.length)]
            return { itemId: m.id, name: m.name, emoji: m.emoji, qty: 1, price: m.price }
          })
            .reduce<Order['lines']>((acc, l) => {
              const ex = acc.find((a) => a.itemId === l.itemId)
              if (ex) ex.qty++
              else acc.push(l)
              return acc
            }, [])
            .filter((l) => {
              const m = menu.find((x) => x.id === l.itemId)!
              if (m.stock < l.qty) return false
              m.stock -= l.qty
              return true
            })
          if (!lines.length) {
            rejected++
            continue
          }
          if (idx !== want) rerouted++
          load.set(slots[idx], (load.get(slots[idx]) ?? 0) + 1)
          const token = newToken(tokens)
          tokens.add(token)
          const name = MOCK_NAMES[Math.floor(Math.random() * MOCK_NAMES.length)]
          created.push({
            id: uid(),
            token,
            userId: 'sim',
            userName: name,
            roll: `2${2 + Math.floor(Math.random() * 3)}B${['CS', 'EC', 'ME', 'BA'][i % 4]}${1000 + Math.floor(Math.random() * 900)}`,
            lines,
            total: lines.reduce((a, l) => a + l.qty * l.price, 0),
            slotStart: slots[idx],
            payMethod: Math.random() < 0.6 ? 'upi' : 'wallet',
            status: 'placed',
            createdAt: t - Math.floor(Math.random() * 8 * MIN),
            simulated: true,
            rerouted: idx !== want,
          })
        }
        set({ orders: [...s.orders, ...created], menu })
        return { placed: created.length, rerouted, rejected, firstSlot: slots[0] }
      },

      dismissInstall: () => set({ installDismissed: true }),

      resetDemo: () => {
        const user = get().user
        set({ ...freshState(), user: user ? { ...user, wallet: 500 } : null })
      },
    }),
    { name: STORE_KEY, version: 1 },
  ),
)

function byMenu(menu: MenuItem[]) {
  return (a: CartLine, b: CartLine) =>
    menu.findIndex((m) => m.id === a.itemId) - menu.findIndex((m) => m.id === b.itemId)
}

function transition(o: Order, to: OrderStatus, all: Order[]): Order {
  const t = now()
  switch (to) {
    case 'preparing':
      return { ...o, status: to, preparingAt: t }
    case 'ready': {
      const used = new Set(all.filter((x) => x.status === 'ready').map((x) => x.shelf))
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

export { DEMO_USER }
