import { CalendarClock, Check, ChevronRight, Clock3 } from 'lucide-react'
import { useState } from 'react'
import { Sheet } from '../../components/ui'
import { fmtTime, startOfHour } from '../../lib/time'

interface Props {
  hours: string
  slots: number[]
  recommended: number | undefined
  selected: number | undefined
  remainingAt: (slot: number) => number
  onSelect: (slot: number) => void
}

export default function PickupTimePicker({ hours, slots, recommended, selected, remainingAt, onSelect }: Props) {
  const [open, setOpen] = useState(false)
  const [selectedHour, setSelectedHour] = useState<number>()
  const hoursToday = [...new Set(slots.map(startOfHour))]
  const hour = selectedHour !== undefined && hoursToday.includes(selectedHour) ? selectedHour : hoursToday[0]

  // Show the suggested time and the next two available pickups nearby.
  const suggestions = recommended === undefined ? [] : slots.filter((slot) => slot >= recommended && remainingAt(slot) > 0).slice(0, 3)
  const available = selected !== undefined && slots.includes(selected) && remainingAt(selected) > 0

  function card(slot: number) {
    const left = remainingAt(slot)
    const active = selected === slot && left > 0
    return (
      <button
        key={slot}
        type="button"
        aria-pressed={active}
        disabled={left <= 0}
        onClick={() => { onSelect(slot); setOpen(false) }}
        className={`tap min-h-16 rounded-2xl border px-2.5 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo ${active
          ? 'border-indigo bg-indigo text-white shadow-lift'
          : left <= 0 ? 'border-transparent bg-line/50 text-muted' : 'border-line bg-paper text-ink'}`}
      >
        <span className="flex items-center gap-1 font-display text-sm font-bold tabular-nums whitespace-nowrap min-[420px]:text-base">
          {fmtTime(slot)} {active && <Check size={14} className="hidden shrink-0 min-[420px]:block" />}
        </span>
        <span className={`block text-xs ${active ? 'text-indigo-100' : 'text-muted'}`}>
          {left <= 0 ? 'Full' : left === 1 ? '1 place left' : `${left} places left`}
        </span>
      </button>
    )
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-lg font-bold">Pickup time</h2>
        <span className="text-xs text-muted">{hours} IST</span>
      </div>
      {slots.length > 0 ? (
        <>
          {suggestions.length > 0 && (
            <div className="grid grid-cols-3 gap-2" aria-label="Suggested pickup times">
              {suggestions.map(card)}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setSelectedHour(selected === undefined ? undefined : startOfHour(selected))
              setOpen(true)
            }}
            className="tap mt-2.5 flex w-full items-center gap-3 rounded-2xl border border-line bg-paper p-3 text-left focus-visible:outline-2 focus-visible:outline-indigo"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo"><CalendarClock size={20} /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold">{available && !suggestions.includes(selected) ? `Pickup at ${fmtTime(selected)}` : 'Choose a custom time'}</span>
              <span className="block text-xs text-muted">{available && !suggestions.includes(selected) ? 'Change pickup time' : 'See all 5-minute slots for today'}</span>
            </span>
            <ChevronRight size={17} className="text-indigo" />
          </button>
          {selected !== undefined && !available && <p role="status" className="mt-2 text-sm font-medium text-chili">That time is no longer available. Choose another pickup time.</p>}
          {recommended === undefined && <p className="mt-2 text-sm text-muted">All remaining slots are full today.</p>}
        </>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl border border-line bg-paper p-4 text-sm text-muted">
          <Clock3 size={16} className="shrink-0" /> No pickup slots left today.
        </p>
      )}
      <Sheet open={open && hour !== undefined} onClose={() => setOpen(false)} title="Choose a pickup time">
        <label className="block text-sm font-semibold">
          Pickup hour
          <select
            value={hour}
            onChange={(event) => setSelectedHour(Number(event.target.value))}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-cream px-3 text-base text-ink"
          >
            {hoursToday.map((h) => <option key={h} value={h}>{fmtTime(h)}</option>)}
          </select>
        </label>
        <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Pickup times in this hour">
          {slots.filter((slot) => startOfHour(slot) === hour).map(card)}
        </div>
      </Sheet>
    </>
  )
}
