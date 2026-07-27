'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { MapCanvas, PolygonDrawTool, polygonAreaM2, m2ToHectares, type LngLat } from '@dronai/map-kit'
import { useOrg } from '@/lib/org/org-provider'
import { createPond } from '@/lib/aquaculture/ponds'

const pondSchema = z.object({
  name: z.string().min(1, 'Required'),
  number: z.coerce.number().int().min(1),
  avgDepthM: z.coerce.number().min(0),
  fishSpecies: z.string().min(1, 'Required'),
  stockingDate: z.string().optional(),
  fishCount: z.coerce.number().int().min(0),
  feedType: z.string().min(1, 'Required'),
  feedRateKgPerDay: z.coerce.number().min(0),
  feedSchedule: z.string().optional(), // comma-separated times, e.g. "08:00, 17:00"
  maxFlightHeightM: z.coerce.number().min(1).max(120),
  maxFeedCapacityKg: z.coerce.number().min(0),
  expectedFeedQuantityKg: z.coerce.number().min(0),
})
type PondFormInput = z.input<typeof pondSchema>
type PondFormOutput = z.output<typeof pondSchema>

export default function NewPondPage() {
  const { farmId } = useParams<{ farmId: string }>()
  const { activeOrgId } = useOrg()
  const router = useRouter()
  const [polygon, setPolygon] = React.useState<LngLat[] | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PondFormInput, unknown, PondFormOutput>({
    resolver: zodResolver(pondSchema),
    defaultValues: {
      number: 1,
      avgDepthM: 1.5,
      fishCount: 0,
      feedRateKgPerDay: 0,
      maxFlightHeightM: 15,
      maxFeedCapacityKg: 0,
      expectedFeedQuantityKg: 0,
    },
  })

  async function onSubmit(values: PondFormOutput) {
    if (!activeOrgId) return
    if (!polygon || polygon.length < 3) {
      toast.error('Draw the pond boundary on the map first')
      return
    }
    try {
      const pondId = await createPond(farmId, {
        name: values.name,
        number: values.number,
        polygon,
        areaM2: polygonAreaM2(polygon),
        avgDepthM: values.avgDepthM,
        fishSpecies: values.fishSpecies,
        stockingDate: values.stockingDate || null,
        fishCount: values.fishCount,
        feedType: values.feedType,
        feedRateKgPerDay: values.feedRateKgPerDay,
        feedSchedule: (values.feedSchedule ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        maxFlightHeightM: values.maxFlightHeightM,
        maxFeedCapacityKg: values.maxFeedCapacityKg,
        expectedFeedQuantityKg: values.expectedFeedQuantityKg,
      })
      toast.success('Pond created')
      router.push(`/aquaculture/farms/${farmId}/ponds/${pondId}`)
    } catch {
      toast.error('Could not create pond')
    }
  }

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-semibold text-accent-500">Add pond</h1>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="h-[420px] overflow-hidden">
          <MapCanvas>
            <div className="pointer-events-auto absolute left-3 top-3">
              <PolygonDrawTool value={polygon} onChange={setPolygon} />
            </div>
          </MapCanvas>
        </Panel>

        <Panel>
          <PanelHeader>
            <PanelTitle>Pond details</PanelTitle>
          </PanelHeader>
          <PanelBody>
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
              <p className="text-xs text-text-secondary">
                Area: {polygon ? `${m2ToHectares(polygonAreaM2(polygon)).toFixed(2)} ha` : 'draw a boundary'}
              </p>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Pond number" error={errors.number?.message}>
                  <Input type="number" {...register('number')} />
                </Field>
                <Field label="Name" error={errors.name?.message}>
                  <Input {...register('name')} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Fish species" error={errors.fishSpecies?.message}>
                  <Input placeholder="e.g. Tilapia" {...register('fishSpecies')} />
                </Field>
                <Field label="Fish count" error={errors.fishCount?.message}>
                  <Input type="number" {...register('fishCount')} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Stocking date">
                  <Input type="date" {...register('stockingDate')} />
                </Field>
                <Field label="Average depth (m)" error={errors.avgDepthM?.message}>
                  <Input type="number" step="0.1" {...register('avgDepthM')} />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Feed type" error={errors.feedType?.message}>
                  <Input placeholder="e.g. Floating pellets" {...register('feedType')} />
                </Field>
                <Field label="Feed rate (kg/day)" error={errors.feedRateKgPerDay?.message}>
                  <Input type="number" step="0.1" {...register('feedRateKgPerDay')} />
                </Field>
              </div>

              <Field label="Feed schedule (comma-separated times)">
                <Input placeholder="08:00, 17:00" {...register('feedSchedule')} />
              </Field>

              <div className="grid grid-cols-3 gap-2">
                <Field label="Max flight height (m)" error={errors.maxFlightHeightM?.message}>
                  <Input type="number" {...register('maxFlightHeightM')} />
                </Field>
                <Field label="Max feed capacity (kg)" error={errors.maxFeedCapacityKg?.message}>
                  <Input type="number" step="0.1" {...register('maxFeedCapacityKg')} />
                </Field>
                <Field label="Expected feed qty (kg)" error={errors.expectedFeedQuantityKg?.message}>
                  <Input type="number" step="0.1" {...register('expectedFeedQuantityKg')} />
                </Field>
              </div>

              <Button type="submit" variant="accent" disabled={isSubmitting} className="self-start">
                {isSubmitting ? 'Saving…' : 'Save pond'}
              </Button>
            </form>
          </PanelBody>
        </Panel>
      </div>
    </div>
  )
}

function Field({
  label,
  error,
  children,
}: {
  label: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs text-text-secondary">{label}</label>
      {children}
      {error && <span className="text-xs text-danger-500">{error}</span>}
    </div>
  )
}
