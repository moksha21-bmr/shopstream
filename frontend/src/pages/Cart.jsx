import { Link } from 'react-router-dom'
import ProductImage from '../components/ProductImage'
import { useCart } from '../hooks/useCart'
import { formatPrice } from '../lib/format'

export default function Cart() {
  const { items, count, subtotalPaise, setQuantity, removeItem, clearCart } =
    useCart()

  if (items.length === 0) {
    return (
      <main className="mx-auto max-w-7xl px-6 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight">Your cart is empty</h1>
        <p className="mt-3 text-slate-400">
          Add something you like and it will show up here.
        </p>
        <Link
          to="/"
          className="mt-8 inline-block rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400"
        >
          Start shopping
        </Link>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <div className="flex items-baseline justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Your cart</h1>
        <button
          onClick={clearCart}
          className="text-sm text-slate-400 transition hover:text-rose-400"
        >
          Clear cart
        </button>
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem]">
        <ul className="space-y-4">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex gap-4 rounded-2xl border border-white/10 bg-slate-900 p-4"
            >
              <Link
                to={`/product/${item.slug}`}
                className="w-24 shrink-0 sm:w-28"
              >
                <ProductImage
                  src={item.image}
                  alt={item.name}
                  name={item.name}
                  letterClass="text-3xl"
                  className="aspect-square rounded-xl"
                />
              </Link>

              <div className="flex flex-1 flex-col justify-between">
                <div className="flex justify-between gap-4">
                  <div>
                    <Link
                      to={`/product/${item.slug}`}
                      className="font-semibold transition hover:text-indigo-300"
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1 text-sm text-slate-400">
                      {formatPrice(item.price_paise)} each
                    </p>
                  </div>
                  <p className="font-bold">
                    {formatPrice(item.price_paise * item.quantity)}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center rounded-full border border-white/10">
                    <button
                      onClick={() => setQuantity(item.id, item.quantity - 1)}
                      disabled={item.quantity <= 1}
                      aria-label={`Decrease quantity of ${item.name}`}
                      className="h-9 w-9 text-lg transition hover:text-indigo-300 disabled:opacity-30"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => setQuantity(item.id, item.quantity + 1)}
                      disabled={item.quantity >= item.stock}
                      aria-label={`Increase quantity of ${item.name}`}
                      className="h-9 w-9 text-lg transition hover:text-indigo-300 disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-sm text-slate-400 transition hover:text-rose-400"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="h-fit rounded-2xl border border-white/10 bg-slate-900 p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-400">Items ({count})</dt>
              <dd>{formatPrice(subtotalPaise)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-400">Shipping</dt>
              <dd className="text-slate-400">Calculated at checkout</dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-white/10 pt-4 text-lg font-bold">
            <span>Subtotal</span>
            <span>{formatPrice(subtotalPaise)}</span>
          </div>
          <Link
            to="/checkout"
            className="mt-6 block w-full rounded-full bg-indigo-500 py-4 text-center font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30"
          >
            Proceed to checkout
          </Link>
        </aside>
      </div>
    </main>
  )
}