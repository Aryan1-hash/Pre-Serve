import type { ReactNode } from 'react'
import { ArrowLeft, Clock, RotateCcw, Zap } from 'lucide-react'
import { Link } from 'react-router'
import { runRush } from '../components/DemoPanel'
import { Logo } from '../components/ui'
import { useNow } from '../lib/hooks'
import { useApp } from '../lib/store'
import { fmtTime, todayAt } from '../lib/time'

/** Presenter view: student, kitchen and counter live side by side (same-origin iframes share state). */
export default function Stage() {
  const t = useNow()
  const s = useApp()
  return (
    <div className="flex h-dvh flex-col bg-ink text-white">
      <header className="flex flex-wrap items-center gap-2 px-4 py-3">
        <Link to="/" className="tap grid size-9 place-items-center rounded-full bg-white/10" aria-label="Back">
          <ArrowLeft size={18} />
        </Link>
        <Logo size={28} light />
        <span className="ml-2 hidden text-sm text-white/60 md:inline">Presenter view: one system, three screens</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-display font-bold tabular-nums">
            <Clock size={15} className="text-turmeric" /> {fmtTime(t)}
          </span>
          <Btn onClick={() => s.setClock(todayAt('12:38'))}>12:38</Btn>
          <Btn onClick={() => s.shiftClock(5)}>+5 min</Btn>
          <Btn onClick={() => s.setSettings({ delayMin: s.settings.delayMin ? 0 : 5 })} on={!!s.settings.delayMin}>
            Kitchen late
          </Btn>
          <Btn onClick={() => runRush(60)} accent>
            <Zap size={14} /> 1 PM rush
          </Btn>
          <Btn onClick={() => confirm('Reset demo data?') && s.resetDemo()}>
            <RotateCcw size={14} />
          </Btn>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 gap-4 overflow-x-auto px-4 pb-4">
        <Frame src="/" label="Student" w={390} />
        <Frame src="/kitchen" label="Kitchen tablet" grow />
        <Frame src="/counter" label="Pickup counter" w={390} />
      </div>
    </div>
  )
}

function Frame({ src, label, w, grow }: { src: string; label: string; w?: number; grow?: boolean }) {
  return (
    <div className={`flex min-h-0 flex-col ${grow ? 'min-w-[560px] flex-1' : 'shrink-0'}`} style={w ? { width: w } : undefined}>
      <p className="mb-1.5 text-xs font-semibold tracking-wider text-white/50 uppercase">{label}</p>
      <iframe src={src} title={label} className="min-h-0 flex-1 rounded-[28px] border-[6px] border-white/15 bg-cream" />
    </div>
  )
}

function Btn({ children, onClick, accent, on }: { children: ReactNode; onClick: () => void; accent?: boolean; on?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`tap flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${
        accent ? 'bg-turmeric text-ink' : on ? 'bg-white text-ink' : 'bg-white/10'
      }`}
    >
      {children}
    </button>
  )
}
