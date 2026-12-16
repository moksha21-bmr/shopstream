export async function getProducts(params = {}) {
  const query = new URLSearchParams(params).toString()
  const res = await fetch(`/api/products${query ? `?${query}` : ''}`)
  if (!res.ok) throw new Error('Could not load products')
  return res.json()
}

export async function getCategories() {
  const res = await fetch('/api/categories')
  if (!res.ok) throw new Error('Could not load categories')
  return res.json()
}

export async function getProduct(slug) {
  const res = await fetch(`/api/products/${encodeURIComponent(slug)}`)
  if (res.status === 404) throw new Error('not_found')
  if (!res.ok) throw new Error('Could not load product')
  return res.json()
}