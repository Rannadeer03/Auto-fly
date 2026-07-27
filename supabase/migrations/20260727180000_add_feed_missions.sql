create type public.feed_mission_status as enum ('planned', 'uploaded', 'completed', 'cancelled');

create table public.feed_missions (
  id uuid primary key default gen_random_uuid(),
  fish_farm_id uuid not null references public.fish_farms(id) on delete cascade,
  pond_ids uuid[] not null,
  route_pond_ids uuid[] not null,
  total_feed_kg numeric not null,
  estimated_distance_m numeric not null,
  estimated_duration_s numeric not null,
  estimated_battery_percent numeric not null,
  drone_id uuid references public.drones(id) on delete set null,
  status public.feed_mission_status not null default 'planned',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.feed_missions enable row level security;

create policy "feed_missions_select" on public.feed_missions for select
  using (private.is_org_member((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "feed_missions_insert" on public.feed_missions for insert
  with check (
    created_by = auth.uid()
    and private.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id))
  );
create policy "feed_missions_update" on public.feed_missions for update
  using (private.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "feed_missions_delete" on public.feed_missions for delete
  using (private.is_org_admin((select organization_id from public.fish_farms where id = fish_farm_id)));
