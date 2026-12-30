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

// ---- Login helpers ----

const TOKEN_KEY = 'shopstream-token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function storeToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // Storage can be unavailable (for example in private mode)
  }
}

function formatDetail(detail) {
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0]
    const field = first.loc?.[first.loc.length - 1]
    return field ? `${field}: ${first.msg}` : first.msg
  }
  return 'Something went wrong'
}

async function request(path, { method = 'GET', body, auth = false } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getStoredToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    let message = 'Something went wrong'
    try {
      const data = await res.json()
      message = formatDetail(data.detail)
    } catch {
      // The response had no readable body
    }
    const error = new Error(message)
    error.status = res.status
    throw error
  }
  if (res.status === 204) return null
  return res.json()
}

export const registerUser = (data) =>
  request('/auth/register', { method: 'POST', body: data })

export const loginUser = (data) =>
  request('/auth/login', { method: 'POST', body: data })

export const getMe = () => request('/auth/me', { auth: true })


export const createOrder = (data) =>
  request('/orders', { method: 'POST', body: data, auth: true })

export const getOrder = (id) => request(`/orders/${id}`, { auth: true })

export const getMyOrders = () => request('/orders', { auth: true })


export const createPayment = (orderId) =>
  request('/payments', {
    method: 'POST',
    body: { order_id: orderId },
    auth: true,
  })

export const gatewayPay = (data) =>
  request('/sim-gateway/pay', { method: 'POST', body: data })

export const verifyPayment = (data) =>
  request('/payments/verify', { method: 'POST', body: data, auth: true })

  
export const getAdminStats = () => request('/admin/stats', { auth: true })


export const getAdminProducts = () =>
  request('/admin/products?limit=200', { auth: true })

export const updateProduct = (id, data) =>
  request(`/admin/products/${id}`, { method: 'PATCH', body: data, auth: true })


export const createProduct = (data) =>
  request('/admin/products', { method: 'POST', body: data, auth: true })


export const getAdminOrders = (status) =>
  request(`/admin/orders?limit=200${status ? `&status=${status}` : ''}`, {
    auth: true,
  })

export const updateOrderStatus = (id, status) =>
  request(`/admin/orders/${id}/status`, {
    method: 'PATCH',
    body: { status },
    auth: true,
  })


export const getAnalytics = (days) =>
  request(`/admin/analytics?days=${days}`, { auth: true })

export const refreshAnalytics = () =>
  request('/admin/analytics/refresh', { method: 'POST', auth: true })