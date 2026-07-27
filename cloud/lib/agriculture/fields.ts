import type { LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import type { GrowthStage } from './schema'

export interface NewFieldInput {
  name: string
  polygon: LngLat[]
  areaM2: number
  cropType: string
  growthStage: GrowthStage
  plantingDate: string | null
  harvestDate: string | null
  altitudeM: number
  preferredFlightHeightM: number
  preferredSpeedMs: number
}

export async function createField(farmId: string, input: NewFieldInput): Promise<string> {
  const { data, error } = await supabase
    .from('fields')
    .insert({
      farm_id: farmId,
      name: input.name,
      polygon: input.polygon,
      area_m2: input.areaM2,
      crop_type: input.cropType,
      growth_stage: input.growthStage,
      planting_date: input.plantingDate,
      harvest_date: input.harvestDate,
      altitude_m: input.altitudeM,
      preferred_flight_height_m: input.preferredFlightHeightM,
      preferred_speed_ms: input.preferredSpeedMs,
    })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Could not create field')
  return data.id
}
