import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FormField from '../components/FormField'
import ProductImage from '../components/ProductImage'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { createOrder } from '../lib/api'
import { formatPrice } from '../lib/format'
import { FREE_SHIPPING_OVER_PAISE, shippingFor } from '../lib/shipping'
import { INDIAN_STATES } from '../lib/states'

export default function Checkout() {
  const { user, logout } = useAuth()
  const { items, subtotalPaise, clearCart } = useCart()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    full_name: user?.full_name ?? '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postal_code: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const shipping = shippingFor(subtotalPaise)
  const total = subtotalPaise + shipping

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight">Your cart is empty</h1>
        <p className="mt-3 text-slate-400">Add something before checking out.</p>
        <Link
          to="/"
          className="mt-8 inline-block rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400"
        >
          Start shopping
        </Link>
      </main>
    )
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const order = await createOrder({
        items: items.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
        shipping_address: {
          ...form,
          full_name: form.full_name.trim(),
          line2: form.line2.trim() || null,
          country: 'India',
        },
      })
      clearCart()
            navigate(`/order/${order.id}`, {
        replace: true,
        state: { openPayment: true },
      })
    } catch (err) {
      if (err.status === 401) {
        // The login expired. Logging out sends the visitor to the login page
        // and brings them back here afterwards. The cart is kept.
        logout()
        return
      }
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <h1 className="text-3xl font-bold tracking-tight">Checkout</h1>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_24rem]">
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-white/10 bg-slate-900 p-6"
        >
          <h2 className="text-lg font-semibold">Shipping address</h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              label="Full name"
              id="full_name"
              autoComplete="name"
              required
              value={form.full_name}
              onChange={set('full_name')}
            />
            <FormField
              label="Phone"
              id="phone"
              type="tel"
              autoComplete="tel"
              minLength={7}
              maxLength={20}
              required
              value={form.phone}
              onChange={set('phone')}
            />
          </div>
          <FormField
            label="Address line 1"
            id="line1"
            autoComplete="address-line1"
            required
            value={form.line1}
            onChange={set('line1')}
          />
          <FormField
            label="Address line 2 (optional)"
            id="line2"
            autoComplete="address-line2"
            value={form.line2}
            onChange={set('line2')}
          />
          <div className="grid gap-5 sm:grid-cols-3">
            <FormField
              label="City"
              id="city"
              autoComplete="address-level2"
              required
              value={form.city}
              onChange={set('city')}
            />
            <div>
              <label
                htmlFor="state"
                className="block text-sm font-medium text-slate-300"
              >
                State
              </label>
              <select
                id="state"
                autoComplete="address-level1"
                required
                value={form.state}
                onChange={set('state')}
                className="mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm focus:border-indigo-400 focus:outline-none"
              >
                <option value="">Select state</option>
                {INDIAN_STATES.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </div>
            <FormField
              label="PIN code"
              id="postal_code"
              autoComplete="postal-code"
              minLength={3}
              maxLength={20}
              required
              value={form.postal_code}
              onChange={set('postal_code')}
            />
          </div>

          <p className="rounded-lg border border-indigo-400/20 bg-indigo-500/10 px-4 py-3 text-sm text-indigo-200">
            Next you will pay with a test card or UPI. This is a simulated
            gateway, so no real money is used.
          </p>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
              <p>{error}</p>
              <Link to="/cart" className="mt-1 inline-block underline">
                Back to cart
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-indigo-500 py-4 font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30 disabled:opacity-60"
          >
                        {submitting
              ? 'Placing order...'
              : `Continue to payment, ${formatPrice(total)}`}
          </button>
        </form>

        <aside className="h-fit rounded-2xl border border-white/10 bg-slate-900 p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <ul className="mt-4 space-y-4">
            {items.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <ProductImage
                  src={item.image}
                  alt={item.name}
                  name={item.name}
                  letterClass="text-xl"
                  className="aspect-square w-14 shrink-0 rounded-lg"
                />
                <div className="flex-1 text-sm">
                  <p className="font-medium">{item.name}</p>
                  <p className="text-slate-400">Qty {item.quantity}</p>
                </div>
                <p className="text-sm font-semibold">
                  {formatPrice(item.price_paise * item.quantity)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-6 space-y-3 border-t border-white/10 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-400">Subtotal</dt>
              <dd>{formatPrice(subtotalPaise)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Shipping</dt>
              <dd>{shipping === 0 ? 'Free' : formatPrice(shipping)}</dd>
            </div>
          </dl>
          {shipping > 0 && (
            <p className="mt-2 text-xs text-emerald-400">
              Add {formatPrice(FREE_SHIPPING_OVER_PAISE - subtotalPaise)} more
              for free shipping
            </p>
          )}
          <div className="mt-4 flex justify-between border-t border-white/10 pt-4 text-lg font-bold">
            <span>Total</span>
            <span>{formatPrice(total)}</span>
          </div>
        </aside>
      </div>
    </main>
  )
}