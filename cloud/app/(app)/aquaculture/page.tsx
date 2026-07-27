'use client'

import * as React from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import { createFishFarm } from '@/lib/aquaculture/fish-farms'
import type { FishFarmRow } from '@/lib/aquaculture/schema'

export default function AquacultureDashboardPage() {
  const { activeOrgId } = useOrg()
  const [farms, setFarms] = React.useState<FishFarmRow[]>([])
  const [name, setName] = React.useState('')
  const [totalAreaM2, setTotalAreaM2] = React.useState('')
  const [plannedPondCount, setPlannedPondCount] = React.useState('')
  const [preferredFeed, setPreferredFeed] = React.useState('')
  const [creating, setCreating] = React.useState(false)

  React.useEffect(() => {
    if (!activeOrgId) {
      setFarms([])
      return
    }
    const orgId = activeOrgId

    async function load() {
      const { data } = await supabase
        .from('fish_farms')
        .select('*')
        .eq('organization_id', orgId)
        .order('created_at', { ascending: false })
      setFarms(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`fish-farms-${orgId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fish_farms', filter: `organization_id=eq.${orgId}` },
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
      await createFishFarm(activeOrgId, {
        name: name.trim(),
        location: null,
        totalAreaM2: Number(totalAreaM2) || 0,
        plannedPondCount: Number(plannedPondCount) || 0,
        preferredFeed: preferredFeed.trim(),
      })
      setName('')
      setTotalAreaM2('')
      setPlannedPondCount('')
      setPreferredFeed('')
      toast.success('Fish farm created')
    } catch {
      toast.error('Could not create fish farm')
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
        <h1 className="text-2xl font-semibold text-accent-500">Aquaculture</h1>
        <p className="text-text-secondary">Fish farms and ponds for this organization.</p>
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle>Fish farms ({farms.length})</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {farms.length === 0 && (
            <p className="text-sm text-text-secondary">No fish farms yet — create one below.</p>
          )}
          {farms.map((farm) => (
            <Link
              key={farm.id}
              href={`/aquaculture/farms/${farm.id}`}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2 hover:bg-surface-3"
            >
              <span className="text-sm">{farm.name}</span>
              <span className="text-xs text-text-tertiary">
                {farm.planned_pond_count} ponds planned · {farm.preferred_feed || 'no feed set'}
              </span>
            </Link>
          ))}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Create fish farm</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={onCreate} className="flex flex-col gap-3">
            <Input placeholder="Farm name" value={name} onChange={(event) => setName(event.target.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Total area (m²)"
                value={totalAreaM2}
                onChange={(event) => setTotalAreaM2(event.target.value)}
              />
              <Input
                type="number"
                placeholder="Number of ponds"
                value={plannedPondCount}
                onChange={(event) => setPlannedPondCount(event.target.value)}
              />
            </div>
            <Input
              placeholder="Preferred feed"
              value={preferredFeed}
              onChange={(event) => setPreferredFeed(event.target.value)}
            />
            <Button type="submit" variant="accent" disabled={creating || !name.trim()} className="self-start">
              {creating ? 'Creating…' : 'Create'}
            </Button>
          </form>
        </PanelBody>
      </Panel>
    </div>
  )
}
