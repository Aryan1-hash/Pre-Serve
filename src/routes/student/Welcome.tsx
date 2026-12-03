import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ChefHat, ScanLine } from 'lucide-react'
import { useState, type ReactNode, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { Logo } from '../../components/ui'
import { DEMO_USER, DEPARTMENTS } from '../../lib/seed'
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
    title: 'Order for the minute you arrive.',
    body: 'Pick your food, choose a 5-minute pickup slot that fits your bell, and pay upfront with UPI or your campus wallet.',
  },
  {
    img: '/img/personas.webp',
    kicker: 'Grab & go',
    title: 'Scan. Grab. Back to class.',
    body: 'The kitchen cooks to your slot. Your meal waits on the PreServe shelf, and pickup takes about 10 seconds.',
  },
]

export default function Welcome() {
  const user = useApp((s) => s.user)
  const [i, setI] = useState(0)
  const [dir, setDir] = useState(1)
  if (user) return <Navigate to="/" replace />

  const go = (n: number) => {
    setDir(n > i ? 1 : -1)
    setI(Math.max(0, Math.min(SLIDES.length, n)))
  }

  return (
    <div className="paper-bg flex min-h-dvh justify-center">
      <div className="flex w-full max-w-md flex-col px-5 pt-[max(20px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <Logo size={30} />
          {i < SLIDES.length && (
            <button onClick={() => go(SLIDES.length)} className="text-sm font-semibold text-muted">
              Skip
            </button>
          )}
        </div>

        <div className="relative flex flex-1 flex-col">
          <AnimatePresence mode="wait" custom={dir}>
            {i < SLIDES.length ? (
              <motion.div
                key={i}
                custom={dir}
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
                <img
                  src={SLIDES[i].img}
                  alt=""
                  draggable={false}
                  className="mx-auto aspect-[4/3] w-full rounded-[28px] border-4 border-paper object-cover shadow-card"
                />
                <p className="mt-7 text-xs font-bold tracking-widest text-turmeric uppercase">{SLIDES[i].kicker}</p>
                <h1 className="mt-2 font-display text-[2rem] leading-[1.05] font-extrabold text-indigo">{SLIDES[i].title}</h1>
                <p className="mt-3 text-[15px] leading-relaxed text-muted">{SLIDES[i].body}</p>
              </motion.div>
            ) : (
              <ProfileForm key="form" />
            )}
          </AnimatePresence>
        </div>

        {i < SLIDES.length && (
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
            <button
              onClick={() => go(i + 1)}
              className="tap flex items-center gap-2 rounded-full bg-indigo px-6 py-3.5 font-semibold text-white shadow-lift"
            >
              {i === SLIDES.length - 1 ? 'Get started' : 'Next'} <ArrowRight size={18} />
            </button>
          </div>
        )}

        <div className="mt-5 flex justify-center gap-4 text-xs text-muted">
          <span>Canteen staff?</span>
          <Link to="/kitchen" className="flex items-center gap-1 font-semibold text-indigo">
            <ChefHat size={13} /> Kitchen
          </Link>
          <Link to="/counter" className="flex items-center gap-1 font-semibold text-indigo">
            <ScanLine size={13} /> Counter
          </Link>
        </div>
      </div>
    </div>
  )
}

function ProfileForm() {
  const onboard = useApp((s) => s.onboard)
  const nav = useNavigate()
  const [f, setF] = useState({ name: '', roll: '', dept: 'CSE', walkMin: 5 })
  const valid = f.name.trim().length > 1 && f.roll.trim().length > 3

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onboard({ ...f, name: f.name.trim(), roll: f.roll.trim().toUpperCase() })
    nav('/', { replace: true })
  }

  return (
    <motion.form
      onSubmit={submit}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-1 flex-col pt-8"
    >
      <h1 className="font-display text-3xl font-extrabold text-indigo">Quick setup</h1>
      <p className="mt-1 text-sm text-muted">The real app would use your college Google login. For the demo, type anything.</p>

      <div className="mt-6 space-y-4">
        <Field label="Your name">
          <input
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
            placeholder="e.g. Aarav Sharma"
            aria-label="Your name"
            autoComplete="name"
            className="input"
          />
        </Field>
        <Field label="Roll number">
          <input
            value={f.roll}
            onChange={(e) => setF({ ...f, roll: e.target.value })}
            placeholder="e.g. 22BCS1047"
            aria-label="Roll number"
            autoCapitalize="characters"
            className="input uppercase"
          />
        </Field>
        <Field label="Department">
          <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
            {DEPARTMENTS.map((d) => (
              <Chip key={d} on={f.dept === d} onClick={() => setF({ ...f, dept: d })}>
                {d}
              </Chip>
            ))}
          </div>
        </Field>
        <Field label="Walk from your block to the canteen">
          <div className="flex gap-2">
            {[3, 5, 8, 10].map((m) => (
              <Chip key={m} on={f.walkMin === m} onClick={() => setF({ ...f, walkMin: m })}>
                {m} min
              </Chip>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">We use this to suggest the pickup slot that matches when you'll arrive.</p>
        </Field>
      </div>

      <div className="mt-auto space-y-2 pt-8">
        <button
          type="submit"
          disabled={!valid}
          className="tap w-full rounded-2xl bg-indigo py-4 font-semibold text-white shadow-lift disabled:opacity-40 disabled:shadow-none"
        >
          Start ordering
        </button>
        <button
          type="button"
          onClick={() => setF({ ...DEMO_USER })}
          className="tap w-full rounded-2xl py-3 text-sm font-semibold text-indigo"
        >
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

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`tap shrink-0 rounded-full border px-4 py-2 text-sm font-semibold whitespace-nowrap ${
        on ? 'border-indigo bg-indigo text-white' : 'border-line bg-paper text-ink'
      }`}
    >
      {children}
    </button>
  )
}
