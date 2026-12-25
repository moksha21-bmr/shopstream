import { useEffect, useMemo, useState } from 'react'
import ProductFormModal from '../../components/ProductFormModal'
import {
  createProduct,
  getAdminProducts,
  getCategories,
  updateProduct,
} from '../../lib/api'
import { formatPrice } from '../../lib/format'

function StockCell({ product, onSave }) {
  const [value, setValue] = useState(String(product.stock))
  const [saving, setSaving] = useState(false)

  const valid = /^\d+$/.test(value)
  const changed = valid && Number(value) !== product.stock

  async function save() {
    setSaving(true)
    await onSave(product.id, { stock: Number(value) })
    setSaving(false)
  }

  const tone =
    product.stock === 0
      ? 'text-rose-400'
      : product.stock <= 5
        ? 'text-amber-400'
        : 'text-white'

  return (
    <div className="flex items-center gap-2">
      <input
        type="number"
        min="0"
        step="1"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-label={`Stock for ${product.name}`}
        className={`w-20 rounded-lg border border-white/10 bg-slate-950 px-3 py-2 text-sm focus:border-indigo-400 focus:outline-none ${tone}`}
      />
      {changed && (
        <button
          onClick={save}
          disabled={saving}
          className="rounded-full bg-indigo-500 px-3 py-1.5 text-xs font-semibold transition hover:bg-indigo-400 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      )}
    </div>
  )
}

export default function Products() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [query, setQuery] = useState('')
  // null = closed, 'new' = adding, or the product being edited
  const [formFor, setFormFor] = useState(null)

  useEffect(() => {
    let cancelled = false
    getAdminProducts()
      .then((data) => {
        if (!cancelled) {
          setProducts(data)
          setStatus('ready')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('error')
      })
    getCategories()
      .then((data) => {
        if (!cancelled) setCategories(data)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  async function patch(id, data) {
    setMessage('')
    setNotice('')
    try {
      const updated = await updateProduct(id, data)
      setProducts((list) => list.map((p) => (p.id === id ? updated : p)))
    } catch (err) {
      setMessage(err.message)
    }
  }

  async function handleSave(payload) {
    setMessage('')
    if (formFor === 'new') {
      const created = await createProduct(payload)
      setProducts((list) => [...list, created])
      setNotice(`Added ${created.name}`)
    } else {
      const updated = await updateProduct(formFor.id, payload)
      setProducts((list) => list.map((p) => (p.id === updated.id ? updated : p)))
      setNotice(`Saved ${updated.name}`)
    }
    setFormFor(null)
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q
      ? products.filter((p) => p.name.toLowerCase().includes(q))
      : products
  }, [products, query])

  const onSale = products.filter((p) => p.is_active).length

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Products</h1>
          <p className="mt-2 text-slate-400">
            Add products, edit details, restock and choose what customers can see.
          </p>
        </div>
        {status === 'ready' && (
          <button
            onClick={() => setFormFor('new')}
            className="rounded-full bg-indigo-500 px-6 py-3 text-sm font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30"
          >
            Add product
          </button>
        )}
      </div>

      {status === 'error' && (
        <p className="mt-8 rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-rose-300">
          Could not load the products. Is the backend running, and are you
          logged in as an admin?
        </p>
      )}

      {status === 'loading' && (
        <div className="mt-8 h-64 animate-pulse rounded-2xl bg-slate-900" />
      )}

      {status === 'ready' && (
        <>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-400">
              {products.length} products, {onSale} on sale
            </p>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name..."
              className="w-full rounded-full border border-white/10 bg-slate-900 px-5 py-2.5 text-sm placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none sm:w-72"
            />
          </div>

          {notice && (
            <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              {notice}
            </p>
          )}
          {message && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {message}
            </p>
          )}

          <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-slate-900">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">Price</th>
                  <th className="px-5 py-3 font-medium">Stock</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {visible.map((product) => (
                  <tr key={product.id}>
                    <td className="px-5 py-4">
                      <p className="font-medium">{product.name}</p>
                      <p className="text-xs text-slate-500">
                        {product.category?.name ?? 'No category'}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      {formatPrice(product.price_paise)}
                      {product.compare_at_price_paise && (
                        <span className="ml-2 text-xs text-slate-500 line-through">
                          {formatPrice(product.compare_at_price_paise)}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <StockCell product={product} onSave={patch} />
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            product.is_active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {product.is_active ? 'On sale' : 'Hidden'}
                        </span>
                        <button
                          onClick={() =>
                            patch(product.id, { is_active: !product.is_active })
                          }
                          className="text-xs text-slate-300 underline-offset-2 transition hover:text-white hover:underline"
                        >
                          {product.is_active ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <button
                        onClick={() => setFormFor(product)}
                        className="rounded-full border border-white/10 px-4 py-1.5 text-xs font-medium transition hover:bg-white/5"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
                {visible.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                      No products match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {formFor !== null && (
        <ProductFormModal
          key={formFor === 'new' ? 'new' : formFor.id}
          product={formFor === 'new' ? null : formFor}
          categories={categories}
          onSubmit={handleSave}
          onClose={() => setFormFor(null)}
        />
      )}
    </div>
  )
}