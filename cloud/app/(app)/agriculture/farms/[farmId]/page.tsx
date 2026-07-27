'use client'

import * as React from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Badge, Button, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { m2ToHectares } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useOrg } from '@/lib/org/org-provider'
import { exportToCsv } from '@/lib/export-csv'
import { GROWTH_STAGE_LABELS, type FarmRow, type FieldRow } from '@/lib/agriculture/schema'

export default function FarmDetailPage() {
  const { farmId } = useParams<{ farmId: string }>()
  const { activeOrgId } = useOrg()
  const [farm, setFarm] = React.useState<FarmRow | null>(null)
  const [fields, setFields] = React.useState<FieldRow[]>([])

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase.from('farms').select('*').eq('id', farmId).maybeSingle()
      setFarm(data)
    }
    void load()

    const channel = supabase
      .channel(`farm-${farmId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'farms', filter: `id=eq.${farmId}` }, () =>
        void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, farmId])

  React.useEffect(() => {
    if (!activeOrgId) return

    async function load() {
      const { data } = await supabase
        .from('fields')
        .select('*')
        .eq('farm_id', farmId)
        .order('created_at', { ascending: false })
      setFields(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`fields-${farmId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fields', filter: `farm_id=eq.${farmId}` }, () =>
        void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId, farmId])

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/agriculture" className="text-xs text-text-tertiary hover:text-text-secondary">
            ← Agriculture
          </Link>
          <h1 className="text-2xl font-semibold text-accent-500">{farm?.name ?? 'Farm'}</h1>
        </div>
        <Link href={`/agriculture/farms/${farmId}/fields/new`}>
          <Button variant="accent">Add field</Button>
        </Link>
      </div>

      <Panel>
        <PanelHeader>
          <PanelTitle>Fields ({fields.length})</PanelTitle>
          {fields.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportToCsv(
                  `${farm?.name ?? 'farm'}-fields`,
                  fields.map(({ id, polygon, ...rest }) => ({
                    fieldId: id,
                    areaHectares: (rest.area_m2 / 10_000).toFixed(2),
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
          {fields.length === 0 && (
            <p className="text-sm text-text-secondary">No fields yet — add one to get started.</p>
          )}
          {fields.map((field) => (
            <Link
              key={field.id}
              href={`/agriculture/farms/${farmId}/fields/${field.id}`}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2 hover:bg-surface-3"
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">{field.name}</span>
                <Badge variant="success">{field.crop_type || 'No crop set'}</Badge>
                <Badge variant="neutral">{GROWTH_STAGE_LABELS[field.growth_stage]}</Badge>
              </div>
              <span className="text-xs text-text-tertiary">{m2ToHectares(field.area_m2).toFixed(2)} ha</span>
            </Link>
          ))}
        </PanelBody>
      </Panel>
    </div>
  )
}
