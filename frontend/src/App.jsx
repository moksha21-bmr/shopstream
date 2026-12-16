import { useEffect, useState } from 'react'
import ProductCard from './components/ProductCard'
import { getProducts } from './lib/api'

export default function App() {
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    getProducts()
      .then((data) => {
        setProducts(data)
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [])

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <h1 className="text-2xl font-bold tracking-tight">ShopStream</h1>
          <span className="text-sm text-slate-400">Live demo store</span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-12">
        <h2 className="text-3xl font-bold tracking-tight">Featured products</h2>
        <p className="mt-2 text-slate-400">Loaded live from the ShopStream API.</p>

        {status === 'error' && (
          <p className="mt-10 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
            Could not load products. Is the backend running?
          </p>
        )}

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {status === 'loading' &&
            Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="aspect-3/4 animate-pulse rounded-2xl bg-slate-900"
              />
            ))}
          {status === 'ready' &&
            products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
        </div>
      </main>
    </div>
  )
}