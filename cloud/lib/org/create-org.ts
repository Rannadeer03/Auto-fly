import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase/client'

export async function createOrganization(user: User, name: string): Promise<string> {
  const { data: org, error: orgError } = await supabase
    .from('organizations')
    .insert({ name, owner_id: user.id })
    .select()
    .single()
  if (orgError || !org) throw orgError ?? new Error('Could not create organization')

  // Two sequential inserts, not a Firestore-style atomic batch — if the
  // second fails the org exists with no members (recoverable by retrying;
  // RLS's bootstrap policy on organization_members still lets the owner
  // self-assign afterwards). Acceptable for this flow's low stakes; a
  // Postgres function would make it atomic if this ever needs hardening.
  const { error: memberError } = await supabase
    .from('organization_members')
    .insert({ organization_id: org.id, user_id: user.id, role: 'owner' })
  if (memberError) throw memberError

  return org.id
}
