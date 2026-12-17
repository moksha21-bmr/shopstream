import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ProductImage from '../components/ProductImage'
import { getProduct } from '../lib/api'
import { formatPrice } from '../lib/format'
import NotFound from './NotFound'
import AddToCart from '../components/AddToCart'

function ProductView({ slug }) {
  const [product, setProduct] = useState(null)
  const [status, setStatus] = useState('loading')
  const [selected, setSelected] = useState(0)

  useEffect(() => {
    let cancelled = false
    getProduct(slug)
      .then((data) => {
        if (!cancelled) {
          setProduct(data)
          setStatus('ready')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setStatus(err.message === 'not_found' ? 'notfound' : 'error')
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (status === 'notfound') return <NotFound />

  if (status === 'error') {
    return (
      <main className="mx-auto max-w-7xl px-6 py-12">
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load this product. Is the backend running?
        </p>
      </main>
    )
  }

  if (status === 'loading') {
    return (
      <main className="mx-auto grid max-w-7xl gap-10 px-6 py-10 lg:grid-cols-2">
        <div className="aspect-square animate-pulse rounded-3xl bg-slate-900" />
        <div className="space-y-4">
          <div className="h-6 w-1/3 animate-pulse rounded bg-slate-900" />
          <div className="h-10 w-2/3 animate-pulse rounded bg-slate-900" />
          <div className="h-24 animate-pulse rounded bg-slate-900" />
        </div>
      </main>
    )
  }

  const images = product.images
  const current = images[selected]
  const hasDiscount =
    product.compare_at_price_paise &&
    product.compare_at_price_paise > product.price_paise
  const discount = hasDiscount
    ? Math.round((1 - product.price_paise / product.compare_at_price_paise) * 100)
    : 0
  const savings = hasDiscount
    ? product.compare_at_price_paise - product.price_paise
    : 0

  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <nav className="text-sm text-slate-400">
        <Link to="/" className="hover:text-white">
          Shop
        </Link>
        {product.category && (
          <>
            <span className="mx-2">/</span>
            <span>{product.category.name}</span>
          </>
        )}
        <span className="mx-2">/</span>
        <span className="text-slate-200">{product.name}</span>
      </nav>

      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div>
          <ProductImage
            key={current?.url ?? 'none'}
            src={current?.url}
            alt={current?.alt ?? product.name}
            name={product.name}
            letterClass="text-9xl"
            className="aspect-square rounded-3xl border border-white/10"
          />
          {images.length > 1 && (
            <div className="mt-4 grid grid-cols-4 gap-3">
              {images.map((img, i) => (
                <button
                  key={img.url}
                  onClick={() => setSelected(i)}
                  aria-label={`Show image ${i + 1}`}
                  className={`overflow-hidden rounded-xl border-2 transition ${
                    i === selected
                      ? 'border-indigo-400'
                      : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <ProductImage
                    src={img.url}
                    alt={img.alt}
                    name={product.name}
                    letterClass="text-2xl"
                    className="aspect-square"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          {product.category && (
            <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
              {product.category.name}
            </p>
          )}
          <h1 className="mt-2 text-4xl font-bold tracking-tight">
            {product.name}
          </h1>

          <div className="mt-6 flex flex-wrap items-baseline gap-3">
            <span className="text-4xl font-bold">
              {formatPrice(product.price_paise)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-lg text-slate-500 line-through">
                  {formatPrice(product.compare_at_price_paise)}
                </span>
                <span className="rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold">
                  {discount}% OFF
                </span>
              </>
            )}
          </div>
          {hasDiscount && (
            <p className="mt-2 text-sm text-emerald-400">
              You save {formatPrice(savings)}
            </p>
          )}

          <p className="mt-6 text-sm">
            {product.stock === 0 ? (
              <span className="text-rose-400">Out of stock</span>
            ) : product.stock <= 5 ? (
              <span className="text-amber-400">
                Only {product.stock} left, order soon
              </span>
            ) : (
              <span className="text-emerald-400">In stock</span>
            )}
          </p>

          <p className="mt-6 leading-relaxed text-slate-300">
            {product.description}
          </p>

                    <p className="mt-6 leading-relaxed text-slate-300">
            {product.description}
          </p>
          <AddToCart product={product} />
        </div>
      </div>
    </main>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  // The key makes React start fresh whenever the slug changes
  return <ProductView key={slug} slug={slug} />
}