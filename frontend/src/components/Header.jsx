import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { useLiveConnected } from '../hooks/useLiveEvents'

export default function Header() {
  const { count } = useCart()
  const { user, loading, logout } = useAuth()
  const connected = useLiveConnected()

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="text-2xl font-bold tracking-tight">
          ShopStream
        </Link>
        <nav className="flex items-center gap-6 text-sm text-slate-300 sm:gap-8">
          <Link to="/" className="transition hover:text-white">
            Shop
          </Link>
                    {user?.role === 'admin' && (
            <Link to="/admin" className="transition hover:text-white">
              Admin
            </Link>
          )}
                    {user && (
            <Link to="/orders" className="transition hover:text-white">
              Orders
            </Link>
          )}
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

          {!loading &&
            (user ? (
              <div className="flex items-center gap-4">
                <span
                  title={connected ? 'Live updates on' : 'Connecting...'}
                  className={`h-2 w-2 rounded-full ${
                    connected ? 'bg-emerald-400' : 'bg-slate-600'
                  }`}
                />
                <span className="hidden text-white sm:inline">
                  Hi, {user.full_name.split(' ')[0]}
                </span>
                <button
                  onClick={logout}
                  className="transition hover:text-white"
                >
                  Log out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="rounded-full bg-indigo-500 px-4 py-2 font-medium text-white transition hover:bg-indigo-400"
              >
                Log in
              </Link>
            ))}
        </nav>
      </div>
    </header>
  )
}