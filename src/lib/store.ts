/**
 * Student and kitchen actions for the local and shared demos. Shared orders
 * are stored in Supabase. Browser state keeps the cart and student profile.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { LIVE, newOrderKey, remote, useSync, waitForStaffWrites, withRemoteResult } from './backend'
import { canteenById, canteensOf, MOCK_NAMES, SEED_SETTINGS, seedMenu, seedOps } from './seed'
import { ceilTo, isPickupSlot, MIN, slotsFor } from './time'
import { toast } from './ui'
import type { CanteenOps, CartLine, Deal, MenuItem, Order, OrderStatus, PayMethod, Serving, Settings, User } from './types'

const STORE_KEY = LIVE ? 'preserve-shared-v1' : 'preserve-v2'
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

export const MAX_SLOT_CAP = 999
const DEFAULT_OPS: CanteenOps = { slotCap: 15, delayMin: 0 }
export const opsOf = (ops: Record<string, CanteenOps>, canteenId: string) => ops[canteenId] ?? DEFAULT_OPS

/** When the order is expected on the shelf, after any kitchen delay. */
export const etaOf = (o: Order, ops: Record<string, CanteenOps>) =>
  o.status === 'ready' || o.status === 'collected' ? (o.readyAt ?? o.slotStart) : o.slotStart + opsOf(ops, o.canteenId).delayMin * MIN

/** Hot-shelf window from the deck: 10 min warm, forfeited 15 min after the slot. */
export const WARM_MIN = 10
export const NO_SHOW_MIN = 15

export function slotLoad(orders: Order[], canteenId: string, slotStart: number, loads?: Record<string, number>) {
  if (loads) return loads[`${canteenId}:${slotStart}`] ?? 0
  return orders.filter((o) => o.canteenId === canteenId && o.slotStart === slotStart && o.status !== 'forfeited' && o.status !== 'cancelled').length
}

/** Cancellation policy: the student gets this share back… */
export const REFUND_RATE = 0.5
/** …and the cancelled food is flashed to everyone else at this discount. */
export const DEAL_DISCOUNT = 0.5

/** Last moment an order can still be picked up (after this it's forfeited). */
export const collectByOf = (o: Pick<Order, 'slotStart' | 'canteenId'>, ops: Record<string, CanteenOps>, settings: Settings) =>
  o.slotStart + (settings.slotMinutes + NO_SHOW_MIN + opsOf(ops, o.canteenId).delayMin) * MIN

export const canCancel = (o: Order, t: number, ops: Record<string, CanteenOps>, settings: Settings) =>
  isActive(o) && !o.dealId && t < collectByOf(o, ops, settings)

export const isLiveDeal = (d: Deal, t: number) => d.status === 'live' && d.left > 0 && t < d.expiresAt

export type PlaceResult = { ok: true; order: Order } | { ok: false; error: string }
export type CancelResult = { ok: true; refund: number; deals: Deal[] } | { ok: false; error: string }

export interface AppState {
  clockOffset: number
  user: User | null
  orderKey: string | null
  slotLoads?: Record<string, number>
  /** Block the student is in right now (rooms change daily, so it's asked each time). */
  here: string | null
  /** Canteen used by the kitchen/counter/demo tools. */
  focusCanteenId: string | null
  menu: MenuItem[]
  ops: Record<string, CanteenOps>
  orders: Order[]
  deals: Deal[]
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
  /** Replaces the cart with these lines from one canteen (used by the Gemini assistant). */
  setCart: (canteenId: string, lines: CartLine[]) => void
  placeOrder: (slotStart: number, pay: PayMethod, serving: Serving) => Promise<PlaceResult>
  /** 50% back to the student; each line becomes a flash deal for everyone else. */
  cancelOrder: (orderId: string) => Promise<CancelResult>
  /** First to pay wins: re-checks what's left at the moment of purchase. */
  claimDeal: (dealId: string, qty: number, pay: PayMethod) => Promise<PlaceResult>
  /** Demo: a simulated student cancels one of their orders at this canteen. */
  simulateCancel: (canteenId: string) => Promise<CancelResult>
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
  resetDemo: () => Promise<boolean>
}

const freshState = () => ({
  /** 0 = real time. The demo panel can shift it for presentations. */
  clockOffset: 0,
  user: null as User | null,
  orderKey: null as string | null,
  slotLoads: LIVE ? {} as Record<string, number> : undefined,
  here: null as string | null,
  focusCanteenId: null as string | null,
  menu: seedMenu(),
  ops: seedOps(),
  orders: [] as Order[],
  deals: [] as Deal[],
  cartCanteenId: null as string | null,
  cart: [] as CartLine[],
  settings: { ...SEED_SETTINGS },
  installDismissed: false,
})

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...freshState(),

      onboard: (u) => set({
        user: { ...u, id: uid(), wallet: 500 },
        orderKey: LIVE ? newOrderKey() : null,
        here: null,
        focusCanteenId: canteensOf(u.campusId)[0]?.id ?? null,
      }),
      setCampus: (campusId) =>
        set((s) => ({
          user: s.user ? { ...s.user, campusId } : s.user,
          here: null,
          cart: [],
          cartCanteenId: null,
          focusCanteenId: canteensOf(campusId)[0]?.id ?? null,
        })),
      signOut: () => withRemoteResult(() => set({
        user: null, orderKey: null, cart: [], cartCanteenId: null, here: null,
        ...(LIVE && !useSync.getState().staff && { orders: [] }),
      })),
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
      setCart: (canteenId, lines) => {
        const menu = get().menu
        const cart = lines
          .map((l) => {
            const m = menu.find((x) => x.id === l.itemId && x.canteenId === canteenId)
            return m ? { itemId: m.id, qty: Math.max(1, Math.min(l.qty, m.stock, 10)) } : null
          })
          .filter((l): l is CartLine => !!l && l.qty > 0)
        set({ cart, cartCanteenId: cart.length ? canteenId : null })
      },

      placeOrder: async (slotStart, pay, serving) => {
        const s = get()
        const u = s.user
        const canteenId = s.cartCanteenId
        if (!u) return { ok: false, error: 'Please sign in first.' }
        if (!s.cart.length || !canteenId) return { ok: false, error: 'Your cart is empty.' }
        if (!LIVE) {
          const canteen = canteenById(canteenId)
          if (!canteen || !isPickupSlot(canteen, slotStart, now(), s.settings.leadMin, s.settings.slotMinutes))
            return { ok: false, error: 'That pickup time is no longer available. Choose another time.' }
          if (slotLoad(s.orders, canteenId, slotStart) >= opsOf(s.ops, canteenId).slotCap)
            return { ok: false, error: 'That slot just filled up. Pick the next one.' }
        }
        const lines = s.cart.map((c) => {
          const m = s.menu.find((x) => x.id === c.itemId)!
          return { itemId: m.id, dishId: m.dishId, name: m.name, qty: c.qty, price: m.price }
        })
        for (const l of lines) {
          const m = s.menu.find((x) => x.id === l.itemId)!
          if (!LIVE && m.stock < l.qty) return { ok: false, error: `${m.name} just sold out. Only ${m.stock} left.` }
        }
        const total = lines.reduce((a, l) => a + l.qty * l.price, 0)
        if (pay === 'wallet' && u.wallet < total) return { ok: false, error: 'Not enough campus wallet balance.' }
        let order: Order = {
          id: LIVE ? requestId(u.id, { canteenId, slotStart, pay, serving, cart: s.cart }) : uid(),
          token: LIVE ? '' : newToken(new Set(s.orders.map((o) => o.token))),
          canteenId,
          userId: u.id,
          userName: u.name,
          regNo: LIVE ? '' : u.regNo,
          lines,
          total,
          slotStart,
          payMethod: pay,
          serving,
          status: 'placed',
          createdAt: now(),
        }
        if (LIVE) {
          if (!s.orderKey) return { ok: false, error: 'Please start a new demo profile.' }
          const result = await remote.placeOrder(s.orderKey, order)
          if (typeof result === 'string') return { ok: false, error: result }
          order = result
          completeRequest(u.id)
        }
        const cur = get()
        withRemoteResult(() => set({
          orders: [...cur.orders.filter((o) => o.id !== order.id), order],
          cart: [],
          cartCanteenId: null,
          focusCanteenId: canteenId,
          menu: LIVE
            ? cur.menu
            : cur.menu.map((m) => {
                const l = lines.find((x) => x.itemId === m.id)
                return l ? { ...m, stock: m.stock - l.qty } : m
              }),
          ...(pay === 'wallet' && cur.user?.id === u.id && { user: { ...cur.user, wallet: cur.user.wallet - order.total } }),
        }))
        return { ok: true, order }
      },

      cancelOrder: async (orderId) => {
        const s = get()
        const o = s.orders.find((x) => x.id === orderId)
        if (!o || o.userId !== s.user?.id) return { ok: false, error: 'Order not found.' }
        return LIVE ? cancelShared(o, get, set) : applyCancel(s, o, set)
      },

      simulateCancel: async (canteenId) => {
        if (LIVE && !useSync.getState().staff) return { ok: false, error: 'Staff sign-in required.' }
        let s = get()
        const pick = () => {
          const pool = get().orders.filter((o) => o.canteenId === canteenId && o.simulated && canCancel(o, now(), get().ops, get().settings))
          return pool.find((o) => o.status === 'ready') ?? pool[Math.floor(Math.random() * pool.length)]
        }
        let o = pick()
        if (!o) {
          s.simulateRush(canteenId, 3)
          o = pick()
        }
        if (!o) return { ok: false, error: 'No open slots to simulate with.' }
        s = get()
        return LIVE ? cancelShared(o, get, set) : applyCancel(s, o, set)
      },

      claimDeal: async (dealId, qty, pay) => {
        const s = get()
        const u = s.user
        const t = now()
        const d = s.deals.find((x) => x.id === dealId)
        if (!u) return { ok: false, error: 'Please sign in first.' }
        if (!d || !isLiveDeal(d, t)) return { ok: false, error: 'Someone grabbed it first, or the deal ended.' }
        if (d.sellerId === u.id) return { ok: false, error: "That's your own cancelled order." }
        if (qty < 1 || qty > d.left) return { ok: false, error: `Only ${d.left} left. Someone was faster.` }
        const total = qty * d.dealPrice
        if (pay === 'wallet' && u.wallet < total) return { ok: false, error: 'Not enough campus wallet balance.' }
        let order: Order = {
          id: LIVE ? requestId(u.id, { dealId, qty, pay }) : uid(),
          token: LIVE ? '' : newToken(new Set(s.orders.map((o) => o.token))),
          canteenId: d.canteenId,
          userId: u.id,
          userName: u.name,
          regNo: LIVE ? '' : u.regNo,
          lines: [{ itemId: d.itemId, dishId: d.dishId, name: d.name, qty, price: d.dealPrice }],
          total,
          slotStart: d.slotStart,
          payMethod: pay,
          serving: d.serving,
          status: d.stage,
          createdAt: t,
          ...(d.stage !== 'placed' && { preparingAt: t }),
          ...(d.stage === 'ready' && { readyAt: d.readyAt ?? t, shelf: d.shelf }),
          dealId: d.id,
        }
        const claim = { orderId: order.id, userId: u.id, userName: u.name, qty, at: t }
        const left = d.left - qty
        let next: Deal = { ...d, left, status: left ? 'live' : 'sold', claims: [...d.claims, claim] }
        if (LIVE) {
          if (!s.orderKey) return { ok: false, error: 'Please start a new demo profile.' }
          const result = await remote.claimDeal(s.orderKey, d.id, qty, order)
          if (typeof result === 'string') return { ok: false, error: result }
          order = result.order
          next = result.deal
          completeRequest(u.id)
        }
        const cur = get()
        withRemoteResult(() => set({
          orders: [...cur.orders.filter((o) => o.id !== order.id), order],
          deals: cur.deals.map((x) => (x.id === d.id ? next : x)),
          ...(pay === 'wallet' && cur.user?.id === u.id && { user: { ...cur.user, wallet: cur.user.wallet - order.total } }),
          focusCanteenId: d.canteenId,
        }))
        return { ok: true, order }
      },

      setStatus: (orderId, status) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? transition(o, status, s.orders, s.deals) : o)) })),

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
              orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders, s.deals) : x))
          return { orders }
        }),

      collect: (orderId, handoverMs) =>
        set((s) => ({ orders: s.orders.map((o) => (o.id === orderId ? { ...o, status: 'collected', collectedAt: now(), handoverMs } : o)) })),

      setStock: (itemId, stock) =>
        set((s) => ({ menu: s.menu.map((m) => (m.id === itemId ? { ...m, stock: Math.max(0, stock) } : m)) })),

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
            orders = orders.map((x) => (x.id === o.id ? transition(x, to, orders, s.deals) : x))
          }
        }
        // Unclaimed flash deals end with the original pickup window.
        let deals = s.deals
        if (deals.some((d) => d.status === 'live' && t >= d.expiresAt)) {
          changed = true
          deals = deals.map((d) => (d.status === 'live' && t >= d.expiresAt ? { ...d, status: 'expired' } : d))
        }
        if (changed) set({ orders, deals })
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

      resetDemo: async () => {
        if (LIVE) {
          const error = await remote.staffSave([], true)
          if (error) {
            toast('Could not reset demo', error, 'bad')
            return false
          }
        }
        const { user, focusCanteenId, orderKey } = get()
        withRemoteResult(() => set({ ...freshState(), user: user ? { ...user, wallet: 500 } : null, focusCanteenId, orderKey }))
        return true
      },
    }),
    {
      name: STORE_KEY,
      version: 3,
      // Shared records come from the server. Persist only this profile's token
      // and order history so the pickup screen can still open offline.
      partialize: (s) => LIVE ? {
        user: s.user,
        orderKey: s.orderKey,
        cart: s.cart,
        cartCanteenId: s.cartCanteenId,
        focusCanteenId: s.focusCanteenId,
        here: s.here,
        installDismissed: s.installDismissed,
        settings: { ...SEED_SETTINGS, sound: s.settings.sound, highContrast: s.settings.highContrast },
        orders: s.orders.filter((o) => o.userId === s.user?.id),
      } as AppState : s,
      // v3: the clock follows real time by default (earlier versions started at 12:38).
      migrate: (state, version) => (version < 3 ? { ...(state as object), clockOffset: 0 } : state) as AppState,
    },
  ),
)

function byMenu(menu: MenuItem[]) {
  return (a: CartLine, b: CartLine) => menu.findIndex((m) => m.id === a.itemId) - menu.findIndex((m) => m.id === b.itemId)
}

type Setter = (partial: Partial<AppState>) => void

// Reuse the ID when the student retries the same checkout after a lost reply.
const attempts = new Map<string, { signature: string; id: string }>()
function requestId(userId: string, details: object) {
  const signature = JSON.stringify(details)
  const prior = attempts.get(userId)
  if (prior?.signature === signature) return prior.id
  const id = uid()
  attempts.set(userId, { signature, id })
  return id
}

function completeRequest(userId: string) {
  attempts.delete(userId)
}

async function cancelShared(o: Order, get: () => AppState, set: Setter): Promise<CancelResult> {
  if (o.simulated) await waitForStaffWrites()
  const result = await remote.cancelOrder(get().orderKey, o.id)
  if (typeof result === 'string') return { ok: false, error: result }
  const s = get()
  const wasCancelled = s.orders.find((x) => x.id === o.id)?.status === 'cancelled'
  const credit = !wasCancelled && o.userId === s.user?.id && o.payMethod === 'wallet'
  const ids = new Set(result.deals.map((d) => d.id))
  withRemoteResult(() => set({
    orders: s.orders.map((x) => x.id === o.id ? result.order : x),
    deals: [...s.deals.filter((d) => !ids.has(d.id)), ...result.deals],
    ...(credit && s.user && { user: { ...s.user, wallet: s.user.wallet + result.refund } }),
  }))
  return { ok: true, refund: result.refund, deals: result.deals }
}

/** Shared by the student's cancel button and the demo's simulated cancellations. */
function applyCancel(s: AppState, o: Order, set: Setter): CancelResult {
  const t = now()
  if (!canCancel(o, t, s.ops, s.settings))
    return { ok: false, error: o.dealId ? 'Flash-deal orders are final sale.' : 'This order can no longer be cancelled.' }
  const refund = Math.round(o.total * REFUND_RATE)
  const expiresAt = collectByOf(o, s.ops, s.settings)
  const stage = o.status as Deal['stage']
  const deals: Deal[] = o.lines.map((l) => ({
    id: uid(),
    canteenId: o.canteenId,
    fromOrderId: o.id,
    sellerId: o.userId,
    itemId: l.itemId,
    dishId: l.dishId,
    name: l.name,
    price: l.price,
    // Rounded down so the buyer always gets at least the advertised discount.
    dealPrice: Math.floor(l.price * (1 - DEAL_DISCOUNT)),
    qty: l.qty,
    left: l.qty,
    slotStart: o.slotStart,
    serving: o.serving ?? 'packed',
    stage,
    shelf: o.shelf,
    readyAt: o.readyAt,
    createdAt: t,
    expiresAt,
    status: 'live',
    claims: [],
  }))
  const mine = s.user && o.userId === s.user.id
  set({
    orders: s.orders.map((x) => (x.id === o.id ? { ...x, status: 'cancelled', cancelledAt: t, refund } : x)),
    deals: [...s.deals, ...deals],
    ...(mine && o.payMethod === 'wallet' && s.user && { user: { ...s.user, wallet: s.user.wallet + refund } }),
  })
  return { ok: true, refund, deals }
}

function transition(o: Order, to: OrderStatus, all: Order[], deals: Deal[] = []): Order {
  const t = now()
  switch (to) {
    case 'preparing':
      return { ...o, status: to, preparingAt: t }
    case 'ready': {
      // Shelves still holding flash-deal food stay reserved for whoever claims it.
      const held = deals.filter((d) => d.status === 'live' && d.canteenId === o.canteenId && d.shelf).map((d) => d.shelf)
      const used = new Set([...held, ...all.filter((x) => x.status === 'ready' && x.canteenId === o.canteenId).map((x) => x.shelf)])
      const shelf = SHELVES.find((sh) => !used.has(sh)) ?? 'Counter'
      return { ...o, status: to, readyAt: t, shelf, preparingAt: o.preparingAt ?? t }
    }
    case 'collected':
      return { ...o, status: to, collectedAt: t, handoverMs: o.handoverMs ?? 5000 + (hash(o.token) % 9000) }
    case 'forfeited':
      return { ...o, status: to, forfeitedAt: t }
    case 'cancelled':
      return { ...o, status: to, cancelledAt: t }
    default:
      return { ...o, status: to }
  }
}

/** Current time on the demo clock. */
export function now(): number {
  return Date.now() + useApp.getState().clockOffset
}

// Local mode shares the whole store across tabs. In shared mode the server
// owns orders and only the on-device student profile needs cross-tab updates.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE_KEY) return
    if (!LIVE) {
      void useApp.persist.rehydrate()
      return
    }
    if (!e.newValue) return
    const { user, orderKey } = JSON.parse(e.newValue).state as Pick<AppState, 'user' | 'orderKey'>
    const current = useApp.getState()
    if (current.orderKey !== orderKey || JSON.stringify(current.user) !== JSON.stringify(user)) {
      withRemoteResult(() => useApp.setState({
        user,
        orderKey,
        ...(orderKey !== current.orderKey && !useSync.getState().staff && { orders: [], cart: [], cartCanteenId: null }),
      }))
    }
  })
}
