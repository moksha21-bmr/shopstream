import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { getOrder } from '../lib/api'
import { formatPrice } from '../lib/format'
import NotFound from './NotFound'

function OrderView({ id }) {
  const [order, setOrder] = useState(null)
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let cancelled = false
    getOrder(id)
      .then((data) => {
        if (!cancelled) {
          setOrder(data)
          setStatus('ready')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus(err.status === 404 || err.status === 422 ? 'notfound' : 'error')
        }
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (status === 'notfound') return <NotFound />

  if (status === 'error') {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load this order. Is the backend running?
        </p>
      </main>
    )
  }

  if (status === 'loading') {
    return (
      <main className="mx-auto max-w-3xl px-6 py-12">
        <div className="h-64 animate-pulse rounded-2xl bg-slate-900" />
      </main>
    )
  }

  const address = order.shipping_address
  const placedAt = new Date(order.created_at).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  })

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <p className="text-sm font-semibold uppercase tracking-widest text-emerald-400">
        Order placed
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">
        Thank you for your order
      </h1>
      <p className="mt-2 text-slate-400">
        Order #{order.id}, placed on {placedAt}
      </p>

      <div className="mt-6 flex flex-wrap gap-3 text-sm">
        <span className="rounded-full bg-amber-500/15 px-3 py-1 font-medium capitalize text-amber-300">
          Status: {order.status}
        </span>
        <span className="rounded-full bg-slate-800 px-3 py-1 font-medium capitalize text-slate-300">
          Payment: {order.payment_status}
        </span>
      </div>

      <section className="mt-8 rounded-2xl border border-white/10 bg-slate-900 p-6">
        <h2 className="text-lg font-semibold">Items</h2>
        <ul className="mt-4 divide-y divide-white/10">
          {order.items.map((item, i) => (
            <li key={i} className="flex justify-between gap-4 py-3 text-sm">
              <span>
                {item.product_name}{' '}
                <span className="text-slate-400">× {item.quantity}</span>
              </span>
              <span className="font-semibold">
                {formatPrice(item.unit_price_paise * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-white/10 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-400">Subtotal</dt>
            <dd>{formatPrice(order.subtotal_paise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-400">Shipping</dt>
            <dd>
              {order.shipping_paise === 0 ? 'Free' : formatPrice(order.shipping_paise)}
            </dd>
          </div>
          <div className="flex justify-between pt-2 text-lg font-bold">
            <dt>Total</dt>
            <dd>{formatPrice(order.total_paise)}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-6 rounded-2xl border border-white/10 bg-slate-900 p-6 text-sm">
        <h2 className="text-lg font-semibold">Shipping to</h2>
        <address className="mt-3 not-italic leading-relaxed text-slate-300">
          {address.full_name}
          <br />
          {address.line1}
          {address.line2 && (
            <>
              <br />
              {address.line2}
            </>
          )}
          <br />
          {address.city}, {address.state} {address.postal_code}
          <br />
          {address.country}
          <br />
          Phone: {address.phone}
        </address>
      </section>

      <Link
        to="/"
        className="mt-8 inline-block rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400"
      >
        Continue shopping
      </Link>
    </main>
  )
}

export default function OrderConfirmation() {
  const { id } = useParams()
  // The key makes React start fresh whenever the order id changes
  return <OrderView key={id} id={id} />
}