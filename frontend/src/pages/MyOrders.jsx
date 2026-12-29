import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMyOrders } from '../lib/api'
import { formatPrice } from '../lib/format'
import { ORDER_STATUS_STYLE } from '../lib/orderStatus'
import { useLiveEvents } from '../hooks/useLiveEvents'

export default function MyOrders() {
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let cancelled = false
    getMyOrders()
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
  }, [])

  
  useLiveEvents((event) => {
    if (event.type === 'order.updated') {
      setOrders((list) =>
        list.some((o) => o.id === event.order.id)
          ? list.map((o) => (o.id === event.order.id ? event.order : o))
          : [event.order, ...list],
      )
    } else if (event.type === 'live.reconnected') {
      getMyOrders()
        .then(setOrders)
        .catch(() => {})
    }
  })

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight">My orders</h1>
      <p className="mt-2 text-slate-400">Everything you have ordered, newest first.</p>

      {status === 'error' && (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load your orders. Is the backend running?
        </p>
      )}

      {status === 'loading' && (
        <div className="mt-8 space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl bg-slate-900" />
          ))}
        </div>
      )}

      {status === 'ready' && orders.length === 0 && (
        <div className="mt-10 rounded-2xl border border-white/10 bg-slate-900 p-10 text-center">
          <p className="text-lg font-semibold">No orders yet</p>
          <p className="mt-2 text-slate-400">
            When you place an order, it will show up here.
          </p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400"
          >
            Start shopping
          </Link>
        </div>
      )}

      {status === 'ready' && orders.length > 0 && (
        <ul className="mt-8 space-y-4">
          {orders.map((order) => {
            const isPaid = order.payment_status === 'paid'
            const canPay = !isPaid && order.status !== 'cancelled'
            return (
              <li
                key={order.id}
                className="rounded-2xl border border-white/10 bg-slate-900 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">Order #{order.id}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(order.created_at).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}
                    </p>
                  </div>
                  <div className="flex gap-2 text-xs">
                    <span
                      className={`rounded-full px-3 py-1 font-medium capitalize ${
                        ORDER_STATUS_STYLE[order.status] ?? ORDER_STATUS_STYLE.pending
                      }`}
                    >
                      {order.status}
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 font-medium ${
                        isPaid
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {isPaid ? 'Paid' : 'Unpaid'}
                    </span>
                  </div>
                </div>

                <ul className="mt-4 space-y-1 text-sm text-slate-300">
                  {order.items.map((item, i) => (
                    <li key={i}>
                      {item.product_name}{' '}
                      <span className="text-slate-500">× {item.quantity}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <p className="font-bold">{formatPrice(order.total_paise)}</p>
                  <div className="flex gap-3">
                    {canPay && (
                      <Link
                        to={`/order/${order.id}`}
                        state={{ openPayment: true }}
                        className="rounded-full bg-indigo-500 px-5 py-2 text-sm font-semibold transition hover:bg-indigo-400"
                      >
                        Pay now
                      </Link>
                    )}
                    <Link
                      to={`/order/${order.id}`}
                      className="rounded-full border border-white/10 px-5 py-2 text-sm font-medium transition hover:bg-white/5"
                    >
                      View details
                    </Link>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}