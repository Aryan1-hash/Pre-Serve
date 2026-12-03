import type { Canteen } from './types'

export const MIN = 60_000
// Campus hours and pickup labels use India Standard Time.
const IST = 330 * MIN

export function startOfHour(ms: number) {
  const hour = 60 * MIN
  return Math.floor((ms + IST) / hour) * hour - IST
}

function at(dayMs: number, hhmm: string) {
  const d = new Date(dayMs + IST)
  const [h, m] = hhmm.split(':').map(Number)
  d.setUTCHours(h, m, 0, 0)
  return d.getTime() - IST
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

function pickupWindow(c: Canteen, t: number, leadMin: number, slotMinutes: number) {
  const { open, close } = hoursToday(c, t)
  return { first: ceilTo(Math.max(t + leadMin * MIN, open), slotMinutes), last: close - slotMinutes * MIN }
}

export function isPickupSlot(c: Canteen, slot: number, t: number, leadMin: number, slotMinutes: number) {
  const { first, last } = pickupWindow(c, t, leadMin, slotMinutes)
  return slot >= first && slot <= last && slot % (slotMinutes * MIN) === 0
}

/** Five-minute pickup blocks from the order cut-off through the booking horizon. */
export function slotsFor(c: Canteen, t: number, leadMin: number, slotMinutes = 5, horizonMin = 90): number[] {
  const { first, last } = pickupWindow(c, t, leadMin, slotMinutes)
  const out: number[] = []
  for (let s = first; s <= last && s < first + horizonMin * MIN; s += slotMinutes * MIN) out.push(s)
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
  const d = new Date(ms + IST)
  let h = d.getUTCHours()
  const m = d.getUTCMinutes()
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
