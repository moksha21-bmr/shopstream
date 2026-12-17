import { useEffect, useMemo, useState } from 'react'
import { CartContext } from './cartContext'

const STORAGE_KEY = 'shopstream-cart'

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

export default function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart)

  // Save the cart whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Storage can be unavailable (for example in private mode).
      // The cart still works for this visit.
    }
  }, [items])

  const value = useMemo(() => {
    function addItem(product, quantity = 1) {
      if (product.stock < 1) return
      setItems((current) => {
        const existing = current.find((item) => item.id === product.id)
        if (existing) {
          return current.map((item) =>
            item.id === product.id
              ? {
                  ...item,
                  price_paise: product.price_paise,
                  stock: product.stock,
                  quantity: Math.min(item.quantity + quantity, product.stock),
                }
              : item,
          )
        }
        return [
          ...current,
          {
            id: product.id,
            slug: product.slug,
            name: product.name,
            price_paise: product.price_paise,
            image: product.images[0]?.url ?? null,
            stock: product.stock,
            quantity: Math.min(quantity, product.stock),
          },
        ]
      })
    }

    function setQuantity(id, quantity) {
      setItems((current) =>
        current.map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock)) }
            : item,
        ),
      )
    }

    function removeItem(id) {
      setItems((current) => current.filter((item) => item.id !== id))
    }

    function clearCart() {
      setItems([])
    }

    return {
      items,
      count: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotalPaise: items.reduce(
        (sum, item) => sum + item.price_paise * item.quantity,
        0,
      ),
      addItem,
      setQuantity,
      removeItem,
      clearCart,
    }
  }, [items])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}