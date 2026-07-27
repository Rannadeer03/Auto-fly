'use client'

import * as React from 'react'
import { Badge, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { useOrg } from '@/lib/org/org-provider'
import { supabase } from '@/lib/supabase/client'

const PLAN_LABELS: Record<string, string> = {
  trial: 'Trial',
  starter: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
}

// Mirrors supabase/functions/register-drone/index.ts's PLAN_DRONE_LIMITS —
// kept in sync manually since one is Deno/TS, one is this app's TS; the
// edge function's copy is the actual enforcement, this is just the display.
const PLAN_DRONE_LIMITS: Record<string, number> = {
  trial: 1,
  starter: 5,
  pro: 25,
  enterprise: Infinity,
}

/**
 * Billing stub — no payment provider is wired up (that needs a real Stripe/
 * similar account, which can't be created on the user's behalf). This shows
 * the organization's actual plan field and a real contact path rather than
 * a fake checkout flow, per the product brief's "Subscription (future)".
 * The drone limit itself is real enforcement (see register-drone Edge
 * Function) — not just decorative copy.
 */
export default function BillingPage() {
  const { memberships, activeOrgId } = useOrg()
  const active = memberships.find((m) => m.orgId === activeOrgId)
  const [droneCount, setDroneCount] = React.useState<number | null>(null)

  React.useEffect(() => {
    if (!activeOrgId) return
    supabase
      .from('drones')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', activeOrgId)
      .then(({ count }) => setDroneCount(count ?? 0))
  }, [activeOrgId])

  if (!active) return <p className="text-text-secondary">Select an organization first.</p>

  const limit = PLAN_DRONE_LIMITS[active.org.plan] ?? PLAN_DRONE_LIMITS.trial

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Billing</h1>

      <Panel>
        <PanelHeader>
          <PanelTitle>Current plan</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <Badge variant="accent">{PLAN_LABELS[active.org.plan] ?? active.org.plan}</Badge>
            <span className="text-sm text-text-secondary">{active.org.name}</span>
          </div>
          <p className="text-sm text-text-secondary">
            Drones: {droneCount ?? '…'} / {limit === Infinity ? 'unlimited' : limit}
          </p>
          <p className="text-sm text-text-secondary">
            Subscription management isn&apos;t live yet. Email{' '}
            <a href="mailto:billing@dronai.example" className="text-accent-500 hover:underline">
              billing@dronai.example
            </a>{' '}
            to change your plan or add drones beyond your current limit.
          </p>
        </PanelBody>
      </Panel>
    </div>
  )
}
