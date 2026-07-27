import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from './types'

// Browser client — uses the anon (publishable) key only. RLS policies (see
// supabase/migrations/) are what actually enforce access control, same
// principle as the Firebase security-rules approach this replaced. There is
// no service-role client anywhere in cloud/ — the one place that needed
// elevated privilege (drone registration) runs as a Supabase Edge Function
// instead, where the platform injects the service-role key automatically;
// it never needs to exist in cloud/'s own env vars at all.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Same reasoning as the old lib/firebase/client.ts: this module is imported
// by every route (transitively via <Providers>), including build-time
// prerendered ones — createClient() itself doesn't throw on empty strings
// (unlike Firebase's getAuth/getFirestore), so no defensive guard is
// needed here; auth/db calls simply fail at request time if unconfigured,
// which only ever happens in the browser after real env vars are supplied.
export const supabase: SupabaseClient<Database> = createClient(
  supabaseUrl ?? '',
  supabaseAnonKey ?? '',
)
