import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ChefHat, MapPin, ScanLine, Search } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Logo } from '../../components/ui'
import { LIVE } from '../../lib/backend'
import { CAMPUSES, canteensOf, DEMO_USER, DEPARTMENTS } from '../../lib/seed'
import { useApp } from '../../lib/store'

const SLIDES = [
  {
    img: '/img/queue.webp',
    kicker: 'The 50-minute illusion',
    title: 'Your break is shorter than you think.',
    body: 'Walk over, queue, pay, wait for your token to be shouted. Most of the break is gone before you take a bite.',
  },
  {
    img: '/img/pickup.webp',
    kicker: 'Pre-order',
    title: 'Pick a canteen. Order for the minute you arrive.',
    body: 'Browse every canteen across your campus blocks, choose a 5-minute pickup slot, and pay upfront.',
  },
  {
    img: '/img/personas.webp',
    kicker: 'Grab & go',
    title: 'Scan. Grab. Back to class.',
    body: 'The kitchen cooks to your slot. Your meal waits on the PreServe shelf, and pickup takes about 10 seconds.',
  },
]
const CAMPUS_STEP = SLIDES.length
const PROFILE_STEP = SLIDES.length + 1

export default function Welcome() {
  const user = useApp((s) => s.user)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  const [campusId, setCampusId] = useState<string | null>(null)
  if (user) return <Navigate to="/" replace />

  const go = (n: number) => {
    setDir(n > i ? 1 : -1)
    setI(Math.max(0, Math.min(PROFILE_STEP, n)))
  }

  return (
    <div className="paper-bg flex min-h-dvh justify-center">
      <div className="flex w-full max-w-md flex-col px-5 pt-[max(20px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex h-10 items-center justify-between">
          {i >= CAMPUS_STEP ? (
            <button onClick={() => go(i - 1)} aria-label="Back" className="tap -ml-2 grid size-10 place-items-center rounded-full">
              <ArrowLeft size={22} />
            </button>
          ) : (
            <Logo size={30} />
          )}
          {i < CAMPUS_STEP ? (
            <button onClick={() => go(CAMPUS_STEP)} className="text-sm font-semibold text-muted">
              Skip
            </button>
          ) : (
            <span className="text-xs font-semibold text-muted">Step {i - CAMPUS_STEP + 1} of 2</span>
          )}
        </div>

        <div className="relative flex flex-1 flex-col">
          <AnimatePresence mode="wait" custom={dir}>
            {i < CAMPUS_STEP ? (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: dir * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -40 }}
                transition={{ duration: 0.25 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(i + 1)
                  else if (info.offset.x > 60) go(i - 1)
                }}
                className="flex flex-1 touch-pan-y flex-col justify-center py-6"
              >
                <img src={SLIDES[i].img} alt="" draggable={false} className="mx-auto aspect-[4/3] w-full rounded-[28px] border-4 border-paper object-cover shadow-card" />
                <p className="mt-7 text-xs font-bold tracking-widest text-turmeric uppercase">{SLIDES[i].kicker}</p>
                <h1 className="mt-2 font-display text-[2rem] leading-[1.05] font-extrabold text-indigo">{SLIDES[i].title}</h1>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{SLIDES[i].body}</p>
              </motion.div>
            ) : i === CAMPUS_STEP ? (
              <motion.div key="campus" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-1 flex-col pt-4">
                <h1 className="font-display text-3xl font-extrabold text-indigo">Pick your campus</h1>
                <p className="mt-1 mb-5 text-sm text-muted">PreServe works across colleges. You'll see the canteens in your campus blocks.</p>
                <CampusList
                  value={campusId}
                  onPick={(id) => {
                    setCampusId(id)
                    go(PROFILE_STEP)
                  }}
                />
              </motion.div>
            ) : (
              <ProfileForm key="form" campusId={campusId!} />
            )}
          </AnimatePresence>
        </div>

        {i < CAMPUS_STEP && (
          <>
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5">
                {SLIDES.map((_, k) => (
                  <button
                    key={k}
                    aria-label={`Slide ${k + 1}`}
                    onClick={() => go(k)}
                    className={`h-2 rounded-full transition-all ${k === i ? 'w-6 bg-indigo' : 'w-2 bg-indigo-100'}`}
                  />
                ))}
              </div>
              <button onClick={() => go(i + 1)} className="tap flex items-center gap-2 rounded-full bg-indigo px-6 py-3.5 font-semibold text-white shadow-lift">
                {i === SLIDES.length - 1 ? 'Get started' : 'Next'} <ArrowRight size={18} />
              </button>
            </div>
            <div className="mt-5 flex justify-center gap-4 text-xs text-muted">
              <span>Canteen staff?</span>
              <Link to="/kitchen" className="flex items-center gap-1 font-semibold text-indigo">
                <ChefHat size={13} /> Kitchen
              </Link>
              <Link to="/counter" className="flex items-center gap-1 font-semibold text-indigo">
                <ScanLine size={13} /> Counter
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function campusInitials(name: string) {
  return name
    .split(' ')
    .filter((w) => /^[A-Z]/.test(w))
    .map((w) => w[0])
    .join('')
    .slice(0, 3)
}

export function CampusList({ value, onPick }: { value: string | null; onPick: (id: string) => void }) {
  const [q, setQ] = useState('')
  const list = CAMPUSES.filter((c) => `${c.name} ${c.city}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <div className="relative">
        <Search size={17} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search college or city"
          aria-label="Search college"
          className="w-full rounded-2xl border border-line bg-paper py-3 pr-3 pl-10 text-base outline-none focus:border-indigo"
        />
      </div>
      <div className="mt-3 space-y-2">
        {list.map((c) => {
          const on = value === c.id
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onPick(c.id)}
              className={`tap flex w-full items-center gap-3 rounded-2xl border-2 bg-paper p-3.5 text-left ${on ? 'border-indigo' : 'border-line'}`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-indigo-50 font-display text-base font-bold text-indigo">
                {campusInitials(c.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{c.name}</span>
                <span className="flex items-center gap-1 text-xs text-muted">
                  <MapPin size={11} /> {c.city} · {canteensOf(c.id).length} canteens
                </span>
              </span>
              {on && <Check size={18} className="text-indigo" />}
            </button>
          )
        })}
        {!list.length && <p className="py-6 text-center text-sm text-muted">No college found. More campuses are coming soon.</p>}
      </div>
    </>
  )
}

function ProfileForm({ campusId }: { campusId: string }) {
  const onboard = useApp((s) => s.onboard)
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', regNo: '', dept: 'CSE' })
  const valid = f.name.trim().length > 1 && (LIVE || f.regNo.trim().length > 3)
  const campus = CAMPUSES.find((c) => c.id === campusId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onboard({ ...f, name: f.name.trim(), regNo: LIVE ? '' : f.regNo.trim().toUpperCase(), campusId })
    nav('/', { replace: true })
  }

  return (
    <motion.form onSubmit={submit} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex flex-1 flex-col pt-4">
      <h1 className="font-display text-3xl font-extrabold text-indigo">About you</h1>
      <p className="mt-1 flex items-center gap-1 text-sm font-medium text-ink">
        <MapPin size={13} className="text-indigo" /> {campus?.name}
      </p>
      <p className="mt-1 text-xs text-muted">{LIVE ? 'Use a name you want the kitchen to see on your order.' : 'Enter a demo name and registration number.'}</p>

      <div className="mt-6 space-y-4">
        <Field label="Your name">
          <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Aarav Sharma" aria-label="Your name" autoComplete="name" maxLength={60} className="input" />
        </Field>
        {!LIVE && <Field label="Registration number">
          <input
            value={f.regNo}
            onChange={(e) => setF({ ...f, regNo: e.target.value })}
            placeholder="e.g. 12215047"
            aria-label="Registration number"
            autoCapitalize="characters"
            className="input uppercase"
          />
        </Field>}
        {!LIVE && <Field label="Department">
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {DEPARTMENTS.map((d) => (
              <Chip key={d} on={f.dept === d} onClick={() => setF({ ...f, dept: d })}>
                {d}
              </Chip>
            ))}
          </div>
        </Field>}
      </div>

      <div className="mt-auto space-y-2 pt-8">
        <button type="submit" disabled={!valid} className="tap w-full rounded-2xl bg-indigo py-4 font-semibold text-white shadow-lift disabled:opacity-40 disabled:shadow-none">
          Start ordering
        </button>
        <button type="button" onClick={() => setF({ ...DEMO_USER })} className="tap w-full rounded-2xl py-3 text-sm font-semibold text-indigo">
          Fill in a demo profile
        </button>
      </div>
      <style>{`.input{width:100%;border-radius:14px;border:1px solid var(--color-line);background:#fff;padding:13px 14px;font-size:16px;outline:none}.input:focus{border-color:var(--color-indigo);box-shadow:0 0 0 3px var(--color-indigo-50)}`}</style>
    </motion.form>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
    </div>
  )
}

export function Chip({ on, onClick, children, small }: { on: boolean; onClick: () => void; children: ReactNode; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tap shrink-0 rounded-full border font-semibold whitespace-nowrap ${small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'} ${
        on ? 'border-indigo bg-indigo text-white' : 'border-line bg-paper text-ink'
      }`}
    >
      {children}
    </button>
  )
}
