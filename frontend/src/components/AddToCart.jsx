import { useEffect, useState } from 'react'
import { useCart } from '../hooks/useCart'

export default function AddToCart({ product }) {
  const { items, addItem } = useCart()
  const [quantity, setQuantity] = useState(1)
  const [justAdded, setJustAdded] = useState(false)

  const inCart = items.find((item) => item.id === product.id)?.quantity ?? 0
  const available = Math.max(product.stock - inCart, 0)

  // Hide the "Added" message after a moment
  useEffect(() => {
    if (!justAdded) return
    const timer = setTimeout(() => setJustAdded(false), 1500)
    return () => clearTimeout(timer)
  }, [justAdded])

  if (product.stock === 0) {
    return (
      <button
        disabled
        className="mt-8 w-full rounded-full bg-slate-800 py-4 font-semibold text-slate-500"
      >
        Out of stock
      </button>
    )
  }

  if (available === 0) {
    return (
      <div className="mt-8">
        <button
          disabled
          className="w-full rounded-full bg-slate-800 py-4 font-semibold text-slate-500"
        >
          All available stock is in your cart
        </button>
        <p className="mt-3 text-sm text-slate-400">
          {inCart} in your cart
        </p>
      </div>
    )
  }

  const qty = Math.min(quantity, available)

  function handleAdd() {
    addItem(product, qty)
    setJustAdded(true)
    setQuantity(1)
  }

  return (
    <div className="mt-8">
      <div className="flex items-center gap-4">
        <div className="flex items-center rounded-full border border-white/10">
          <button
            onClick={() => setQuantity(Math.max(qty - 1, 1))}
            disabled={qty <= 1}
            aria-label="Decrease quantity"
            className="h-12 w-12 text-xl transition hover:text-indigo-300 disabled:opacity-30"
          >
            −
          </button>
          <span className="w-8 text-center font-semibold">{qty}</span>
          <button
            onClick={() => setQuantity(Math.min(qty + 1, available))}
            disabled={qty >= available}
            aria-label="Increase quantity"
            className="h-12 w-12 text-xl transition hover:text-indigo-300 disabled:opacity-30"
          >
            +
          </button>
        </div>

        <button
          onClick={handleAdd}
          className="flex-1 rounded-full bg-indigo-500 py-4 font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30"
        >
          {justAdded ? 'Added to cart ✓' : 'Add to cart'}
        </button>
      </div>
      {inCart > 0 && (
        <p className="mt-3 text-sm text-slate-400">{inCart} already in your cart</p>
      )}
    </div>
  )
}