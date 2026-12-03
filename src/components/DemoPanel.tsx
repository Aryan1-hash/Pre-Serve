import { ChefHat, Clock, ExternalLink, FlaskConical, MonitorSmartphone, RotateCcw, ScanLine, Smartphone, Zap } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useNow } from '../lib/hooks'
import { useApp } from '../lib/store'
import { fmtTime, todayAt } from '../lib/time'
import { toast } from '../lib/ui'
import { Sheet, Toggle } from './ui'

const PRESETS = [
  { at: '10:40', label: 'Before short break' },
  { at: '12:38', label: 'Before lunch' },
  { at: '12:58', label: 'Bell about to ring' },
  { at: '13:04', label: 'Pickup time' },
  { at: '15:12', label: 'Before tea break' },
]

export function runRush(n: number) {
  const r = useApp.getState().simulateRush(n)
  if (!r.placed) return toast('No open slots right now', 'Jump the clock to before a break first.', 'warn')
  toast(
    `${r.placed} orders landed in seconds`,
    `Throttling moved ${r.rerouted} to later slots${r.rejected ? `, ${r.rejected} turned away` : ''}. The kitchen never gets more than the slot cap.`,
    'ok',
  )
}

export function DemoPanel() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const t = useNow()
  const s = useApp()
  const student = !['/kitchen', '/counter', '/stage', '/welcome'].includes(pathname)
  const live = Math.abs(s.clockOffset) < 2000
  const cartUp = pathname === '/' && s.cart.length > 0

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Open demo controls"
        className={`tap fixed right-4 z-40 flex items-center gap-1.5 rounded-full bg-ink py-2 pr-3.5 pl-3 text-xs font-semibold text-white shadow-xl ${
          cartUp
            ? 'bottom-[calc(156px+env(safe-area-inset-bottom))]'
            : student
              ? 'bottom-[calc(84px+env(safe-area-inset-bottom))]'
              : 'bottom-[calc(16px+env(safe-area-inset-bottom))]'
        } ${pathname === '/checkout' || pathname === '/welcome' ? 'hidden' : ''}`}
      >
        <FlaskConical size={14} className="text-turmeric" />
        <span className="tabular-nums">{fmtTime(t)}</span>
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Demo controls">
        <p className="-mt-1 mb-4 text-[13px] text-muted">
          Nothing here is real. The clock, kitchen and other students are all simulated on this device.
        </p>

        <Section icon={<Clock size={15} />} title="Demo clock">
          <div className="mb-3 flex items-baseline justify-between">
            <span className="font-display text-3xl font-bold tabular-nums">{fmtTime(t)}</span>
            <button
              onClick={() => s.setClock(null)}
              className={`text-xs font-semibold ${live ? 'text-leaf' : 'text-indigo underline'}`}
            >
              {live ? '● Live time' : 'Use real time'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.at}
                onClick={() => s.setClock(todayAt(p.at))}
                className="tap rounded-xl border border-line bg-cream px-3 py-2 text-left"
              >
                <span className="block text-sm font-bold">{fmtTime(todayAt(p.at))}</span>
                <span className="text-[11px] text-muted">{p.label}</span>
              </button>
            ))}
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => s.shiftClock(1)} className="tap rounded-xl bg-indigo-50 text-sm font-bold text-indigo">
                +1m
              </button>
              <button onClick={() => s.shiftClock(5)} className="tap rounded-xl bg-indigo-50 text-sm font-bold text-indigo">
                +5m
              </button>
            </div>
          </div>
        </Section>

        <Section icon={<Zap size={15} />} title="Stress test">
          <button
            onClick={() => runRush(60)}
            className="tap w-full rounded-2xl bg-turmeric px-4 py-3 text-left font-semibold text-ink"
          >
            Simulate the 1 PM rush
            <span className="block text-xs font-normal">60 students order at once. Watch the throttling.</span>
          </button>
          <button onClick={() => runRush(8)} className="tap mt-2 w-full rounded-xl border border-line px-4 py-2.5 text-sm font-medium">
            Add 8 orders
          </button>
        </Section>

        <Section icon={<ChefHat size={15} />} title="Kitchen">
          <Row label="Auto-run kitchen" hint="Orders move to Preparing, then Ready, on their own">
            <Toggle on={s.settings.autoKitchen} onChange={(v) => s.setSettings({ autoKitchen: v })} label="Auto-run kitchen" />
          </Row>
          <Row label="Kitchen running late" hint="Pushes every student's ETA">
            <div className="flex gap-1">
              {[0, 5, 10].map((d) => (
                <button
                  key={d}
                  onClick={() => s.setSettings({ delayMin: d })}
                  className={`tap rounded-lg px-2.5 py-1.5 text-xs font-bold ${s.settings.delayMin === d ? 'bg-ink text-white' : 'bg-cream'}`}
                >
                  {d ? `+${d}` : 'On time'}
                </button>
              ))}
            </div>
          </Row>
        </Section>

        <Section icon={<MonitorSmartphone size={15} />} title="Switch view">
          <div className="grid grid-cols-3 gap-2">
            <ViewLink to="/" icon={<Smartphone size={18} />} label="Student" onGo={() => setOpen(false)} />
            <ViewLink to="/kitchen" icon={<ChefHat size={18} />} label="Kitchen" onGo={() => setOpen(false)} />
            <ViewLink to="/counter" icon={<ScanLine size={18} />} label="Counter" onGo={() => setOpen(false)} />
          </div>
          <Link
            to="/stage"
            onClick={() => setOpen(false)}
            className="tap mt-2 flex items-center justify-between rounded-xl bg-indigo px-4 py-3 text-sm font-semibold text-white"
          >
            Presenter view: all 3 side by side <ExternalLink size={15} />
          </Link>
        </Section>

        <button
          onClick={() => {
            if (confirm('Reset all demo orders, stock and clock?')) {
              s.resetDemo()
              toast('Demo reset', 'Fresh menu, no orders, clock at 12:38 PM.', 'ok')
            }
          }}
          className="tap mt-2 flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold text-chili"
        >
          <RotateCcw size={15} /> Reset demo data
        </button>
      </Sheet>
    </>
  )
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="mb-5">
      <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wider text-muted uppercase">
        {icon} {title}
      </h3>
      {children}
    </section>
  )
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-2.5 last:border-0">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-[11px] text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

function ViewLink({ to, icon, label, onGo }: { to: string; icon: ReactNode; label: string; onGo: () => void }) {
  const { pathname } = useLocation()
  const active = to === '/' ? !['/kitchen', '/counter', '/stage'].includes(pathname) : pathname === to
  return (
    <Link
      to={to}
      onClick={onGo}
      className={`tap flex flex-col items-center gap-1 rounded-xl border py-3 text-xs font-semibold ${
        active ? 'border-indigo bg-indigo-50 text-indigo' : 'border-line'
      }`}
    >
      {icon}
      {label}
    </Link>
  )
}
