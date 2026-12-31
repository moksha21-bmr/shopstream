import { useEffect, useState } from 'react'
import AreaChart from '../../components/charts/AreaChart'
import BarList from '../../components/charts/BarList'
import Donut from '../../components/charts/Donut'
import { useLiveEvents } from '../../hooks/useLiveEvents'
import { getAnalytics, refreshAnalytics } from '../../lib/api'
import { formatPrice } from '../../lib/format'

const PERIODS = [7, 30, 90]

function compactRupees(paise) {
  const rupees = paise / 100
  if (rupees >= 100000) return `₹${(rupees / 100000).toFixed(1)}L`
  if (rupees >= 1000) return `₹${(rupees / 1000).toFixed(1)}k`
  return `₹${Math.round(rupees)}`
}

function dayLabel(day) {
  return new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  })
}

function change(current, previous) {
  if (previous === 0) {
    return current > 0 ? { text: 'New', tone: 'text-emerald-400' } : null
  }
  const percent = Math.round(((current - previous) / previous) * 100)
  if (percent === 0) return { text: 'No change', tone: 'text-slate-400' }
  return {
    text: `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent)}%`,
    tone: percent > 0 ? 'text-emerald-400' : 'text-rose-400',
  }
}

function Card({ title, children, className = '' }) {
  return (
    <section
      className={`rounded-2xl border border-white/10 bg-slate-900 p-5 ${className}`}
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Kpi({ label, value, current, previous, days }) {
  const delta = change(current, previous)
  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-slate-500">
        {delta ? (
          <>
            <span className={delta.tone}>{delta.text}</span> vs previous {days} days
          </>
        ) : (
          `No sales in the previous ${days} days`
        )}
      </p>
    </div>
  )
}

export default function Analytics() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading')
  const [reloadKey, setReloadKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState('')
  const [stale, setStale] = useState(false)

  useEffect(() => {
    let cancelled = false
    getAnalytics(days)
      .then((result) => {
        if (!cancelled) {
          setData(result)
          setStatus('ready')
        }
      })
      .catch((err) => {
        if (!cancelled) setStatus(err.status === 503 ? 'notready' : 'error')
      })
    return () => {
      cancelled = true
    }
  }, [days, reloadKey])

  // New orders after the last refresh make the numbers out of date
  useLiveEvents((event) => {
    if (event.type === 'orders.changed') setStale(true)
  })

  function chooseDays(value) {
    setDays(value)
    setStatus('loading')
  }

  async function refresh() {
    setRefreshing(true)
    setMessage('')
    try {
      const result = await refreshAnalytics()
      if (result.status === 'success') {
        setStale(false)
        setMessage('Data refreshed')
        setReloadKey((key) => key + 1)
      } else {
        setMessage(result.message || 'The refresh was skipped. Try again in a moment.')
      }
    } catch (err) {
      setMessage(err.message)
    }
    setRefreshing(false)
  }

  const chipClass = (active) =>
    `rounded-full px-4 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-500 text-white'
        : 'bg-white/5 text-slate-300 hover:bg-white/10'
    }`

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
          <p className="mt-2 text-slate-400">
            Sales insights from the analytics warehouse.
          </p>
        </div>
        <button
          onClick={refresh}
          disabled={refreshing}
          className="rounded-full bg-indigo-500 px-6 py-3 text-sm font-semibold transition hover:bg-indigo-400 disabled:opacity-60"
        >
          {refreshing ? 'Refreshing...' : 'Refresh data'}
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {PERIODS.map((period) => (
          <button
            key={period}
            className={chipClass(days === period)}
            onClick={() => chooseDays(period)}
          >
            Last {period} days
          </button>
        ))}
        {data?.last_success_at && (
          <span className="ml-2 text-xs text-slate-500">
            Data updated{' '}
            {new Date(data.last_success_at).toLocaleString('en-IN', {
              dateStyle: 'medium',
              timeStyle: 'short',
            })}
          </span>
        )}
      </div>

      {stale && (
        <p className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          There has been new order activity since the last refresh. Press{' '}
          <strong>Refresh data</strong> to include it.
        </p>
      )}
      {message && (
        <p className="mt-4 rounded-lg border border-white/10 bg-slate-900 px-4 py-3 text-sm text-slate-300">
          {message}
        </p>
      )}

      {status === 'error' && (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load the analytics. Is the backend running, and are you
          logged in as an admin?
        </p>
      )}
      {status === 'notready' && (
        <p className="mt-8 rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200">
          The analytics warehouse has not been set up on this database yet.
        </p>
      )}
      {status === 'loading' && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-900" />
          ))}
        </div>
      )}

      {status === 'ready' && data && (
        <div className="mt-6 space-y-6">
          {!data.last_success_at && (
            <p className="rounded-lg border border-indigo-400/20 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
              The warehouse is empty. Press <strong>Refresh data</strong> to
              load it.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi
              label="Revenue"
              value={formatPrice(data.kpis.current.revenue_paise)}
              current={data.kpis.current.revenue_paise}
              previous={data.kpis.previous.revenue_paise}
              days={days}
            />
            <Kpi
              label="Paid orders"
              value={data.kpis.current.orders}
              current={data.kpis.current.orders}
              previous={data.kpis.previous.orders}
              days={days}
            />
            <Kpi
              label="Units sold"
              value={data.kpis.current.units}
              current={data.kpis.current.units}
              previous={data.kpis.previous.units}
              days={days}
            />
            <Kpi
              label="Average order value"
              value={
                data.kpis.current.orders
                  ? formatPrice(
                      Math.round(
                        data.kpis.current.revenue_paise / data.kpis.current.orders,
                      ),
                    )
                  : '—'
              }
              current={
                data.kpis.current.orders
                  ? data.kpis.current.revenue_paise / data.kpis.current.orders
                  : 0
              }
              previous={
                data.kpis.previous.orders
                  ? data.kpis.previous.revenue_paise / data.kpis.previous.orders
                  : 0
              }
              days={days}
            />
          </div>

          <Card title="Revenue by day">
            <AreaChart
              data={data.trend}
              getValue={(point) => point.revenue_paise}
              formatValue={(value) => formatPrice(value)}
              formatLabel={dayLabel}
            />
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Top products">
              <BarList
                items={data.top_products.map((product) => ({
                  label: product.name,
                  sublabel: `${product.category} · ${product.units} sold`,
                  value: product.revenue_paise,
                }))}
                formatValue={compactRupees}
                emptyText="No paid orders in this period"
              />
            </Card>
            <Card title="Revenue by category">
              <BarList
                items={data.categories.map((category) => ({
                  label: category.category,
                  sublabel: `${category.units} ${category.units === 1 ? 'unit' : 'units'}`,
                  value: category.revenue_paise,
                }))}
                formatValue={compactRupees}
                emptyText="No paid orders in this period"
              />
            </Card>
            <Card title="Top states">
              <BarList
                items={data.states.map((state) => ({
                  label: state.state,
                  sublabel: `${state.orders} orders`,
                  value: state.revenue_paise,
                }))}
                formatValue={compactRupees}
                emptyText="No paid orders in this period"
              />
            </Card>
            <Card title="New and returning customers">
              <Donut
                parts={[
                  {
                    label: 'New',
                    value: data.customers.new,
                    color: '#818cf8',
                  },
                  {
                    label: 'Returning',
                    value: data.customers.returning,
                    color: '#e879f9',
                  },
                ]}
              />
            </Card>
          </div>

          <p className="text-xs text-slate-500">
            Revenue means product revenue from paid orders placed by customers,
            without shipping fees. The figures come from the analytics
            warehouse, which is loaded by the ETL job. Most orders on this demo
            site are simulated sample data.
          </p>
        </div>
      )}
    </div>
  )
}