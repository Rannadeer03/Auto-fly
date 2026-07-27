import { supabase } from '@/lib/supabase/client'

export async function createFarm(
  orgId: string,
  input: { name: string; location: { lat: number; lng: number } | null },
): Promise<string> {
  const { data, error } = await supabase
    .from('farms')
    .insert({
      organization_id: orgId,
      name: input.name,
      location_lat: input.location?.lat ?? null,
      location_lng: input.location?.lng ?? null,
    })
    .select()
    .single()
  if (error || !data) throw error ?? new Error('Could not create farm')
  return data.id
}
