import type { LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'

export interface NewPondInput {
  name: string
  number: number
  polygon: LngLat[]
  areaM2: number
  avgDepthM: number
  fishSpecies: string
  stockingDate: string | null
  fishCount: number
  feedType: string
  feedRateKgPerDay: number
  feedSchedule: string[]
  maxFlightHeightM: number
  maxFeedCapacityKg: number
  expectedFeedQuantityKg: number
}

export async function createPond(fishFarmId: string, input: NewPondInput): Promise<string> {
  const { data, error } = await supabase
    .from('ponds')
    .insert({
      fish_farm_id: fishFarmId,
      name: input.name,
      number: input.number,
      polygon: input.polygon,
      area_m2: input.areaM2,
      avg_depth_m: input.avgDepthM,
      fish_species: input.fishSpecies,
      stocking_date: input.stockingDate,
      fish_count: input.fishCount,
      feed_type: input.feedType,
      feed_rate_kg_per_day: input.feedRateKgPerDay,
      feed_schedule: input.feedSchedule,
      max_flight_height_m: input.maxFlightHeightM,
      max_feed_capacity_kg: input.maxFeedCapacityKg,
      expected_feed_quantity_kg: input.expectedFeedQuantityKg,
    })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Could not create pond')
  return data.id
}
