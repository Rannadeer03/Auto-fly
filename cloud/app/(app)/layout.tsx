'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, Building2, CreditCard, LayoutGrid, LifeBuoy, LogOut, Settings, Radio } from 'lucide-react'
import { Button } from '@dronai/ui-kit'
import { useAuth } from '@/lib/auth/auth-provider'
import { useOrg } from '@/lib/org/org-provider'
import { signOutUser } from '@/lib/auth/actions'

const NAV_ITEMS = [
  { href: '/choose-product', label: 'Switch product', icon: LayoutGrid },
  { href: '/organizations', label: 'Organizations', icon: Building2 },
  { href: '/drones', label: 'Drones', icon: Radio },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/billing', label: 'Billing', icon: CreditCard },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/support', label: 'Support', icon: LifeBuoy },
]

export default function AppShellLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const { memberships, activeOrgId, setActiveOrgId } = useOrg()
  const router = useRouter()
  const pathname = usePathname()

  React.useEffect(() => {
    if (!loading && !user) router.replace('/login')
  }, [loading, user, router])

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-text-secondary">
        Loading…
      </div>
    )
  }

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-4">
        <div className="mb-6 px-2 text-lg font-semibold tracking-tight">DronAI</div>

        {memberships.length > 0 && (
          <select
            className="mb-4 h-9 rounded-[var(--radius-control)] border border-border bg-surface-2 px-2 text-sm text-text-primary"
            value={activeOrgId ?? ''}
            onChange={(event) => setActiveOrgId(event.target.value)}
          >
            {memberships.map((m) => (
              <option key={m.orgId} value={m.orgId}>
                {m.org.name}
              </option>
            ))}
          </select>
        )}

        <nav className="flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-2 rounded-[var(--radius-control)] px-2 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-surface-3 text-text-primary'
                    : 'text-text-secondary hover:bg-surface-2 hover:text-text-primary'
                }`}
              >
                <Icon size={16} />
                {label}
              </Link>
            )
          })}
        </nav>

        <Button variant="ghost" size="sm" className="justify-start gap-2" onClick={signOutUser}>
          <LogOut size={16} />
          Sign out
        </Button>
      </aside>

      <main className="flex-1 overflow-y-auto p-6">{children}</main>
    </div>
  )
}
