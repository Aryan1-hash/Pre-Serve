import { AnimatePresence, motion } from 'motion/react'
import { useToasts } from '../lib/ui'

const TONE = {
  ok: 'border-l-leaf',
  warn: 'border-l-turmeric',
  bad: 'border-l-chili',
  info: 'border-l-indigo',
}

export function Toaster() {
  const { toasts, drop } = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-[max(12px,env(safe-area-inset-top))]">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -20, opacity: 0 }}
            onClick={() => drop(t.id)}
            className={`pointer-events-auto w-full max-w-sm rounded-2xl border border-l-4 border-line bg-paper px-4 py-3 text-left shadow-xl ${TONE[t.tone]}`}
          >
            <p className="text-sm font-semibold">{t.title}</p>
            {t.body && <p className="mt-0.5 text-[13px] text-muted">{t.body}</p>}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
