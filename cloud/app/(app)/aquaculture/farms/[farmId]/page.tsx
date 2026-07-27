'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Badge, Button, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { m2ToHectares } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import { exportToCsv } from '@/lib/export-csv'
import type { FishFarmRow, PondRow } from '@/lib/aquaculture/schema'
import { FeedPlannerPanel } from './feed-planner-panel'

export default function FishFarmDetailPage() {
  const { farmId } = useParams<{ farmId: string }>()
  const { activeOrgId } = useOrg()
  const [farm, setFarm] = React.useState<FishFarmRow | null>(null)
  const [ponds, setPonds] = React.useState<PondRow[]>([])

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase.from('fish_farms').select('*').eq('id', farmId).maybeSingle()
      setFarm(data)
    }
    void load()

    const channel = supabase
      .channel(`fish-farm-${farmId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'fish_farms', filter: `id=eq.${farmId}` },
        () => void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, farmId])

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase
        .from('ponds')
        .select('*')
        .eq('fish_farm_id', farmId)
        .order('number', { ascending: true })
      setPonds(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`ponds-${farmId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ponds', filter: `fish_farm_id=eq.${farmId}` },
        () => void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, farmId])

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/aquaculture" className="text-xs text-text-tertiary hover:text-text-secondary">
            ← Aquaculture
          </Link>
          <h1 className="text-2xl font-semibold text-accent-500">{farm?.name ?? 'Fish farm'}</h1>
        </div>
        <Link href={`/aquaculture/farms/${farmId}/ponds/new`}>
          <Button variant="accent">Add pond</Button>
        </Link>
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle>
            Ponds ({ponds.length}
            {farm ? ` / ${farm.planned_pond_count} planned` : ''})
          </PanelTitle>
          {ponds.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportToCsv(
                  `${farm?.name ?? 'farm'}-ponds`,
                  ponds.map(({ id, polygon, feed_schedule, ...rest }) => ({
                    pondId: id,
                    areaHectares: (rest.area_m2 / 10_000).toFixed(2),
                    feedSchedule: feed_schedule.join('; '),
                    ...rest,
                  })),
                )
              }
            >
              Export CSV
            </Button>
          )}
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {ponds.length === 0 && (
            <p className="text-sm text-text-secondary">No ponds yet — add one to get started.</p>
          )}
          {ponds.map((pond) => (
            <Link
              key={pond.id}
              href={`/aquaculture/farms/${farmId}/ponds/${pond.id}`}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2 hover:bg-surface-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">
                  Pond {pond.number} — {pond.name}
                </span>
                <Badge variant="info">{pond.fish_species || 'No species set'}</Badge>
              </div>
              <span className="text-xs text-text-tertiary">{m2ToHectares(pond.area_m2).toFixed(2)} ha</span>
            </Link>
          ))}
        </PanelBody>
      </Panel>

      {farm && <FeedPlannerPanel farm={farm} ponds={ponds} />}
    </div>
  )
}
