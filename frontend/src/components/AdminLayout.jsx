import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/products', label: 'Products' },
    { to: '/admin/orders', label: 'Orders' },
      { to: '/admin/analytics', label: 'Analytics' },
]

export default function AdminLayout() {
  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:grid-cols-[14rem_1fr]">
      <aside>
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
          Admin
        </p>
        <nav className="mt-4 flex flex-wrap gap-2 lg:flex-col">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-xl px-4 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-500 text-white'
                    : 'text-slate-300 hover:bg-white/5'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0">
        <Outlet />
      </main>
    </div>
  )
}