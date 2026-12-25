import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function RequireAdmin({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return null
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  if (user.role !== 'admin') {
    return (
      <main className="mx-auto max-w-7xl px-6 py-32 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-rose-300">
          Error 403
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight">No access</h1>
        <p className="mt-3 text-slate-400">
          This area is only for store administrators.
        </p>
        <Link
          to="/"
          className="mt-8 inline-block rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400"
        >
          Back to the shop
        </Link>
      </main>
    )
  }
  return children
}