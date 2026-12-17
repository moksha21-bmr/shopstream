import { Link } from 'react-router-dom'
import { useCart } from '../hooks/useCart'

export default function Header() {
  const { count } = useCart()

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="text-2xl font-bold tracking-tight">
          ShopStream
        </Link>
        <nav className="flex items-center gap-8 text-sm text-slate-300">
          <Link to="/" className="transition hover:text-white">
            Shop
          </Link>
          <Link
            to="/cart"
            aria-label={`Cart, ${count} items`}
            className="relative transition hover:text-white"
          >
            Cart
            {count > 0 && (
              <span className="absolute -right-5 -top-3 flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1 text-xs font-semibold text-white">
                {count}
              </span>
            )}
          </Link>
        </nav>
      </div>
    </header>
  )
}