import { createClient } from 'jsr:@supabase/supabase-js@2'

// Claims a manufactured drone into an organization. Runs as an Edge
// Function (not a Next.js Route Handler) specifically so the service-role
// key never needs to be copied into cloud/'s own env vars at all — Supabase
// injects SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY into every Edge Function
// automatically. verify_jwt=true means Supabase has already rejected the
// request before this code runs if the caller's session token is invalid;
// we still need the anon-scoped client below to resolve *which* user it is.

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

async function hashVerificationCode(droneCode: string, code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${droneCode}:${code.toUpperCase()}`)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Billing enforcement (docs/ARCHITECTURE.md Phase 4) — the only plan-gated
// behavior that exists today. No payment provider is connected (see
// cloud/app/(app)/billing/page.tsx's stub), so upgrading is "email us," but
// the limit itself is real, not decorative.
const PLAN_DRONE_LIMITS: Record<string, number> = {
  trial: 1,
  starter: 5,
  pro: 25,
  enterprise: Infinity,
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Missing Authorization header' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const {
      data: { user },
      error: userError,
    } = await callerClient.auth.getUser()
    if (userError || !user) return json({ error: 'Invalid or expired session' }, 401)

    const body = await req.json().catch(() => null)
    const droneCode = typeof body?.droneCode === 'string' ? body.droneCode : ''
    const verificationCode = typeof body?.verificationCode === 'string' ? body.verificationCode : ''
    const orgId = typeof body?.orgId === 'string' ? body.orgId : ''

    if (!/^DRN-\d{5}$/.test(droneCode)) {
      return json({ error: 'Expected drone code format DRN-00081' }, 400)
    }
    if (verificationCode.length < 4 || !orgId) {
      return json({ error: 'Invalid request' }, 400)
    }

    const admin = createClient(supabaseUrl, serviceRoleKey)

    const { data: member } = await admin
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', user.id)
      .maybeSingle()
    if (!member || !['owner', 'admin'].includes(member.role)) {
      return json({ error: 'Only org owners/admins can register drones' }, 403)
    }

    const { data: org } = await admin.from('organizations').select('plan').eq('id', orgId).maybeSingle()
    const limit = PLAN_DRONE_LIMITS[org?.plan ?? 'trial'] ?? PLAN_DRONE_LIMITS.trial
    const { count: droneCount } = await admin
      .from('drones')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId)
    if ((droneCount ?? 0) >= limit) {
      return json(
        {
          error: `Your ${org?.plan ?? 'trial'} plan allows up to ${limit} drone${limit === 1 ? '' : 's'}. Upgrade on the Billing page to link more.`,
        },
        403,
      )
    }

    const { data: registry } = await admin
      .from('drone_registry')
      .select('*')
      .eq('drone_code', droneCode)
      .maybeSingle()
    if (!registry) return json({ error: 'Unknown drone code' }, 400)
    if (registry.claimed) {
      return json({ error: 'This drone is already linked to an organization' }, 409)
    }

    const expectedHash = await hashVerificationCode(droneCode, verificationCode)
    if (expectedHash !== registry.verification_code_hash) {
      return json({ error: 'Verification code does not match' }, 400)
    }

    const { data: drone, error: droneError } = await admin
      .from('drones')
      .insert({
        organization_id: orgId,
        drone_code: droneCode,
        product: registry.product,
        model: registry.model,
      })
      .select()
      .single()
    if (droneError || !drone) {
      return json({ error: droneError?.message ?? 'Could not create drone' }, 500)
    }

    const { error: claimError } = await admin
      .from('drone_registry')
      .update({ claimed: true, claimed_by_org_id: orgId })
      .eq('drone_code', droneCode)
    if (claimError) return json({ error: claimError.message }, 500)

    // The paired Pi's own identity: a real Supabase Auth user (not the
    // service-role key, far too much power for a field device), scoped by
    // app_metadata.drone_id (only the service role can set app_metadata,
    // so this can't be spoofed client-side) — see private.is_paired_device()
    // in the RLS policies. Shown to the operator exactly once, to paste into
    // the Pi's server/.env before its next restart.
    const devicePassword = crypto.randomUUID().replace(/-/g, '') + crypto.randomUUID().replace(/-/g, '')
    const deviceEmail = `drone+${drone.id}@device.dronai.internal`
    const { error: createUserError } = await admin.auth.admin.createUser({
      email: deviceEmail,
      password: devicePassword,
      email_confirm: true,
      app_metadata: { org_id: orgId, drone_id: drone.id },
    })
    if (createUserError) {
      return json({ error: createUserError.message }, 500)
    }

    return json({ droneId: drone.id, deviceEmail, devicePassword })
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Internal error' }, 500)
  }
})
