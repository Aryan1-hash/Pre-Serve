import { applyingRemoteResult, getClient, LIVE, mutationInProgress, remote, syncVersion, useSync, type DocChange } from './backend'
import { SEED_SETTINGS, seedMenu, seedOps } from './seed'
import { useApp, type AppState } from './store'
import type { CanteenOps, Deal, Order, Settings } from './types'
import { toast } from './ui'

let applying = false
let writes = 0
let refreshPending = false
let authVersion = 0

const sharedSettings = ({ leadMin, autoKitchen }: Settings) => ({ leadMin, autoKitchen })
const stock = (n: number) => ({ stock: n })
const clock = (offset: number) => ({ offset })

function changesOf(s: AppState, prev: AppState) {
  const changes: DocChange[] = []
  function compare<T extends { id: string }>(kind: 'order' | 'deal', next: T[], before: T[]) {
    if (next === before) return
    const previousById = new Map(before.map((row) => [row.id, row]))
    for (const row of next) {
      const old = previousById.get(row.id)
      // Student RPCs publish their own result, so the store suppresses this
      // subscriber when applying a response.
      if (row !== old) changes.push({ kind, id: row.id, before: old ?? null, data: row })
    }
  }

  compare('order', s.orders, prev.orders)
  compare('deal', s.deals, prev.deals)
  if (s.menu !== prev.menu) {
    const previous = new Map(prev.menu.map((m) => [m.id, m.stock]))
    for (const m of s.menu) {
      const before = previous.get(m.id)
      if (before !== undefined && m.stock !== before) changes.push({ kind: 'stock', id: m.id, before: stock(before), data: stock(m.stock) })
    }
  }
  if (s.ops !== prev.ops) {
    for (const [id, data] of Object.entries(s.ops)) {
      if (data !== prev.ops[id]) changes.push({ kind: 'ops', id, before: prev.ops[id] ?? null, data })
    }
  }
  if (s.clockOffset !== prev.clockOffset) changes.push({ kind: 'clock', id: 'global', before: clock(prev.clockOffset), data: clock(s.clockOffset) })
  if (s.settings.leadMin !== prev.settings.leadMin || s.settings.autoKitchen !== prev.settings.autoKitchen) {
    changes.push({ kind: 'settings', id: 'global', before: sharedSettings(prev.settings), data: sharedSettings(s.settings) })
  }
  return changes
}

async function refresh() {
  if (refreshPending || writes || mutationInProgress()) return
  refreshPending = true
  const key = useApp.getState().orderKey
  const version = syncVersion()
  const auth = authVersion
  try {
    const snapshot = await remote.snapshot(key)
    if (writes || version !== syncVersion() || auth !== authVersion || key !== useApp.getState().orderKey) return
    const orders: Order[] = []
    const deals: Deal[] = []
    const ops = seedOps()
    const stocks = new Map<string, number>()
    let clockOffset = 0
    let settings = sharedSettings(SEED_SETTINGS)
    for (const row of snapshot.rows) {
      switch (row.kind) {
        case 'order':
          orders.push(row.data as Order)
          break
        case 'deal':
          deals.push(row.data as Deal)
          break
        case 'ops':
          ops[row.id] = row.data as CanteenOps
          break
        case 'stock':
          stocks.set(row.id, (row.data as { stock: number }).stock)
          break
        case 'clock':
          clockOffset = (row.data as { offset: number }).offset
          break
        case 'settings':
          settings = row.data as typeof settings
          break
      }
    }

    applying = true
    useApp.setState((s) => ({
      orders,
      deals,
      clockOffset,
      ops,
      slotLoads: snapshot.loads,
      menu: seedMenu().map((m) => ({ ...m, stock: stocks.get(m.id) ?? m.stock })),
      settings: { ...s.settings, ...settings },
    }))
    useSync.setState({ state: 'live', staff: snapshot.staff })
  } catch {
    useSync.setState({ state: 'offline' })
  } finally {
    applying = false
    refreshPending = false
  }
}

export async function startSync() {
  if (!LIVE) return
  const client = await getClient()
  useApp.subscribe((s, prev) => {
    if (applying || !useSync.getState().staff || applyingRemoteResult()) return
    const changes = changesOf(s, prev)
    if (!changes.length) return
    writes++
    void remote.staffSave(changes).then((error) => {
      if (error) toast('Kitchen update failed', error, 'bad')
      writes--
      if (!writes) void refresh()
    })
  })

  client.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'TOKEN_REFRESHED') authVersion++
    if (event === 'SIGNED_OUT') {
      useSync.setState({ staff: false })
      useApp.setState({ orders: [], deals: [] })
    }
    if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'SIGNED_OUT') setTimeout(() => { void refresh() }, 0)
  })
  window.addEventListener('online', () => { void refresh() })
  window.addEventListener('focus', () => { void refresh() })
  window.setInterval(() => { void refresh() }, 1800)
}
