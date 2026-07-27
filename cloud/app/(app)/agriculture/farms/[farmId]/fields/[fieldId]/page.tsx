'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Badge, Button, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { MapCanvas, BoundaryLayer, m2ToHectares, type LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import { GROWTH_STAGE_LABELS, type FieldRow } from '@/lib/agriculture/schema'
import { MissionControlPanel } from './mission-control-panel'

export default function FieldDetailPage() {
  const { farmId, fieldId } = useParams<{ farmId: string; fieldId: string }>()
  const { activeOrgId } = useOrg()
  const router = useRouter()
  const [field, setField] = React.useState<FieldRow | null>(null)

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase.from('fields').select('*').eq('id', fieldId).maybeSingle()
      setField(data)
    }
    void load()

    const channel = supabase
      .channel(`field-${fieldId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fields', filter: `id=eq.${fieldId}` }, () =>
        void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, fieldId])

  async function onDelete() {
    if (!activeOrgId) return
    const { error } = await supabase.from('fields').delete().eq('id', fieldId)
    if (error) {
      toast.error('Could not delete field — admin role required')
      return
    }
    toast.success('Field deleted')
    router.push(`/agriculture/farms/${farmId}`)
  }

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>
  if (!field) return <p className="text-text-secondary">Loading…</p>

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href={`/agriculture/farms/${farmId}`}
            className="text-xs text-text-tertiary hover:text-text-secondary"
          >
            ← Farm
          </Link>
          <h1 className="text-2xl font-semibold text-accent-500">{field.name}</h1>
        </div>
        <Button variant="danger" onClick={onDelete}>
          Delete field
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="h-[420px] overflow-hidden">
          <MapCanvas>
            <BoundaryLayer polygon={field.polygon as unknown as LngLat[]} />
          </MapCanvas>
        </Panel>

        <Panel>
          <PanelHeader>
            <PanelTitle>Details</PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="success">{field.crop_type || 'No crop set'}</Badge>
              <Badge variant="neutral">{GROWTH_STAGE_LABELS[field.growth_stage]}</Badge>
              <Badge variant="info">{m2ToHectares(field.area_m2).toFixed(2)} ha</Badge>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-text-tertiary">Planting date</dt>
              <dd>{field.planting_date ?? '—'}</dd>
              <dt className="text-text-tertiary">Harvest date</dt>
              <dd>{field.harvest_date ?? '—'}</dd>
              <dt className="text-text-tertiary">Altitude (MSL)</dt>
              <dd>{field.altitude_m} m</dd>
              <dt className="text-text-tertiary">Flight height (AGL)</dt>
              <dd>{field.preferred_flight_height_m} m</dd>
              <dt className="text-text-tertiary">Preferred speed</dt>
              <dd>{field.preferred_speed_ms} m/s</dd>
            </dl>
          </PanelBody>
        </Panel>
      </div>

      <MissionControlPanel orgId={activeOrgId} field={field} />
    </div>
  )
}
