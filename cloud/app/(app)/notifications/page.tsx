'use client'

import * as React from 'react'
import { Panel, PanelBody, PanelHeader, PanelTitle, Badge } from '@dronai/ui-kit'
import { useOrg } from '@/lib/org/org-provider'
import { supabase } from '@/lib/supabase/client'
import type { Tables, Enums } from '@/lib/supabase/types'

type NotificationRow = Tables<'notifications'>

const SEVERITY_BADGE: Record<Enums<'notification_severity'>, 'info' | 'warning' | 'danger'> = {
  info: 'info',
  warning: 'warning',
  critical: 'danger',
}

export default function NotificationsPage() {
  const { activeOrgId } = useOrg()
  const [items, setItems] = React.useState<NotificationRow[]>([])

  React.useEffect(() => {
    if (!activeOrgId) {
      setItems([])
      return
    }
    const orgId = activeOrgId

    async function load() {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
        .limit(50)
      setItems(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`notifications-${orgId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `organization_id=eq.${orgId}` },
        () => void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId])

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Notifications</h1>

      <Panel>
        <PanelHeader>
          <PanelTitle>Recent</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {!activeOrgId && (
            <p className="text-sm text-text-secondary">Select an organization first.</p>
          )}
          {activeOrgId && items.length === 0 && (
            <p className="text-sm text-text-secondary">No notifications yet.</p>
          )}
          {items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2"
            >
              <span className="text-sm">{item.message}</span>
              <Badge variant={SEVERITY_BADGE[item.severity]}>{item.severity}</Badge>
            </div>
          ))}
        </PanelBody>
      </Panel>
    </div>
  )
}
