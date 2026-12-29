import { useEffect, useState } from 'react'
import { getAdminStats } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import { useLiveEvents } from '../../hooks/useLiveEvents'

function StatCard({ label, value, hint, tone = 'text-white' }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className={`mt-2 text-3xl font-bold tracking-tight ${tone}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let cancelled = false
    getAdminStats()
      .then((data) => {
        if (!cancelled) {
          setStats(data)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [])

  
  useLiveEvents((event) => {
    if (event.type === 'orders.changed' || event.type === 'live.reconnected') {
      getAdminStats()
        .then((data) => {
          setStats(data)
          setStatus('ready')
        })
        .catch(() => {})
    }
  })

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
      <p className="mt-2 text-slate-400">A quick look at how the store is doing.</p>

      {status === 'error' && (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load the numbers. Is the backend running, and are you logged
          in as an admin?
        </p>
      )}

      {status === 'loading' && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-900" />
          ))}
        </div>
      )}

      {status === 'ready' && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            label="Revenue"
            value={formatPrice(stats.revenue_paise)}
            hint="From paid orders"
            tone="text-emerald-400"
          />
          <StatCard
            label="Paid orders"
            value={stats.paid_orders}
            hint={`${stats.orders} orders in total`}
          />
          <StatCard
            label="Waiting for payment"
            value={stats.unpaid_orders}
            tone={stats.unpaid_orders > 0 ? 'text-amber-400' : 'text-white'}
          />
          <StatCard label="Customers" value={stats.customers} />
          <StatCard
            label="Products on sale"
            value={stats.products}
            hint="Active products only"
          />
          <StatCard
            label="Stock alerts"
            value={stats.low_stock_products + stats.out_of_stock_products}
            hint={`${stats.low_stock_products} low (5 or fewer), ${stats.out_of_stock_products} out of stock`}
            tone={
              stats.low_stock_products + stats.out_of_stock_products > 0
                ? 'text-rose-400'
                : 'text-white'
            }
          />
        </div>
      )}
    </div>
  )
}