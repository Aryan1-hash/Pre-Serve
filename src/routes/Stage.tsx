import { useState, type ReactNode } from 'react'
import { ArrowLeft, Clock, RotateCcw, Zap } from 'lucide-react'
import { Link } from 'react-router'
import { demoCanteenId, runCancel, runRush } from '../components/DemoPanel'
import { CANTEENS } from '../lib/seed'
import { Logo } from '../components/ui'
import { useNow } from '../lib/hooks'
import { opsOf, useApp } from '../lib/store'
import { fmtTime, todayAt } from '../lib/time'

const PANELS = ['Student', 'Kitchen', 'Pickup counter'] as const

/** Presenter view with three projectable panels and a single-panel layout for smaller screens. */
export default function Stage() {
  const t = useNow()
  const s = useApp()
  const [id, setCanteen] = useState(demoCanteenId)
  const [active, setActive] = useState<(typeof PANELS)[number]>('Kitchen')
  const delay = opsOf(s.ops, id).delayMin
  const paths = ['/', `/kitchen/${id}`, `/counter/${id}`]
  return (
    <div className="flex h-dvh flex-col bg-ink text-white">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:px-4">
        <Link to="/" className="tap grid size-9 place-items-center rounded-full bg-white/10" aria-label="Back to student app">
          <ArrowLeft size={18} />
        </Link>
        <Logo size={28} light />
        <h1 className="ml-1 text-sm font-semibold text-white/80">Presenter view</h1>
        <div className="flex w-full flex-wrap items-center gap-2 xl:ml-auto xl:w-auto">
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-display font-bold tabular-nums">
            <Clock size={15} className="text-turmeric" /> {fmtTime(t)}
          </span>
          <select
            value={id}
            onChange={(e) => setCanteen(e.target.value)}
            aria-label="Presenting canteen"
            className="max-w-full rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold outline-offset-2 focus-visible:outline-2"
          >
            {CANTEENS.map((c) => (
              <option key={c.id} value={c.id} className="text-ink">
                {c.name}
              </option>
            ))}
          </select>
          <Btn onClick={() => s.setClock(null)} on={Math.abs(s.clockOffset) < 2000}>Live time</Btn>
          <Btn onClick={() => s.setClock(todayAt('12:38'))}>Lunch demo</Btn>
          <Btn onClick={() => s.shiftClock(5)}>+5 min</Btn>
          <Btn onClick={() => s.setOps(id, { delayMin: delay ? 0 : 5 })} on={!!delay}>Kitchen late</Btn>
          <Btn onClick={() => void runCancel(id)}>Cancel one</Btn>
          <Btn onClick={() => runRush(60, id)} accent>
            <Zap size={14} /> Rush
          </Btn>
          <Btn label="Reset demo" onClick={() => { if (confirm('Reset demo data?')) void s.resetDemo() }}>
            <RotateCcw size={14} />
          </Btn>
        </div>
      </header>
      <nav aria-label="Presenter panels" className="grid grid-cols-3 gap-2 px-3 pb-2 lg:hidden">
        {PANELS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={active === name}
            onClick={() => setActive(name)}
            className={`tap rounded-xl px-2 text-sm font-semibold ${active === name ? 'bg-white text-ink' : 'bg-white/10'}`}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] lg:px-4">
        {PANELS.map((name, i) => (
          <div key={name} className={`min-h-0 min-w-0 flex-col ${active === name ? 'flex' : 'hidden lg:flex'}`}>
            <p className="mb-1.5 hidden px-1 text-sm font-semibold text-white/75 lg:block">{name}</p>
            <iframe src={paths[i]} title={name} className="w-full min-h-0 flex-1 rounded-2xl border-4 border-white/15 bg-cream" />
          </div>
        ))}
      </div>
    </div>
  )
}

function Btn({ children, onClick, accent, on, label }: { children: ReactNode; onClick: () => void; accent?: boolean; on?: boolean; label?: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={`tap flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold whitespace-nowrap ${
        accent ? 'bg-turmeric text-ink' : on ? 'bg-white text-ink' : 'bg-white/10'
      }`}
    >
      {children}
    </button>
  )
}
