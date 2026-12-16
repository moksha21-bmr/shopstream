import { useEffect, useState } from 'react'
import ProductCard from './components/ProductCard'
import { getCategories, getProducts } from './lib/api'
import Hero from './components/Hero'

export default function App() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('loading')
  const [activeCategory, setActiveCategory] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')

  // Load the category chips once
  useEffect(() => {
    getCategories()
      .then(setCategories)
      .catch(() => {})
  }, [])

  // Wait until the visitor stops typing for 300 ms before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setStatus('loading')
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Reload products whenever the category or search term changes
  useEffect(() => {
    let cancelled = false
    const params = {}
    if (activeCategory) params.category = activeCategory
    if (search) params.search = search

    getProducts(params)
      .then((data) => {
        if (!cancelled) {
          setProducts(data)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })

    return () => {
      cancelled = true
    }
  }, [activeCategory, search])

  function chooseCategory(slug) {
    setActiveCategory(slug)
    setStatus('loading')
  }

  const chipClass = (active) =>
    `rounded-full px-4 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-500 text-white'
        : 'bg-white/5 text-slate-300 hover:bg-white/10'
    }`

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <h1 className="text-2xl font-bold tracking-tight">ShopStream</h1>
          <span className="text-sm text-slate-400">Live demo store</span>
        </div>
      </header>
      <Hero />

      <main id="shop" className="mx-auto max-w-7xl px-6 py-12">
        <h2 className="text-3xl font-bold tracking-tight">Shop all products</h2>
        <p className="mt-2 text-slate-400">Loaded live from the ShopStream API.</p>

        <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              className={chipClass(activeCategory === '')}
              onClick={() => chooseCategory('')}
            >
              All
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                className={chipClass(activeCategory === category.slug)}
                onClick={() => chooseCategory(category.slug)}
              >
                {category.name}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search products..."
            className="w-full rounded-full border border-white/10 bg-slate-900 px-5 py-3 text-sm placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none sm:w-80"
          />
        </div>

        {status === 'error' && (
          <p className="mt-10 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
            Could not load products. Is the backend running?
          </p>
        )}

        {status === 'ready' && products.length === 0 && (
          <p className="mt-10 rounded-xl border border-white/10 bg-slate-900 p-6 text-slate-400">
            No products match your search.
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