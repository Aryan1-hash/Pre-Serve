import type { Canteen } from './types'

export const MIN = 60_000

function at(dayMs: number, hhmm: string) {
  const d = new Date(dayMs)
  const [h, m] = hhmm.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

export const ceilTo = (t: number, minutes: number) => Math.ceil(t / (minutes * MIN)) * minutes * MIN

export function hoursToday(c: Canteen, t: number) {
  return { open: at(t, c.opens), close: at(t, c.closes) }
}

export function openState(c: Canteen, t: number): { open: boolean; label: string } {
  const { open, close } = hoursToday(c, t)
  if (t < open) return { open: false, label: `Opens ${fmtTime(open)}` }
  if (t >= close) return { open: false, label: 'Closed for today' }
  return { open: true, label: `Open till ${fmtTime(close)}` }
}

/**
 * Pickup blocks for a canteen today: 5-min slots from the order cut-off (now + lead)
 * or opening time, until 5 min before closing, capped to a horizon.
 */
export function slotsFor(c: Canteen, t: number, leadMin: number, slotMinutes = 5, horizonMin = 90): number[] {
  const { open, close } = hoursToday(c, t)
  const first = ceilTo(Math.max(t + leadMin * MIN, open), slotMinutes)
  const out: number[] = []
  for (let s = first; s <= close - slotMinutes * MIN && s < first + horizonMin * MIN; s += slotMinutes * MIN) out.push(s)
  return out
}

/** "When are you free?" options: now + the next quarter-hours (class changes vary by day). */
export function freeAtOptions(t: number, count = 6) {
  const out: number[] = []
  let q = ceilTo(t + 1, 15)
  for (let i = 0; i < count; i++, q += 15 * MIN) out.push(q)
  return out
}

export function fmtTime(ms: number) {
  const d = new Date(ms)
  let h = d.getHours()
  const m = d.getMinutes()
  const ap = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${h}:${String(m).padStart(2, '0')} ${ap}`
}

export function fmtShort(ms: number) {
  return fmtTime(ms).replace(/ (AM|PM)$/, '')
}

export function fmtDur(ms: number) {
  const neg = ms < 0
  const s = Math.floor(Math.abs(ms) / 1000)
  return `${neg ? '-' : ''}${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function relMin(ms: number) {
  const m = Math.round(ms / MIN)
  if (m <= 0) return 'now'
  if (m < 60) return `${m} min`
  return `${Math.floor(m / 60)}h ${m % 60}m`
}

/** Today at hh:mm on the real clock, used to set the demo clock. */
export function todayAt(hhmm: string) {
  return at(Date.now(), hhmm)
}
