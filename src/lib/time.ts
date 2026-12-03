import { TIMETABLE } from './seed'
import type { Break } from './types'

export const MIN = 60_000

function at(dayMs: number, hhmm: string) {
  const d = new Date(dayMs)
  const [h, m] = hhmm.split(':').map(Number)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

/** Today's and tomorrow's breaks relative to the demo clock. */
export function breaksFrom(t: number): Break[] {
  const out: Break[] = []
  for (const dayOffset of [0, 1]) {
    const day = t + dayOffset * 24 * 60 * MIN
    for (const b of TIMETABLE) out.push({ label: b.label, start: at(day, b.start), end: at(day, b.end) })
  }
  return out.filter((b) => b.end > t)
}

/** 5-min pickup blocks; the last one leaves at least 15 min to eat and get back. */
export function slotsFor(b: Break, slotMinutes = 5): number[] {
  const out: number[] = []
  for (let s = b.start; s <= b.end - 15 * MIN; s += slotMinutes * MIN) out.push(s)
  return out
}

export function openSlots(b: Break, t: number, leadMin: number, slotMinutes = 5) {
  return slotsFor(b, slotMinutes).filter((s) => s >= t + leadMin * MIN)
}

/** Breaks (max 3) that still have at least one orderable slot. */
export function orderableBreaks(t: number, leadMin: number, slotMinutes = 5) {
  return breaksFrom(t)
    .filter((b) => openSlots(b, t, leadMin, slotMinutes).length > 0)
    .slice(0, 3)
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
  const m = Math.floor(s / 60)
  const ss = s % 60
  return `${neg ? '-' : ''}${m}:${String(ss).padStart(2, '0')}`
}

export function relMin(ms: number) {
  const m = Math.round(ms / MIN)
  if (m <= 0) return 'now'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  return `${h}h ${m % 60}m`
}

export function isTomorrow(ms: number, t: number) {
  return new Date(ms).toDateString() !== new Date(t).toDateString()
}

/** Today at hh:mm on the real clock, used to set the demo clock. */
export function todayAt(hhmm: string) {
  return at(Date.now(), hhmm)
}
