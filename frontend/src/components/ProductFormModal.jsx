import { useEffect, useState } from 'react'
import FormField from './FormField'

const fieldClass =
  'mt-2 w-full rounded-xl border border-white/10 bg-slate-950 px-4 py-3 text-sm placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none'
const labelClass = 'block text-sm font-medium text-slate-300'

function toRupeeText(paise) {
  if (paise == null) return ''
  return (paise / 100).toFixed(2).replace(/\.00$/, '')
}

// Turns "499" or "499.50" into paise, without floating-point rounding errors
function toPaise(text) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.trim())
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

export default function ProductFormModal({
  product,
  categories,
  onSubmit,
  onClose,
}) {
  const editing = Boolean(product)
  const [form, setForm] = useState({
    name: product?.name ?? '',
    category_id: product?.category ? String(product.category.id) : '',
    price: toRupeeText(product?.price_paise),
    compare: toRupeeText(product?.compare_at_price_paise),
    stock: String(product?.stock ?? 0),
    description: product?.description ?? '',
    is_featured: product?.is_featured ?? false,
    is_active: product?.is_active ?? true,
    image: '',
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [submitting, onClose])

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const toggle = (field) => (e) =>
    setForm({ ...form, [field]: e.target.checked })

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')

    const price = toPaise(form.price)
    if (price === null || price <= 0) {
      setError('Enter a selling price above zero, for example 499 or 499.50')
      return
    }
    let compare = null
    if (form.compare.trim() !== '') {
      compare = toPaise(form.compare)
      if (compare === null) {
        setError('The old price must be a number such as 699')
        return
      }
      if (compare <= price) {
        setError('The old price must be higher than the selling price, or left empty')
        return
      }
    }
    if (!/^\d+$/.test(form.stock.trim())) {
      setError('Stock must be a whole number such as 25')
      return
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price_paise: price,
      compare_at_price_paise: compare,
      stock: Number(form.stock),
      category_id: form.category_id === '' ? null : Number(form.category_id),
      is_featured: form.is_featured,
    }
    if (editing) {
      payload.is_active = form.is_active
    } else if (form.image.trim()) {
      payload.image_urls = [form.image.trim()]
    }

    setSubmitting(true)
    try {
      await onSubmit(payload)
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="my-8 w-full max-w-xl rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="product-form-title" className="text-xl font-bold">
            {editing ? `Edit ${product.name}` : 'Add a product'}
          </h2>
          <button
            onClick={onClose}
            disabled={submitting}
            aria-label="Close"
            className="text-2xl leading-none text-slate-400 transition hover:text-white disabled:opacity-30"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <FormField
            label="Name"
            id="product-name"
            required
            maxLength={200}
            value={form.name}
            onChange={set('name')}
          />

          <div>
            <label htmlFor="product-category" className={labelClass}>
              Category
            </label>
            <select
              id="product-category"
              value={form.category_id}
              onChange={set('category_id')}
              className={fieldClass}
            >
              <option value="">No category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-5 sm:grid-cols-3">
            <FormField
              label="Price (₹)"
              id="product-price"
              inputMode="decimal"
              placeholder="499"
              required
              value={form.price}
              onChange={set('price')}
            />
            <FormField
              label="Old price (₹)"
              id="product-compare"
              inputMode="decimal"
              placeholder="optional"
              value={form.compare}
              onChange={set('compare')}
            />
            <FormField
              label="Stock"
              id="product-stock"
              inputMode="numeric"
              required
              value={form.stock}
              onChange={set('stock')}
            />
          </div>

          <div>
            <label htmlFor="product-description" className={labelClass}>
              Description
            </label>
            <textarea
              id="product-description"
              rows={4}
              value={form.description}
              onChange={set('description')}
              className={fieldClass}
            />
          </div>

          {!editing && (
            <div>
              <FormField
                label="Image path (optional)"
                id="product-image"
                placeholder="/images/products/my-product-1.webp"
                value={form.image}
                onChange={set('image')}
              />
              <p className="mt-2 text-xs text-slate-500">
                The file goes in frontend/public/images/products. Leave this empty
                to add images later. A placeholder shows until the file exists.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-6 text-sm text-slate-300">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_featured}
                onChange={toggle('is_featured')}
                className="h-4 w-4 accent-indigo-500"
              />
              Featured product
            </label>
            {editing && (
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={toggle('is_active')}
                  className="h-4 w-4 accent-indigo-500"
                />
                On sale (visible to customers)
              </label>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-full border border-white/10 px-6 py-3 text-sm font-semibold transition hover:bg-white/5 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-full bg-indigo-500 px-6 py-3 text-sm font-semibold transition hover:bg-indigo-400 disabled:opacity-60"
            >
              {submitting ? 'Saving...' : editing ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}