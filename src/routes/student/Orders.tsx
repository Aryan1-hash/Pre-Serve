import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Empty, StatusPill } from '../../components/ui'
import { canteenById, dishPhoto } from '../../lib/seed'
import { etaOf, isActive, useApp } from '../../lib/store'
import { fmtTime } from '../../lib/time'
import type { Order } from '../../lib/types'
import { inr } from '../../lib/ui'

export default function Orders() {
  const userId = useApp((s) => s.user?.id)
  const orders = useApp((s) => s.orders).filter((o) => o.userId === userId)
  const active = orders.filter(isActive).sort((a, b) => a.slotStart - b.slotStart)
  const past = orders.filter((o) => !isActive(o)).sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="px-5 pt-[max(18px,env(safe-area-inset-top))]">
      <h1 className="font-display text-2xl font-extrabold">Your orders</h1>
      {!orders.length && (
        <Empty img="/img/pickup.webp" title="No orders yet" body="Pre-order before the bell and skip the queue.">
          <Link to="/" className="tap rounded-full bg-indigo px-6 py-3 font-semibold text-white">
            Browse menu
          </Link>
        </Empty>
      )}
      {active.length > 0 && <Group title="Active" orders={active} />}
      {past.length > 0 && <Group title="Past" orders={past} />}
    </div>
  )
}

function Group({ title, orders }: { title: string; orders: Order[] }) {
  const ops = useApp((s) => s.ops)
  return (
    <section className="mt-5">
      <h2 className="mb-2 text-xs font-bold tracking-wider text-muted uppercase">{title}</h2>
      <div className="space-y-2.5">
        {orders.map((o) => (
          <Link key={o.id} to={`/orders/${o.id}`} className="card tap flex items-center gap-3 p-3.5">
            <div className="flex -space-x-2 text-2xl">
              {o.lines.slice(0, 2).map((l) => (
                <img key={l.itemId} src={dishPhoto(l.dishId)} alt="" className="size-11 rounded-full object-cover ring-2 ring-paper" />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="font-display font-bold">{o.token}</span>
                <StatusPill status={o.status} />
              </div>
              <p className="truncate text-[13px] text-muted">
                {canteenById(o.canteenId)?.name} · {isActive(o) ? `Pickup ${fmtTime(etaOf(o, ops))}` : new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{' '}
                · {inr(o.total)}
              </p>
            </div>
            <ChevronRight size={18} className="text-muted" />
          </Link>
        ))}
      </div>
    </section>
  )
}
