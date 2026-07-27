-- DronAI Postgres schema (Supabase) — replaces the Firestore collection
-- design documented in docs/ARCHITECTURE.md §2. See that file's migration
-- note for the full Firestore -> Postgres mapping.
--
-- Auth: Supabase's built-in auth.users is the identity store (replaces
-- Firebase Auth + our own users/{uid} doc) — a public.profiles table holds
-- app-specific fields (display_name), synced via trigger on signup.

create extension if not exists "pgcrypto";

-- ── Profiles (public-facing mirror of auth.users) ──────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', new.email));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ── Organizations ───────────────────────────────────────────────────────────
create type public.org_role as enum ('owner', 'admin', 'operator', 'viewer');
create type public.org_plan as enum ('trial', 'starter', 'pro', 'enterprise');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan public.org_plan not null default 'trial',
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null,
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

-- Helper used throughout RLS policies below — SECURITY DEFINER so it can
-- read organization_members regardless of the calling role's own RLS grants
-- (avoids infinite-recursion when organization_members' own policies would
-- otherwise need to call this same function).
create function public.org_role(org_id uuid)
returns public.org_role
language sql security definer set search_path = public stable
as $$
  select role from public.organization_members
  where organization_id = org_id and user_id = auth.uid()
$$;

create function public.is_org_member(org_id uuid)
returns boolean language sql security definer set search_path = public stable
as $$ select public.org_role(org_id) is not null $$;

create function public.is_org_admin(org_id uuid)
returns boolean language sql security definer set search_path = public stable
as $$ select public.org_role(org_id) in ('owner', 'admin') $$;

create function public.is_org_operator_or_above(org_id uuid)
returns boolean language sql security definer set search_path = public stable
as $$ select public.org_role(org_id) in ('owner', 'admin', 'operator') $$;

-- Paired-device identity check — a drone's Supabase Auth user (created at
-- registration time, see register-drone route) carries app_metadata.drone_id,
-- set only via the service-role key, never client-writable. Mirrors
-- firestore.rules's `request.auth.token.droneId == droneId` check.
create function public.is_paired_device(drone_id uuid)
returns boolean language sql stable
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'drone_id')::uuid = drone_id
$$;

-- ── Drones ──────────────────────────────────────────────────────────────────
create type public.drone_product as enum ('agriculture', 'aquaculture');
create type public.mission_status as enum ('idle', 'uploaded', 'armed', 'auto', 'paused', 'rtl', 'landed');
create type public.command_type as enum
  ('arm', 'disarm', 'start', 'pause', 'resume', 'rtl', 'land', 'emergency_stop', 'upload_mission');
create type public.command_status as enum ('pending', 'acked', 'done', 'failed');
create type public.notification_severity as enum ('info', 'warning', 'critical');

-- Manufacturing-time seed — never exposed to clients (no RLS policy grants
-- any client role access; only the service-role key, used exclusively by
-- the register-drone Route Handler, bypasses RLS entirely).
create table public.drone_registry (
  drone_code text primary key,
  verification_code_hash text not null,
  claimed boolean not null default false,
  claimed_by_org_id uuid references public.organizations(id),
  product public.drone_product not null,
  model text not null
);

create table public.drones (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  drone_code text not null,
  product public.drone_product not null,
  model text not null,
  firmware_version text,
  linked_at timestamptz not null default now(),
  last_seen timestamptz,
  battery_percent int,
  gps_fix int,
  signal_strength numeric,
  temperature_c numeric,
  storage_percent_used numeric,
  camera_healthy boolean,
  mission_status public.mission_status
);

create table public.drone_commands (
  id uuid primary key default gen_random_uuid(),
  drone_id uuid not null references public.drones(id) on delete cascade,
  type public.command_type not null,
  params jsonb not null default '{}',
  status public.command_status not null default 'pending',
  issued_by uuid not null references auth.users(id),
  issued_at timestamptz not null default now(),
  result_message text
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  drone_id uuid references public.drones(id) on delete set null,
  severity public.notification_severity not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ── Agriculture: Farms/Fields ────────────────────────────────────────────────
create type public.growth_stage as enum
  ('not_planted', 'germination', 'vegetative', 'flowering', 'fruiting', 'mature', 'harvested');

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  location_lat numeric,
  location_lng numeric,
  created_at timestamptz not null default now()
);

create table public.fields (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  name text not null,
  polygon jsonb not null, -- [[lng,lat], ...]
  area_m2 numeric not null,
  crop_type text not null default '',
  growth_stage public.growth_stage not null default 'not_planted',
  planting_date date,
  harvest_date date,
  altitude_m numeric not null default 0,
  preferred_flight_height_m numeric not null default 30,
  preferred_speed_ms numeric not null default 5,
  camera_settings jsonb,
  spray_settings jsonb,
  created_at timestamptz not null default now()
);

-- ── Aquaculture: Fish Farms/Ponds ────────────────────────────────────────────
create table public.fish_farms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  location_lat numeric,
  location_lng numeric,
  total_area_m2 numeric not null default 0,
  planned_pond_count int not null default 0,
  preferred_feed text not null default '',
  created_at timestamptz not null default now()
);

create table public.ponds (
  id uuid primary key default gen_random_uuid(),
  fish_farm_id uuid not null references public.fish_farms(id) on delete cascade,
  number int not null,
  name text not null,
  polygon jsonb not null,
  area_m2 numeric not null,
  avg_depth_m numeric not null default 0,
  fish_species text not null default '',
  stocking_date date,
  fish_count int not null default 0,
  feed_type text not null default '',
  feed_rate_kg_per_day numeric not null default 0,
  feed_schedule text[] not null default '{}',
  max_flight_height_m numeric not null default 15,
  max_feed_capacity_kg numeric not null default 0,
  expected_feed_quantity_kg numeric not null default 0,
  created_at timestamptz not null default now()
);
