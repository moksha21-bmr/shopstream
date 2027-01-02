import { lazy, Suspense, useState } from 'react'

const Hero3D = lazy(() => import('./Hero3D'))

function canShow3D() {
  const reducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  return !reducedMotion && window.innerWidth >= 768
}

function Glow() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-56 w-56 animate-pulse rounded-full bg-linear-to-br from-indigo-500 to-fuchsia-500 blur-2xl" />
    </div>
  )
}

export default function Hero() {
  const [show3D] = useState(canShow3D)

  return (
    <section className="relative overflow-hidden border-b border-white/10">
      <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-fuchsia-600/20 blur-3xl" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:py-24">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-300">
            New season collection
          </p>
          <h2 className="mt-4 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            Shop smarter with{' '}
            <span className="bg-linear-to-r from-indigo-400 to-fuchsia-400 bg-clip-text text-transparent">
              ShopStream
            </span>
          </h2>
          <p className="mt-6 max-w-lg text-base text-slate-400 sm:text-lg">
            Discover electronics, fashion, home and accessories, all in one
            place.
          </p>
          <div className="mt-8 flex gap-4">
            <a
              href="#shop"
              className="rounded-full bg-indigo-500 px-8 py-3 font-semibold transition hover:bg-indigo-400 hover:shadow-lg hover:shadow-indigo-500/30"
            >
              Shop now
            </a>
          </div>
        </div>

        <div className="h-48 md:h-80 lg:h-[26rem]">
          {show3D ? (
            <Suspense fallback={<Glow />}>
              <Hero3D />
            </Suspense>
          ) : (
            <Glow />
          )}
        </div>
      </div>
    </section>
  )
}