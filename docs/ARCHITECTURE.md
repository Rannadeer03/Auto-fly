# DronAI: Shared Cloud Platform + Agriculture/Aquaculture Verticals

Status snapshot — see the phase checklist at the bottom for what's actually
built vs. planned. This document is the reference several code comments
point to (`server/cloud_agent/`, `cloud/lib/supabase/types.ts`,
`supabase/migrations/`); keep it in sync when those change.

## Context

The product brief describes a multi-tenant SaaS (Next.js/Vercel, "thousands
of users") covering two independent verticals — Agriculture and Aquaculture
— sharing only auth/orgs/drone-management/billing/notifications.

The pre-existing repo was not that: a single-tenant, single-Pi, single-drone,
LAN-only FastAPI app with no database, no auth, no cloud, and zero
Aquaculture code. Agriculture-flavored flight/camera/mission logic
(`server/`) was already real and solid; everything "SaaS" was net-new.

Decisions anchoring everything below:
1. **Edge + Cloud split** — `server/` stays a low-latency per-Pi "drone edge
   agent" (MAVLink, camera, real-time control untouched); a new cloud layer
   (`cloud/` on Vercel + a Postgres backend) handles multi-tenant concerns,
   relayed to the edge when the user isn't on the drone's LAN.
2. **Branch strategy** — all prior feature branches were reconciled onto
   `main` via GitHub PRs #11–15 before this work started; `main` is the
   single source of truth going forward.
3. **Build order** — shared platform (auth/orgs/drone registration/
   notifications) first, so both verticals build on the same foundation.
4. **Backend pivot: Firebase → Supabase.** The shared platform was
   originally built on Firebase (Firestore/Auth/Storage) — a real project
   (`dronai-prod`) was created and partially wired (Auth providers enabled,
   Firestore/Storage provisioned) before the decision was made to move to
   Supabase (Postgres + Auth + Storage + Edge Functions) instead. Everything
   described below reflects the **current, Supabase-based** architecture;
   the abandoned `dronai-prod` Firebase project was left as-is, unused, on
   the original Google account — nothing there was deleted.

## 1. Repo layout

```
DronAi/
├── server/                 # Edge (Raspberry Pi): MAVLink, camera, mission exec — unchanged
│   └── cloud_agent/        # Additive: pairs this Pi to a Supabase org, off by default
├── web/                    # Local LAN operator console (Vite SPA), no auth, dev/on-site use
├── cloud/                  # Next.js 15 App Router, deployed to Vercel
│   ├── app/
│   │   ├── (marketing)/            # landing page
│   │   ├── (auth)/login, /signup
│   │   └── (app)/choose-product, /organizations, /drones, /billing, /settings,
│   │             /notifications, /support, /agriculture, /aquaculture
│   ├── lib/supabase/       # browser client + generated Database types
│   └── lib/auth/, lib/org/ # auth + active-org context/providers
├── packages/
│   ├── ui-kit/             # Shared Radix+cva UI primitives (path-alias package, see §5)
│   └── map-kit/            # Shared MapLibre+terra-draw polygon editor/viewer
├── supabase/
│   ├── migrations/         # schema.sql, RLS policies — mirrors what's live on the project
│   ├── functions/register-drone/  # the one privileged operation, as an Edge Function
│   └── scripts/seed-drone.mjs     # manufacturing-time drone_registry seed
└── docs/ARCHITECTURE.md    # this file
```

**Reuse, don't rebuild** — `web/` already carried nearly the full requested
frontend stack (React 19, TanStack Query, Zustand, React Hook Form + Zod,
MapLibre GL + terra-draw for polygon drawing, Radix-based `ui/` primitives,
Framer Motion, Tailwind v4). The shared `ui-kit` package was extracted from
`web/src/components/ui` (mechanical move, not a rewrite) and is now consumed
by both `web/` and `cloud/`. `packages/map-kit` was built fresh (modeled on
`web/`'s farm-draw-tool pattern, not copied — that code is mission-planning
specific) and is shared unchanged between the Agriculture field editor and
the Aquaculture pond editor.

## 2. Postgres schema (Supabase project `dronai`, ref `daxspkoknuludtctxcll`)

All tables live in the `public` schema; RLS helper functions live in a
separate `private` schema so PostgREST never exposes them as callable RPC
endpoints (see §6). Identity is Supabase's built-in `auth.users`, mirrored
into `public.profiles` (display_name) via an on-insert trigger.

Shared:
- `organizations` (name, plan, owner_id), `organization_members` (organization_id, user_id, role: owner/admin/operator/viewer)
- `drones` (organization_id, drone_code e.g. `DRN-00081`, product: agriculture/aquaculture, latest telemetry mirror: battery_percent/gps_fix/last_seen/signal_strength/temperature_c/storage_percent_used/camera_healthy/mission_status)
- `drone_commands` (drone_id, type, params, status, issued_by, issued_at, result_message) — the relay mailbox (§3)
- `drone_registry` (drone_code, verification_code_hash, claimed, claimed_by_org_id, product, model) — manufacturing-time seed (see `supabase/scripts/seed-drone.mjs`). RLS enabled with **zero policies** — no client role can read or write it at all; only the service-role key (inside the `register-drone` Edge Function) touches it.
- `notifications` (organization_id, drone_id, severity, message, read, created_at)

Agriculture: `farms` (organization_id, name, location_lat/lng), `fields` (farm_id, polygon jsonb, area_m2, crop_type, growth_stage, planting_date, harvest_date, altitude_m, preferred_flight_height_m, preferred_speed_ms, camera_settings/spray_settings jsonb — left null until the mission planner exists).

Aquaculture: `fish_farms` (organization_id, name, location_lat/lng, total_area_m2, planned_pond_count, preferred_feed), `ponds` (fish_farm_id, number, polygon jsonb, area_m2, avg_depth_m, fish_species, stocking_date, fish_count, feed_type, feed_rate_kg_per_day, feed_schedule text[], max_flight_height_m, max_feed_capacity_kg, expected_feed_quantity_kg).

Exact TypeScript shapes: `cloud/lib/supabase/types.ts` (generated via the Supabase MCP `generate_typescript_types` tool — regenerate after any migration, don't hand-edit table shapes).

## 3. Connectivity model

The edge (`server/`) is LAN-only by design (CORS `*`, no auth, real-time
MAVLink loop). The cloud dashboard must work from anywhere:

- **LAN-direct** (dashboard reachable on the same network as the Pi): full
  control, exactly today's behavior, no change.
- **Cloud-relayed** (remote): the dashboard inserts a row into
  `drone_commands`; `server/cloud_agent/commands_consumer.py` polls
  PostgREST for pending commands scoped to its own `drone_id` (not a
  Realtime subscription — matches this codebase's existing polling-loop
  convention for background threads) and calls the local edge API, then
  writes the result back.

**Safety scoping (a real, still-open judgment call, not a settled one):**
only `rtl`, `pause`, `resume` are relay-eligible by default
(`CLOUD_RELAY_ALLOWED_COMMAND_TYPES` in `server/config.py`). `arm`/`start`/
`land`/`disarm`/`emergency_stop` are refused over the relay path (reported
back as failed with an explanation) because polling round-trip latency is
not appropriate for those. Revisit this allowlist deliberately before
relying on it operationally — it was chosen conservatively, not validated
against real flight ops.

Telemetry is mirrored throttled (`CLOUD_TELEMETRY_MIRROR_INTERVAL_S`,
default 15s), never per-MAVLink-tick — see Risk #2 below.

## 4. Drone registration & device pairing

1. Manufacturing time: `supabase/scripts/seed-drone.mjs` writes a
   `drone_registry` row with a hashed verification code (service-role key,
   run locally — never from the cloud app).
2. User submits droneCode + verificationCode + orgId to the
   **`register-drone` Supabase Edge Function** (`supabase/functions/register-drone/`,
   deployed via the Supabase MCP `deploy_edge_function` tool) — not a
   Next.js Route Handler, see §6 on why. It validates org role, marks the
   registry entry claimed, creates the `drones` row, and creates a **real
   Supabase Auth user** for the device (synthetic email
   `drone+{droneId}@device.dronai.internal`, random password) carrying
   `app_metadata.drone_id`/`org_id` — only the service-role key (which the
   Edge Function runtime injects automatically, never copied into `cloud/`'s
   own env vars) can set `app_metadata`, so this can't be spoofed
   client-side.
3. The dashboard shows that email+password exactly once. The operator
   pastes them into the Pi's `server/.env` as `CLOUD_DEVICE_EMAIL` /
   `CLOUD_DEVICE_PASSWORD`, sets `CLOUD_AGENT_ENABLED=true`,
   `CLOUD_ORG_ID`, `CLOUD_DRONE_ID`, and restarts.
4. `server/cloud_agent/device_auth.py` signs in with that password once
   (Supabase Auth/GoTrue REST API), caching the resulting refresh token
   locally (`0600` permissions) so every boot after the first only needs the
   cached refresh token, not the password. The Pi never holds the
   service-role key — only this narrowly-scoped device identity, enforced
   by RLS's `private.is_paired_device(drone_id)` checks (compares
   `auth.jwt() -> 'app_metadata' ->> 'drone_id'` against the row being
   accessed) on the `drones` row and its `drone_commands`/`notifications`.

## 5. `packages/ui-kit` / `packages/map-kit` — path-alias packages, not npm-published

`web/`, `cloud/`, `packages/ui-kit`, and `packages/map-kit` are real npm
workspaces (root `package.json`, one lockfile, one hoisted `node_modules`)
— this matters because `cloud/` and `web/` must resolve the *same* React
instance ui-kit's Radix-based components (Dialog/Select/Tooltip/Switch use
React context internally) run against; two React copies would break them
with "invalid hook call"-style failures. `next.config.ts` sets
`transpilePackages: ['@dronai/ui-kit', '@dronai/map-kit']` since both ship
TS source, not a prebuilt bundle. Each consuming app defines its own
`@theme` token values (`web/src/styles/globals.css`, `cloud/app/globals.css`)
under the same token *names* — that's how "shared components, different
brand identity per product" works without forking components;
`cloud/app/globals.css` also defines `.theme-agriculture`/`.theme-aquaculture`
override classes for the two verticals' distinct accent colors.

## 6. Deviations from the original plan (and why)

- **Firebase → Supabase pivot** (see Context #4). Reasons for each
  architectural choice made during the rebuild:
  - **`register-drone` is a Supabase Edge Function, not a Next.js Route
    Handler.** This is a *better* fit than the original Firebase-era plan
    (which used a Route Handler with a manually-copied service-account
    key): Supabase injects `SUPABASE_SERVICE_ROLE_KEY` into every Edge
    Function automatically, so the one privileged operation in the whole
    system never needs its secret key to exist in `cloud/`'s own env vars,
    Vercel config, or anywhere outside Supabase's own infrastructure.
  - **RLS helper functions live in a `private` schema**, not `public` —
    the Supabase security advisor flagged that `public`-schema
    `SECURITY DEFINER` functions are directly callable via PostgREST's
    `/rpc/` endpoint by any authenticated/anon caller. Low severity here
    (each function only reveals a boolean fact about the *caller's own*
    role), but schema isolation is the standard fix and was applied instead
    of a grant/revoke dance that RLS evaluation could silently break.
  - **Device pairing uses real Supabase Auth users + password grant**, not
    a Firebase-style short-lived custom token exchanged for a refresh
    token. Functionally equivalent (both end in a cached, auto-renewing
    refresh token on the Pi), just using each platform's native primitive.
- **Phase 0 (branch reconciliation) turned out to already be done** by the
  time this work started — `origin/main` was a strict superset of
  `mission-history` via merged PRs, including the vegetation package's full
  removal. Work proceeds on `main`.

## 7. Risks (updated for the Supabase architecture)

1. Cloud-relay latency for flight-safety commands — mitigated by the
   allowlist in §3, but the boundary itself is a judgment call worth
   revisiting with real flight data.
2. Postgres write/row cost from raw telemetry — mitigated by throttled
   mirroring (§3); would need a dedicated time-series table/extension
   (e.g. TimescaleDB) if fleet size or telemetry rate grows significantly.
3. No auth on the edge today — `cloud_agent` is intentionally an isolated
   add-on thread (same pattern as `mission_watchdog`), never weakening the
   existing LAN trust model.
4. Orthomosaic/NDVI stitching is entirely undesigned — no multi-image
   stitching pipeline exists anywhere in this codebase. Needs its own
   architecture spike before being roadmapped into Phase 2.
5. Feed-dispenser hardware is unspecified — Aquaculture edge work (Phase 3)
   is blocked on a hardware/payload spec; the cloud-side schema and UI can
   proceed without it.
6. Cross-boundary command spoofing — defense in depth via both RLS
   (org-role + device-claim checks) AND the edge's own `HealthChecker`
   gates (`server/mavlink/health.py`) — never assume RLS alone is sufficient.
7. No tests/CI on the edge today (beyond the camera-intelligence pytest
   suite added in Phase 4) — extend as Phase 2/3 add real edge-side logic
   (feed-dispenser control, mission planner wiring).
8. `gatepreportal1` / other Supabase projects on the same org are
   untouched — `dronai` is its own project ($10/month), not sharing a
   database with anything else, so there's no cross-project data risk to
   track here (unlike the earlier Firebase-project-reuse consideration).

## 8. Phase status

- [x] **Phase 0** — branch reconciliation (found already done upstream; verified server still boots on `main`).
- [x] **Phase 1** — shared cloud foundation, now on Supabase:
  - [x] npm workspace (`web/`, `cloud/`, `packages/ui-kit`, `packages/map-kit`, `supabase/`)
  - [x] `packages/ui-kit` extraction, verified against both `web/` (Vite) and `cloud/` (Next.js) builds
  - [x] Real Supabase project `dronai` (`daxspkoknuludtctxcll`, org "gate", ap-south-1) — schema + RLS applied via migrations, security advisor clean (only the intentional zero-policy `drone_registry` finding remains)
  - [x] `cloud/` scaffold: landing, login/signup (email+password and Google, both via Supabase Auth), choose-product, organizations, drones, billing, settings, notifications, support — all wired to the live project
  - [x] `register-drone` Edge Function, deployed and active, including device-pairing credential minting
  - [x] `server/cloud_agent/` (device auth via Supabase Auth REST, PostgREST-based commands consumer + telemetry mirror) — wired into `main.py` lifespan behind `CLOUD_AGENT_ENABLED` (default off); verified both the disabled no-op path and the enabled-but-unconfigured graceful-failure path
  - [x] One test drone seeded (`DRN-00081`) for trying the registration flow end to end
  - [ ] **Not done — needs the user:** a Vercel deployment with the real `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` env vars (both already in `cloud/.env.local`, gitignored, for local dev/testing).
- [~] **Phase 2** — Agriculture vertical:
  - [x] Farms/Fields CRUD (`cloud/lib/agriculture/`) against Postgres + `packages/map-kit`
  - [x] RLS for `farms`/`fields` (operator+ write, admin delete)
  - [x] `/agriculture`, `/agriculture/farms/[farmId]`, `.../fields/new`, `.../fields/[fieldId]` pages, `.theme-agriculture` layout
  - [x] Mission planner dashboard wiring: `cloud/lib/drone/{connection,commands}.ts` implement the hybrid model from §3 for real — pings the drone's `lan_url` (new `drones` column, operator-entered) for LAN-direct control (generate+upload survey mission via `/mission/generate`, all 8 commands, live telemetry poll), falls back to the `drone_commands` relay for `rtl`/`pause`/`resume` only when unreachable. Wired into the Field detail page (`.../fields/[fieldId]/mission-control-panel.tsx`) — Agriculture only so far, Aquaculture feed missions are their own Phase 3 workstream, not this wiring.
  - [ ] Flight reports/gallery mirrored to Supabase Storage
  - [ ] Orthomosaic/NDVI — separate spike, see Risk #4
- [~] **Phase 3** — Aquaculture vertical (greenfield):
  - [x] FishFarms/Ponds CRUD (`cloud/lib/aquaculture/`), reusing `packages/map-kit`'s `PolygonDrawTool`/`BoundaryLayer` unchanged
  - [x] RLS for `fish_farms`/`ponds` (operator+ write, admin delete)
  - [x] `/aquaculture`, `/aquaculture/farms/[farmId]`, `.../ponds/new`, `.../ponds/[pondId]` pages, `.theme-aquaculture` teal accent layout
  - [x] Feed planner: `cloud/lib/aquaculture/route-planner.ts` (nearest-neighbor visitation order + distance/duration/battery estimates — rough heuristics, no per-drone battery capacity data exists yet), wired into a new "Feed planner" panel on the Fish Farm page (pond checkboxes → plan route → save plan and/or generate+upload a real flight via `/mission/generate-manual`, reusing the same LAN-direct/relay connectivity lib Agriculture's mission wiring built)
  - [x] `feed_missions` table + RLS (operator+ write, admin delete, same shape as farms/fields)
  - [ ] Edge-side dispense-feed integration — blocked on hardware/payload spec (Risk #5). The generated flight *does* hover over each pond in order (via Takeoff→Waypoint+Loiter→RTL manual-mission items) — that part is real; only the actual feed-release trigger at each hover is unbuilt, since no dispenser hardware/MAVLink command mapping exists to trigger.
- [~] **Phase 4** — cross-cutting hardening:
  - [x] pytest conversion of `server/tests/camera_intelligence/` (14 tests) + `.github/workflows/ci.yml` (server pytest, `web/`+`cloud/` builds via npm workspaces)
  - [x] Next.js error boundaries: `app/global-error.tsx` (root, plain HTML), `app/(app)/error.tsx` (uses ui-kit)
  - [x] Supabase client offline-friendly by default (PostgREST + Auth SDK auto-retry/refresh; no persistent-cache config needed the way Firestore required)
  - [x] Generic CSV export (`cloud/lib/export-csv.ts`), wired into Drones/Fields/Ponds list pages
  - [x] Billing stub (`/billing` — shows real org plan, "email to upgrade," no fake checkout since no payment provider is connected)
  - [x] First real notification source: `telemetry_mirror.py` raises an edge-triggered low-battery warning (`CLOUD_LOW_BATTERY_NOTIFY_PERCENT`); stale/offline-drone detection deliberately left as a future cloud-side job (an offline Pi can't report its own silence)
  - [x] Billing enforcement: `register-drone` Edge Function now enforces real per-plan drone limits (trial 1, starter 5, pro 25, enterprise unlimited) — rejects registration over the limit with a message pointing to `/billing`, which shows live usage against the limit
  - [x] Second real notification source: `commands_consumer.py` writes a notification whenever a relayed command fails — the operator issued it remotely specifically because they weren't on the LAN, so they're the least likely to be watching for a silent failure
  - [x] CSV export extended to the feed missions list
  - [ ] Everything else (reports/PDF export) — still deferred; no report content exists yet that PDF export would meaningfully improve on CSV for
