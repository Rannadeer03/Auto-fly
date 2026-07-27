import Link from 'next/link'
import { Button } from '@dronai/ui-kit'

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <span className="text-lg font-semibold tracking-tight">DronAI</span>
        <nav className="flex items-center gap-3">
          <Link href="/login" className="text-sm text-text-secondary hover:text-text-primary">
            Log in
          </Link>
          <Link href="/signup">
            <Button variant="accent" size="sm">
              Get started
            </Button>
          </Link>
        </nav>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
          Autonomous drones for agriculture and aquaculture.
        </h1>
        <p className="max-w-xl text-lg text-text-secondary">
          One platform, two independent operations centers. Fly surveys, spray fields, or feed
          fish ponds — from a single fleet of registered drones.
        </p>
        <div className="flex gap-3">
          <Link href="/signup">
            <Button variant="accent" size="lg">
              Create an account
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="lg">
              Log in
            </Button>
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 px-6 pb-16 sm:grid-cols-2 sm:px-10">
        <div className="theme-agriculture rounded-[var(--radius-panel)] border border-border bg-surface-2 p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-500">
            Agriculture
          </h2>
          <p className="mt-2 text-text-secondary">
            Field mapping, survey &amp; spraying missions, NDVI/NDRE/VARI crop analysis, flight
            reports.
          </p>
        </div>
        <div className="theme-aquaculture rounded-[var(--radius-panel)] border border-border bg-surface-2 p-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-accent-500">
            Aquaculture
          </h2>
          <p className="mt-2 text-text-secondary">
            Pond mapping, autonomous feed missions, feed-dispenser telemetry, fish health
            tracking.
          </p>
        </div>
      </div>
    </main>
  )
}
