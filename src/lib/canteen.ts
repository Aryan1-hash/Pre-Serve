import { blockOf, walkMin } from './seed'
import { opsOf, slotLoad, useApp } from './store'
import { openState, slotsFor } from './time'
import type { Canteen } from './types'

export type Busy = 'Quiet' | 'Moderate' | 'Busy'

/** Live, derived view of a canteen for the student UI. */
export function useCanteenLive(c: Canteen, t: number) {
  const orders = useApp((s) => s.orders)
  const slotLoads = useApp((s) => s.slotLoads)
  const ops = useApp((s) => opsOf(s.ops, c.id))
  const settings = useApp((s) => s.settings)
  const here = useApp((s) => s.here)
  const slots = slotsFor(c, t, settings.leadMin, settings.slotMinutes)
  const loads = slots.map((s) => slotLoad(orders, c.id, s, slotLoads))
  const nextIdx = loads.findIndex((l) => l < ops.slotCap)
  const near = loads.slice(0, 3)
  const ratio = near.length ? near.reduce((a, b) => a + b, 0) / (near.length * ops.slotCap) : 0
  const busy: Busy = ratio > 0.66 ? 'Busy' : ratio > 0.3 ? 'Moderate' : 'Quiet'
  const block = blockOf(c)
  return {
    ...openState(c, t),
    block,
    walk: here ? walkMin(c.campusId, here, c.blockId) : null,
    nextSlot: nextIdx >= 0 ? slots[nextIdx] : undefined,
    busy,
    delayMin: ops.delayMin,
  }
}

export const BUSY_TONE: Record<Busy, string> = { Quiet: 'bg-leaf', Moderate: 'bg-turmeric', Busy: 'bg-chili' }
