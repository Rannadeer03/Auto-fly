import { supabase } from '@/lib/supabase/client'
import type { FeedRoutePlan } from './route-planner'

export interface NewFeedMissionInput {
  fishFarmId: string
  pondIds: string[]
  plan: FeedRoutePlan
  droneId: string | null
  createdBy: string
  status?: 'planned' | 'uploaded'
}

export async function createFeedMission(input: NewFeedMissionInput): Promise<string> {
  const { data, error } = await supabase
    .from('feed_missions')
    .insert({
      fish_farm_id: input.fishFarmId,
      pond_ids: input.pondIds,
      route_pond_ids: input.plan.orderedPondIds,
      total_feed_kg: input.plan.totalFeedKg,
      estimated_distance_m: input.plan.totalDistanceM,
      estimated_duration_s: input.plan.estimatedDurationS,
      estimated_battery_percent: input.plan.estimatedBatteryPercent,
      drone_id: input.droneId,
      created_by: input.createdBy,
      status: input.status ?? 'planned',
    })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Could not create feed mission')
  return data.id
}
