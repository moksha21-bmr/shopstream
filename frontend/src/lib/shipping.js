// These must match FREE_SHIPPING_OVER_PAISE and SHIPPING_FEE_PAISE in
// backend/app/routers/orders.py. The server's numbers are the real ones.
export const FREE_SHIPPING_OVER_PAISE = 99900
export const SHIPPING_FEE_PAISE = 4900

export function shippingFor(subtotalPaise) {
  return subtotalPaise >= FREE_SHIPPING_OVER_PAISE ? 0 : SHIPPING_FEE_PAISE
}