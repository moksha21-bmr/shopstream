import { Link } from 'react-router-dom'

export default function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-slate-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <Link to="/" className="text-2xl font-bold tracking-tight">
          ShopStream
        </Link>
        <nav className="flex items-center gap-6 text-sm text-slate-300">
          <Link to="/" className="transition hover:text-white">
            Shop
          </Link>
        </nav>
      </div>
    </header>
  )
}