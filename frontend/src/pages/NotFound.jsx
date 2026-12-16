import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-7xl px-6 py-32 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
        Error 404
      </p>
      <h2 className="mt-4 text-4xl font-bold tracking-tight">Page not found</h2>
      <p className="mt-3 text-slate-400">
        The page you are looking for does not exist.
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