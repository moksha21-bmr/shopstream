import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatPrice } from '../lib/format'

export default function ProductCard({ product }) {
  const [imageFailed, setImageFailed] = useState(false)
  const image = product.images[0]
  const hasDiscount =
    product.compare_at_price_paise &&
    product.compare_at_price_paise > product.price_paise
  const discount = hasDiscount
    ? Math.round((1 - product.price_paise / product.compare_at_price_paise) * 100)
    : 0

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group block overflow-hidden rounded-2xl border border-white/10 bg-slate-900 transition duration-300 hover:-translate-y-2 hover:border-indigo-400/50 hover:shadow-2xl hover:shadow-indigo-500/20"
    >
      <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-linear-to-br from-indigo-500/30 to-fuchsia-500/20">
        {image && !imageFailed ? (
          <img
            src={image.url}
            alt={image.alt}
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
          />
        ) : (
          <span className="text-6xl font-bold text-white/70">
            {product.name.charAt(0)}
          </span>
        )}
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold">
            {discount}% OFF
          </span>
        )}
      </div>

      <div className="p-5">
        <p className="text-xs uppercase tracking-widest text-indigo-300">
          {product.category?.name}
        </p>
        <h3 className="mt-1 text-lg font-semibold">{product.name}</h3>
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-xl font-bold">
            {formatPrice(product.price_paise)}
          </span>
          {hasDiscount && (
            <span className="text-sm text-slate-500 line-through">
              {formatPrice(product.compare_at_price_paise)}
            </span>
          )}
        </div>
        {product.stock === 0 ? (
          <p className="mt-2 text-xs text-rose-400">Out of stock</p>
        ) : (
          product.stock <= 5 && (
            <p className="mt-2 text-xs text-amber-400">
              Only {product.stock} left
            </p>
          )
        )}
      </div>
    </Link>
  )
}