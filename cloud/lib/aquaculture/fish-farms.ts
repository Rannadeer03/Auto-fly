import { supabase } from '@/lib/supabase/client'

export interface NewFishFarmInput {
  name: string
  location: { lat: number; lng: number } | null
  totalAreaM2: number
  plannedPondCount: number
  preferredFeed: string
}

export async function createFishFarm(orgId: string, input: NewFishFarmInput): Promise<string> {
  const { data, error } = await supabase
    .from('fish_farms')
    .insert({
      organization_id: orgId,
      name: input.name,
      location_lat: input.location?.lat ?? null,
      location_lng: input.location?.lng ?? null,
      total_area_m2: input.totalAreaM2,
      planned_pond_count: input.plannedPondCount,
      preferred_feed: input.preferredFeed,
    })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Could not create fish farm')
  return data.id
}
