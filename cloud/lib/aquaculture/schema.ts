/** Postgres row types for fish_farms/ponds — see supabase/migrations/. */
import type { Tables } from '@/lib/supabase/types'

export type FishFarmRow = Tables<'fish_farms'>
export type PondRow = Tables<'ponds'>
