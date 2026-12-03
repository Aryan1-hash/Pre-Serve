import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

/**
 * Horizontal chip row with an always-visible slide bar underneath.
 * Native scrollbars are hidden on phones and missing for mouse users, so this
 * draws its own: drag or tap the bar to scroll, or swipe the row as usual.
 */
export function ScrollRow({ children, className = '', tone = 'dark', barClassName = 'mx-4' }: { children: ReactNode; className?: string; tone?: 'dark' | 'light'; barClassName?: string }) {
  const row = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const [m, setM] = useState({ size: 1, pos: 0, can: false })

  const measure = () => {
    const el = row.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setM({ size: el.clientWidth / el.scrollWidth, pos: max > 0 ? el.scrollLeft / max : 0, can: max > 2 })
  }

  useEffect(() => {
    measure()
    const ro = new ResizeObserver(measure)
    if (row.current) {
      ro.observe(row.current)
      for (const c of Array.from(row.current.children)) ro.observe(c)
    }
    return () => ro.disconnect()
  }, [])

  const seek = (e: PointerEvent, smooth: boolean) => {
    const el = row.current
    const tr = track.current
    if (!el || !tr) return
    const r = tr.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (e.clientX - r.left - (r.width * m.size) / 2) / (r.width * (1 - m.size))))
    el.scrollTo({ left: ratio * (el.scrollWidth - el.clientWidth), behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <div>
      <div ref={row} onScroll={measure} className={`no-scrollbar flex overflow-x-auto ${className}`}>
        {children}
      </div>
      {m.can && (
        <div
          ref={track}
          role="scrollbar"
          aria-orientation="horizontal"
          aria-valuenow={Math.round(m.pos * 100)}
          aria-label="Slide to see more"
          onPointerDown={(e) => {
            dragging.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            seek(e, true)
          }}
          onPointerMove={(e) => dragging.current && seek(e, false)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
          className={`relative mt-2.5 h-1.5 cursor-pointer touch-none rounded-full ${tone === 'dark' ? 'bg-white/20' : 'bg-line'} ${barClassName}`}
        >
          <div
            className={`absolute inset-y-0 rounded-full transition-[left] duration-75 ${tone === 'dark' ? 'bg-turmeric' : 'bg-indigo'}`}
            style={{ width: `${m.size * 100}%`, left: `${m.pos * (1 - m.size) * 100}%` }}
          />
        </div>
      )}
    </div>
  )
}
