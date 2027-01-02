import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import { useLiveConnected } from '../hooks/useLiveEvents'

function CartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6.2" />
      <circle cx="9.5" cy="20" r="1.2" />
      <circle cx="17" cy="20" r="1.2" />
    </svg>
  )
}

function MenuIcon({ open }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-6 w-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={open ? 'M6 6l12 12M18 6L6 18' : 'M4 7h16M4 12h16M4 17h16'} />
    </svg>
  )
}

function CartLink({ count, onClick }) {
  return (
    <NavLink
      to="/cart"
      onClick={onClick}
      aria-label={`Cart, ${count} items`}
      className={({ isActive }) =>
        `relative flex items-center gap-2 p-2 transition hover:text-white md:p-0 ${
          isActive ? 'text-white' : 'text-slate-300'
        }`
      }
    >
      <CartIcon />
      <span className="hidden md:inline">Cart</span>
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-500 px-1 text-xs font-semibold text-white md:-right-3 md:-top-2">
          {count}
        </span>
      )}
    </NavLink>
  )
}

export default function Header() {
  const { count } = useCart()
  const { user, loading, logout } = useAuth()
  const connected = useLiveConnected()
  const [open, setOpen] = useState(false)

  const close = () => setOpen(false)
  const firstName = user?.full_name.split(' ')[0]

  const links = [{ to: '/', label: 'Shop', end: true }]
  if (user?.role === 'admin') links.push({ to: '/admin', label: 'Admin' })
  if (user) links.push({ to: '/orders', label: 'Orders' })

  const liveDot = (
    <span
      title={connected ? 'Live updates on' : 'Connecting...'}
      className={`h-2 w-2 rounded-full ${
        connected ? 'bg-emerald-400' : 'bg-slate-600'
      }`}
    />
  )

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
        <Link
          to="/"
          onClick={close}
          className="text-xl font-bold tracking-tight sm:text-2xl"
        >
          ShopStream
        </Link>

        <nav className="hidden items-center gap-8 text-sm md:flex" aria-label="Main">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `transition hover:text-white ${
                  isActive ? 'text-white' : 'text-slate-300'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
          <CartLink count={count} />
          {!loading &&
            (user ? (
              <div className="flex items-center gap-4">
                {liveDot}
                <span className="text-white">Hi, {firstName}</span>
                <button
                  onClick={logout}
                  className="text-slate-300 transition hover:text-white"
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

        <div className="flex items-center gap-1 md:hidden">
          <CartLink count={count} onClick={close} />
          <button
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="rounded-lg p-2 text-slate-200 transition hover:bg-white/5"
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-menu"
          aria-label="Mobile"
          className="border-t border-white/10 px-4 pb-4 md:hidden"
        >
          <ul className="space-y-1 pt-3 text-base">
            {links.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  end={link.end}
                  onClick={close}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-3 transition hover:bg-white/5 ${
                      isActive ? 'bg-white/5 text-white' : 'text-slate-300'
                    }`
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
          {!loading &&
            (user ? (
              <div className="mt-3 flex items-center justify-between border-t border-white/10 px-3 pt-4 text-sm">
                <span className="flex items-center gap-2 text-white">
                  {liveDot}
                  Hi, {firstName}
                </span>
                <button
                  onClick={() => {
                    close()
                    logout()
                  }}
                  className="text-slate-300 transition hover:text-white"
                >
                  Log out
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                onClick={close}
                className="mt-3 block rounded-full bg-indigo-500 py-3 text-center font-semibold text-white transition hover:bg-indigo-400"
              >
                Log in
              </Link>
            ))}
        </nav>
      )}
    </header>
  )
}