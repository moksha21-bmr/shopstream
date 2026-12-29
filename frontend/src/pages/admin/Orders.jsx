import { useEffect, useState } from 'react'
import { getAdminOrders, updateOrderStatus } from '../../lib/api'
import { formatPrice } from '../../lib/format'
import { useLiveEvents } from '../../hooks/useLiveEvents'

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
]

const STATUS_STYLE = {
  pending: 'bg-amber-500/15 text-amber-300',
  confirmed: 'bg-sky-500/15 text-sky-300',
  shipped: 'bg-indigo-500/15 text-indigo-300',
  delivered: 'bg-emerald-500/15 text-emerald-300',
  cancelled: 'bg-slate-800 text-slate-400',
}

function nextStep(order) {
  if (order.status === 'confirmed' && order.payment_status === 'paid') {
    return { status: 'shipped', label: 'Mark shipped' }
  }
  if (order.status === 'shipped') {
    return { status: 'delivered', label: 'Mark delivered' }
  }
  return null
}

export default function Orders() {
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('loading')
  const [filter, setFilter] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let cancelled = false
    getAdminOrders(filter)
      .then((data) => {
        if (!cancelled) {
          setOrders(data)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [filter])

  
  useLiveEvents((event) => {
    if (event.type === 'orders.changed' || event.type === 'live.reconnected') {
      getAdminOrders(filter)
        .then((data) => {
          setOrders(data)
          setStatus('ready')
        })
        .catch(() => {})
    }
  })

  function chooseFilter(value) {
    setFilter(value)
    setStatus('loading')
    setMessage('')
  }

  async function change(order, newStatus) {
    if (
      newStatus === 'cancelled' &&
      !window.confirm(
        `Cancel order #${order.id}? The reserved stock will be returned.`,
      )
    ) {
      return
    }
    setBusyId(order.id)
    setMessage('')
    try {
      const updated = await updateOrderStatus(order.id, newStatus)
      setOrders((list) =>
        filter && updated.status !== filter
          ? list.filter((o) => o.id !== updated.id)
          : list.map((o) => (o.id === updated.id ? updated : o)),
      )
    } catch (err) {
      setMessage(err.message)
    }
    setBusyId(null)
  }

  const chipClass = (active) =>
    `rounded-full px-4 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-500 text-white'
        : 'bg-white/5 text-slate-300 hover:bg-white/10'
    }`

  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
      <p className="mt-2 text-slate-400">
        Follow every order from payment to delivery.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            className={chipClass(filter === f.value)}
            onClick={() => chooseFilter(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {message && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
        >
          {message}
        </p>
      )}

      {status === 'error' && (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load the orders. Is the backend running, and are you logged
          in as an admin?
        </p>
      )}

      {status === 'loading' && (
        <div className="mt-6 h-64 animate-pulse rounded-2xl bg-slate-900" />
      )}

      {status === 'ready' && (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-white/10 bg-slate-900">
          <table className="w-full min-w-[56rem] text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-3 font-medium">Order</th>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Items</th>
                <th className="px-5 py-3 font-medium">Total</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {orders.map((order) => {
                const step = nextStep(order)
                const canCancel =
                  order.status === 'pending' && order.payment_status !== 'paid'
                return (
                  <tr key={order.id} className="align-top">
                    <td className="px-5 py-4">
                      <p className="font-semibold">#{order.id}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(order.created_at).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-medium">{order.customer_name}</p>
                      <p className="text-xs text-slate-500">
                        {order.customer_email}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-slate-300">
                      {order.items.map((item, i) => (
                        <p key={i}>
                          {item.product_name}{' '}
                          <span className="text-slate-500">× {item.quantity}</span>
                        </p>
                      ))}
                    </td>
                    <td className="px-5 py-4 font-medium">
                      {formatPrice(order.total_paise)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-col items-start gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                            STATUS_STYLE[order.status] ?? STATUS_STYLE.pending
                          }`}
                        >
                          {order.status}
                        </span>
                        <span
                          className={`text-xs ${
                            order.payment_status === 'paid'
                              ? 'text-emerald-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'Paid' : 'Unpaid'}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-2">
                        {step && (
                          <button
                            onClick={() => change(order, step.status)}
                            disabled={busyId === order.id}
                            className="rounded-full bg-indigo-500 px-4 py-1.5 text-xs font-semibold transition hover:bg-indigo-400 disabled:opacity-60"
                          >
                            {step.label}
                          </button>
                        )}
                        {canCancel && (
                          <button
                            onClick={() => change(order, 'cancelled')}
                            disabled={busyId === order.id}
                            className="rounded-full border border-rose-500/40 px-4 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        )}
                        {!step && !canCancel && (
                          <span className="text-xs text-slate-500">None</span>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    No orders here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}