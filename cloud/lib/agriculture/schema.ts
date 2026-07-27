/**
 * Postgres row types for farms/fields (public.farms / public.fields — see
 * supabase/migrations/). cameraSettings/spraySettings stay loosely typed
 * (jsonb, optional) since they belong to the mission planner (a later Phase
 * 2 workstream), not populated with placeholder values until that exists.
 */
import type { Tables, Enums } from '@/lib/supabase/types'

export type FarmRow = Tables<'farms'>
export type FieldRow = Tables<'fields'>
export type GrowthStage = Enums<'growth_stage'>

export const GROWTH_STAGE_LABELS: Record<GrowthStage, string> = {
  not_planted: 'Not planted',
  germination: 'Germination',
  vegetative: 'Vegetative',
  flowering: 'Flowering',
  fruiting: 'Fruiting',
  mature: 'Mature',
  harvested: 'Harvested',
}
