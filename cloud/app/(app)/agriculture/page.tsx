'use client'

import * as React from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import { createFarm } from '@/lib/agriculture/farms'
import type { FarmRow } from '@/lib/agriculture/schema'

export default function AgricultureDashboardPage() {
  const { activeOrgId } = useOrg()
  const [farms, setFarms] = React.useState<FarmRow[]>([])
  const [name, setName] = React.useState('')
  const [creating, setCreating] = React.useState(false)

  React.useEffect(() => {
    if (!activeOrgId) {
      setFarms([])
      return
    }
    const orgId = activeOrgId

    async function load() {
      const { data } = await supabase
        .from('farms')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
      setFarms(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`farms-${orgId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'farms', filter: `organization_id=eq.${orgId}` },
        () => void load(),
      )
      .subscribe()

    return () => void supabase.removeChannel(channel)
  }, [activeOrgId])

  async function onCreate(event: React.FormEvent) {
    event.preventDefault()
    if (!activeOrgId || !name.trim()) return
    setCreating(true)
    try {
      await createFarm(activeOrgId, { name: name.trim(), location: null })
      setName('')
      toast.success('Farm created')
    } catch {
      toast.error('Could not create farm')
    } finally {
      setCreating(false)
    }
  }

  if (!activeOrgId) {
    return <p className="text-text-secondary">Select an organization first.</p>
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-accent-500">Agriculture</h1>
        <p className="text-text-secondary">Farms and fields for this organization.</p>
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle>Farms ({farms.length})</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {farms.length === 0 && (
            <p className="text-sm text-text-secondary">No farms yet — create one below.</p>
          )}
          {farms.map((farm) => (
            <Link
              key={farm.id}
              href={`/agriculture/farms/${farm.id}`}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2 hover:bg-surface-3"
            >
              <span className="text-sm">{farm.name}</span>
              <span className="text-xs text-text-tertiary">
                {farm.location_lat !== null && farm.location_lng !== null
                  ? `${farm.location_lat.toFixed(4)}, ${farm.location_lng.toFixed(4)}`
                  : 'No location set'}
              </span>
            </Link>
          ))}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Create farm</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={onCreate} className="flex gap-2">
            <Input placeholder="Farm name" value={name} onChange={(event) => setName(event.target.value)} />
            <Button type="submit" variant="accent" disabled={creating || !name.trim()}>
              {creating ? 'Creating…' : 'Create'}
            </Button>
          </form>
        </PanelBody>
      </Panel>
    </div>
  )
}
