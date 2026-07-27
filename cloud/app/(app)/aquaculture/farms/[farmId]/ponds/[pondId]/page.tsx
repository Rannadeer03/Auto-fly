'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Badge, Button, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { MapCanvas, BoundaryLayer, m2ToHectares, type LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import type { PondRow } from '@/lib/aquaculture/schema'

export default function PondDetailPage() {
  const { farmId, pondId } = useParams<{ farmId: string; pondId: string }>()
  const { activeOrgId } = useOrg()
  const router = useRouter()
  const [pond, setPond] = React.useState<PondRow | null>(null)

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase.from('ponds').select('*').eq('id', pondId).maybeSingle()
      setPond(data)
    }
    void load()

    const channel = supabase
      .channel(`pond-${pondId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ponds', filter: `id=eq.${pondId}` }, () =>
        void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, pondId])

  async function onDelete() {
    if (!activeOrgId) return
    const { error } = await supabase.from('ponds').delete().eq('id', pondId)
    if (error) {
      toast.error('Could not delete pond — admin role required')
      return
    }
    toast.success('Pond deleted')
    router.push(`/aquaculture/farms/${farmId}`)
  }

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>
  if (!pond) return <p className="text-text-secondary">Loading…</p>

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href={`/aquaculture/farms/${farmId}`}
            className="text-xs text-text-tertiary hover:text-text-secondary"
          >
            ← Fish farm
          </Link>
          <h1 className="text-2xl font-semibold text-accent-500">
            Pond {pond.number} — {pond.name}
          </h1>
        </div>
        <Button variant="danger" onClick={onDelete}>
          Delete pond
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="h-[420px] overflow-hidden">
          <MapCanvas>
            <BoundaryLayer polygon={pond.polygon as unknown as LngLat[]} />
          </MapCanvas>
        </Panel>

        <Panel>
          <PanelHeader>
            <PanelTitle>Details</PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="info">{pond.fish_species || 'No species set'}</Badge>
              <Badge variant="neutral">{m2ToHectares(pond.area_m2).toFixed(2)} ha</Badge>
              <Badge variant="success">{pond.fish_count} fish</Badge>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-text-tertiary">Stocking date</dt>
              <dd>{pond.stocking_date ?? '—'}</dd>
              <dt className="text-text-tertiary">Average depth</dt>
              <dd>{pond.avg_depth_m} m</dd>
              <dt className="text-text-tertiary">Feed type</dt>
              <dd>{pond.feed_type || '—'}</dd>
              <dt className="text-text-tertiary">Feed rate</dt>
              <dd>{pond.feed_rate_kg_per_day} kg/day</dd>
              <dt className="text-text-tertiary">Feed schedule</dt>
              <dd>{pond.feed_schedule.length ? pond.feed_schedule.join(', ') : '—'}</dd>
              <dt className="text-text-tertiary">Max flight height</dt>
              <dd>{pond.max_flight_height_m} m</dd>
              <dt className="text-text-tertiary">Max feed capacity</dt>
              <dd>{pond.max_feed_capacity_kg} kg</dd>
              <dt className="text-text-tertiary">Expected feed qty</dt>
              <dd>{pond.expected_feed_quantity_kg} kg</dd>
            </dl>
          </PanelBody>
        </Panel>
      </div>
    </div>
  )
}
