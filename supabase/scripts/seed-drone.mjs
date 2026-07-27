#!/usr/bin/env node
/**
 * Manufacturing-time seed: writes one drone_registry row so it can later be
 * claimed via the register-drone Edge Function. Run once per physical
 * drone, at build/provisioning time, never from the cloud app.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/seed-drone.mjs DRN-00081 4XJP92 agriculture "DJI-style quadcopter v1"
 */
import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const [droneCode, verificationCode, product, model] = process.argv.slice(2)

if (!droneCode || !verificationCode || !product || !model) {
  console.error(
    'Usage: node scripts/seed-drone.mjs <DRN-00081> <verificationCode> <agriculture|aquaculture> <model>',
  )
  process.exit(1)
}
if (!/^DRN-\d{5}$/.test(droneCode)) {
  console.error(`Invalid drone code "${droneCode}" — expected format DRN-00081`)
  process.exit(1)
}
if (product !== 'agriculture' && product !== 'aquaculture') {
  console.error(`Invalid product "${product}" — expected "agriculture" or "aquaculture"`)
  process.exit(1)
}

const supabaseUrl = process.env.SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY env vars.')
  process.exit(1)
}

// Kept identical to supabase/functions/register-drone/index.ts's
// hashVerificationCode — duplicated here since this script runs standalone
// (Node, not Deno) outside the Edge Function's runtime.
function hashVerificationCode(code, verification) {
  return createHash('sha256').update(`${code}:${verification.toUpperCase()}`).digest('hex')
}

const supabase = createClient(supabaseUrl, serviceRoleKey)

const { data: existing } = await supabase
  .from('drone_registry')
  .select('claimed')
  .eq('drone_code', droneCode)
  .maybeSingle()
if (existing) {
  console.error(`${droneCode} is already seeded (claimed=${existing.claimed}). Aborting.`)
  process.exit(1)
}

const { error } = await supabase.from('drone_registry').insert({
  drone_code: droneCode,
  verification_code_hash: hashVerificationCode(droneCode, verificationCode),
  claimed: false,
  product,
  model,
})
if (error) {
  console.error('Insert failed:', error.message)
  process.exit(1)
}

console.log(`Seeded ${droneCode} (${product}, ${model}). Verification code: ${verificationCode}`)
