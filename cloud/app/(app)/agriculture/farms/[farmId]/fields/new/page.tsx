'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  Button,
  Input,
  Panel,
  PanelBody,
  PanelHeader,
  PanelTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dronai/ui-kit'
import { MapCanvas, PolygonDrawTool, polygonAreaM2, m2ToHectares, type LngLat } from '@dronai/map-kit'
import { useOrg } from '@/lib/org/org-provider'
import { createField } from '@/lib/agriculture/fields'
import { GROWTH_STAGE_LABELS, type GrowthStage } from '@/lib/agriculture/schema'

const fieldSchema = z.object({
  name: z.string().min(1, 'Required'),
  cropType: z.string().min(1, 'Required'),
  growthStage: z.enum([
    'not_planted',
    'germination',
    'vegetative',
    'flowering',
    'fruiting',
    'mature',
    'harvested',
  ]),
  plantingDate: z.string().optional(),
  harvestDate: z.string().optional(),
  altitudeM: z.coerce.number().min(0),
  preferredFlightHeightM: z.coerce.number().min(1).max(120),
  preferredSpeedMs: z.coerce.number().min(0.5).max(25),
})
// z.coerce.number() makes the *input* type (before parsing) unknown and the
// *output* type (after parsing) number — react-hook-form's resolver needs
// both: form state/defaultValues use the input shape, onSubmit receives the
// coerced output shape (RHF's third generic, supported since ~7.43).
type FieldFormInput = z.input<typeof fieldSchema>
type FieldFormOutput = z.output<typeof fieldSchema>

export default function NewFieldPage() {
  const { farmId } = useParams<{ farmId: string }>()
  const { activeOrgId } = useOrg()
  const router = useRouter()
  const [polygon, setPolygon] = React.useState<LngLat[] | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<FieldFormInput, unknown, FieldFormOutput>({
    resolver: zodResolver(fieldSchema),
    defaultValues: {
      growthStage: 'not_planted',
      altitudeM: 0,
      preferredFlightHeightM: 30,
      preferredSpeedMs: 5,
    },
  })

  async function onSubmit(values: FieldFormOutput) {
    if (!activeOrgId) return
    if (!polygon || polygon.length < 3) {
      toast.error('Draw the field boundary on the map first')
      return
    }
    try {
      const fieldId = await createField(farmId, {
        name: values.name,
        polygon,
        areaM2: polygonAreaM2(polygon),
        cropType: values.cropType,
        growthStage: values.growthStage as GrowthStage,
        plantingDate: values.plantingDate || null,
        harvestDate: values.harvestDate || null,
        altitudeM: values.altitudeM,
        preferredFlightHeightM: values.preferredFlightHeightM,
        preferredSpeedMs: values.preferredSpeedMs,
      })
      toast.success('Field created')
      router.push(`/agriculture/farms/${farmId}/fields/${fieldId}`)
    } catch {
      toast.error('Could not create field')
    }
  }

  if (!activeOrgId) return <p className="text-text-secondary">Select an organization first.</p>

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-4">
      <h1 className="text-2xl font-semibold text-accent-500">Add field</h1>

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
            <PanelTitle>Field details</PanelTitle>
          </PanelHeader>
          <PanelBody>
            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3">
              <p className="text-xs text-text-secondary">
                Area: {polygon ? `${m2ToHectares(polygonAreaM2(polygon)).toFixed(2)} ha` : 'draw a boundary'}
              </p>

              <Field label="Name" error={errors.name?.message}>
                <Input {...register('name')} />
              </Field>

              <Field label="Crop type" error={errors.cropType?.message}>
                <Input placeholder="e.g. Wheat" {...register('cropType')} />
              </Field>

              <Field label="Growth stage">
                <Controller
                  control={control}
                  name="growthStage"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(GROWTH_STAGE_LABELS).map(([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Planting date">
                  <Input type="date" {...register('plantingDate')} />
                </Field>
                <Field label="Harvest date">
                  <Input type="date" {...register('harvestDate')} />
                </Field>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <Field label="Altitude (m MSL)" error={errors.altitudeM?.message}>
                  <Input type="number" step="0.1" {...register('altitudeM')} />
                </Field>
                <Field label="Flight height (m AGL)" error={errors.preferredFlightHeightM?.message}>
                  <Input type="number" step="1" {...register('preferredFlightHeightM')} />
                </Field>
                <Field label="Speed (m/s)" error={errors.preferredSpeedMs?.message}>
                  <Input type="number" step="0.5" {...register('preferredSpeedMs')} />
                </Field>
              </div>

              <Button type="submit" variant="accent" disabled={isSubmitting} className="self-start">
                {isSubmitting ? 'Saving…' : 'Save field'}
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
