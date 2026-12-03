import { ArrowRight, Loader2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { canteenById, canteensOf, CATEGORY_LABEL, dishPhoto, walkMin } from '../lib/seed'
import { now, useApp } from '../lib/store'
import { fmtTime, openState } from '../lib/time'
import { inr } from '../lib/ui'

type Pick = { itemId: string; reason: string }

const IDEAS = ['Something spicy under ₹80', 'Quick veg lunch, 10 mins', 'Light snack with chai']

/** Gemini-powered meal finder: free text in, picks from live open menus out. */
export function AskAI() {
  const user = useApp((s) => s.user)!
  const here = useApp((s) => s.here)
  const menu = useApp((s) => s.menu)
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [reply, setReply] = useState<string | null>(null)
  const [picks, setPicks] = useState<Pick[]>([])
  const [err, setErr] = useState<string | null>(null)

  const ask = async (text: string) => {
    const query = text.trim()
    if (!query || busy) return
    setQ(query)
    setBusy(true)
    setErr(null)
    const t = now()
    const open = canteensOf(user.campusId).filter((c) => openState(c, t).open)
    const options = menu
      .filter((m) => m.stock > 0 && open.some((c) => c.id === m.canteenId))
      .map((m) => {
        const c = canteenById(m.canteenId)!
        return {
          itemId: m.id,
          name: m.name,
          canteen: c.name,
          price: m.price,
          veg: m.veg,
          prepMin: m.prepMin,
          walkMin: here ? walkMin(c.campusId, here, c.blockId) : null,
          category: CATEGORY_LABEL[m.category],
        }
      })
    try {
      const r = await fetch('/api/ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query, time: fmtTime(t), options }),
      })
      const data = await r.json()
      if (!r.ok) throw new Error(data.error ?? 'Gemini is unavailable right now.')
      setReply(data.reply)
      setPicks(data.picks ?? [])
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Gemini is unavailable right now.')
      setPicks([])
      setReply(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mx-5 mt-4 rounded-3xl border border-indigo-100 bg-paper p-4 shadow-card" aria-label="Ask Gemini">
      <p className="flex items-center gap-2 font-display text-lg font-bold">
        <Sparkles size={18} className="text-turmeric" /> What are you craving?
      </p>
      <p className="text-[13px] text-muted">Gemini picks from what's open and in stock right now.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void ask(q)
        }}
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="e.g. spicy, under ₹80, ready in 10 min"
          aria-label="Describe what you want to eat"
          className="min-w-0 flex-1 rounded-2xl border border-line bg-cream px-3.5 py-2.5 text-base outline-none focus:border-indigo"
        />
        <button disabled={busy} className="tap grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo text-white disabled:opacity-60" aria-label="Ask Gemini">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <ArrowRight size={18} />}
        </button>
      </form>
      {!reply && !err && !busy && (
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          {IDEAS.map((i) => (
            <button key={i} onClick={() => void ask(i)} className="tap shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo">
              {i}
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-3 rounded-2xl bg-chili-50 px-3 py-2 text-[13px] text-chili">{err}</p>}
      {reply && (
        <div className="mt-3 space-y-2">
          <p className="text-[13px]">{reply}</p>
          {picks.map((p) => {
            const m = menu.find((x) => x.id === p.itemId)
            const c = m && canteenById(m.canteenId)
            if (!m || !c) return null
            return (
              <Link key={p.itemId} to={`/c/${c.id}`} className="tap flex items-center gap-3 rounded-2xl bg-cream p-2.5">
                <img src={dishPhoto(m.dishId)} alt="" className="size-12 rounded-xl object-cover" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {m.name} · {inr(m.price)}
                  </span>
                  <span className="block truncate text-xs text-muted">{c.name}</span>
                  <span className="block text-xs text-indigo">{p.reason}</span>
                </span>
                <ArrowRight size={16} className="shrink-0 text-muted" />
              </Link>
            )
          })}
          <p className="text-[11px] text-muted">Powered by Google Gemini</p>
        </div>
      )}
    </section>
  )
}
