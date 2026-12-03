import type { SupabaseClient } from '@supabase/supabase-js'
import { create } from 'zustand'
import type { Deal, Order } from './types'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export const LIVE = Boolean(url && key)
let client: Promise<SupabaseClient> | undefined
export function getClient() {
  return client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url, key, { auth: { detectSessionInUrl: false } }),
  )
}

type DocKind = 'order' | 'deal' | 'stock' | 'ops' | 'clock' | 'settings'
interface DocRow {
  kind: DocKind
  id: string
  data: unknown
}

export type DocChange = DocRow & { before: unknown }
interface Snapshot {
  staff: boolean
  rows: DocRow[]
  loads: Record<string, number>
}

type SyncState = 'local' | 'connecting' | 'live' | 'offline'

export const useSync = create<{ state: SyncState; staff: boolean }>(() => ({
  state: LIVE ? 'connecting' : 'local',
  staff: false,
}))

export function newOrderKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('')
}

let mutationVersion = 0
let mutations = 0
let applyingResult = false
export const syncVersion = () => mutationVersion
export const mutationInProgress = () => mutations > 0

export const applyingRemoteResult = () => applyingResult

export function withRemoteResult(apply: () => void) {
  applyingResult = true
  try {
    apply()
  } finally {
    applyingResult = false
  }
}

async function rpc<T>(name: string, args: Record<string, unknown>) {
  const client = await getClient()
  const { data, error } = await client.rpc(name, args).abortSignal(AbortSignal.timeout(8000))
  if (error) {
    if (!error.code) throw new Error('Could not reach the shared demo. Check your connection and try again.')
    throw new Error(error.message)
  }
  return data as T
}

async function mutate<T>(name: string, args: Record<string, unknown>): Promise<T | string> {
  mutations++
  mutationVersion++
  try {
    return await rpc<T>(name, args)
  } catch (e) {
    return e instanceof Error ? e.message : 'Could not reach the shared demo.'
  } finally {
    mutations--
    mutationVersion++
  }
}

let staffWrites: Promise<unknown> = Promise.resolve()
export const waitForStaffWrites = () => staffWrites

export const remote = {
  snapshot: (key: string | null) => rpc<Snapshot>('demo_snapshot', { p_key: key }),
  staffSave(changes: DocChange[], reset = false) {
    const next = staffWrites.then(() => mutate<null>('demo_staff_save', { p_changes: changes, p_reset: reset }))
    staffWrites = next
    return next
  },
  placeOrder: (key: string, order: Order) => mutate<Order>('demo_place_order', { p_key: key, p_order: order }),
  cancelOrder: (key: string | null, id: string) => mutate<{ order: Order; deals: Deal[]; refund: number }>('demo_cancel_order', { p_key: key, p_id: id }),
  claimDeal: (key: string, dealId: string, qty: number, order: Order) =>
    mutate<{ order: Order; deal: Deal }>('demo_claim_deal', { p_key: key, p_deal_id: dealId, p_qty: qty, p_order: order }),
}
