-- Row Level Security — Postgres analog of firebase/firestore.rules. Same
-- defense-in-depth principle: these are one enforcement layer, the edge
-- device's own HealthChecker gates (server/mavlink/health.py) are the other.

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.drone_registry enable row level security;
alter table public.drones enable row level security;
alter table public.drone_commands enable row level security;
alter table public.notifications enable row level security;
alter table public.farms enable row level security;
alter table public.fields enable row level security;
alter table public.fish_farms enable row level security;
alter table public.ponds enable row level security;

-- profiles: a user reads/updates only their own row.
create policy "profiles_select_own" on public.profiles for select using (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update using (id = auth.uid());

-- organizations: members read; creation requires naming yourself owner
-- (mirrors create-org.ts's client-side batch write); admins update; no
-- client-side delete.
create policy "organizations_select" on public.organizations for select
  using (public.is_org_member(id));
create policy "organizations_insert" on public.organizations for insert
  with check (owner_id = auth.uid());
create policy "organizations_update" on public.organizations for update
  using (public.is_org_admin(id));

-- organization_members: members read the roster; the bootstrap case (a
-- brand-new org has no members yet) lets the creator self-assign 'owner';
-- anyone already an admin can add/change other members.
create policy "members_select" on public.organization_members for select
  using (public.is_org_member(organization_id));
create policy "members_insert" on public.organization_members for insert
  with check (
    user_id = auth.uid()
    and (role = 'owner' or public.is_org_admin(organization_id))
  );
create policy "members_update" on public.organization_members for update
  using (public.is_org_admin(organization_id));
create policy "members_delete" on public.organization_members for delete
  using (public.is_org_admin(organization_id));

-- drone_registry: no client policy at all — only the service-role key
-- (register-drone Route Handler) ever touches this table. RLS enabled with
-- zero policies means every client-role query returns nothing / every
-- client-role write is rejected, which is the desired "if: false" behavior.

-- drones: members read; registration goes through the service-role Route
-- Handler (bypasses RLS), so insert/delete here only cover direct client
-- edits (admin-only); update also allows the paired device (its own
-- telemetry mirror) to update only itself.
create policy "drones_select" on public.drones for select
  using (public.is_org_member(organization_id));
create policy "drones_insert" on public.drones for insert
  with check (public.is_org_admin(organization_id));
create policy "drones_update" on public.drones for update
  using (public.is_org_admin(organization_id) or public.is_paired_device(id));
create policy "drones_delete" on public.drones for delete
  using (public.is_org_admin(organization_id));

-- drone_commands: members read; operator+ create; admin OR the paired
-- device (flipping status to acked/done/failed) can update.
create policy "commands_select" on public.drone_commands for select
  using (public.is_org_member((select organization_id from public.drones where id = drone_id)));
create policy "commands_insert" on public.drone_commands for insert
  with check (public.is_org_operator_or_above((select organization_id from public.drones where id = drone_id)));
create policy "commands_update" on public.drone_commands for update
  using (
    public.is_org_admin((select organization_id from public.drones where id = drone_id))
    or public.is_paired_device(drone_id)
  );
create policy "commands_delete" on public.drone_commands for delete
  using (public.is_org_admin((select organization_id from public.drones where id = drone_id)));

-- notifications: members read; a paired device may create a notification
-- about itself (e.g. low battery); nothing else writes here yet.
create policy "notifications_select" on public.notifications for select
  using (public.is_org_member(organization_id));
create policy "notifications_insert" on public.notifications for insert
  with check (drone_id is not null and public.is_paired_device(drone_id));

-- farms/fields: members read; operator+ write; admin delete.
create policy "farms_select" on public.farms for select using (public.is_org_member(organization_id));
create policy "farms_insert" on public.farms for insert with check (public.is_org_operator_or_above(organization_id));
create policy "farms_update" on public.farms for update using (public.is_org_operator_or_above(organization_id));
create policy "farms_delete" on public.farms for delete using (public.is_org_admin(organization_id));

create policy "fields_select" on public.fields for select
  using (public.is_org_member((select organization_id from public.farms where id = farm_id)));
create policy "fields_insert" on public.fields for insert
  with check (public.is_org_operator_or_above((select organization_id from public.farms where id = farm_id)));
create policy "fields_update" on public.fields for update
  using (public.is_org_operator_or_above((select organization_id from public.farms where id = farm_id)));
create policy "fields_delete" on public.fields for delete
  using (public.is_org_admin((select organization_id from public.farms where id = farm_id)));

-- fish_farms/ponds: same shape as farms/fields.
create policy "fish_farms_select" on public.fish_farms for select using (public.is_org_member(organization_id));
create policy "fish_farms_insert" on public.fish_farms for insert with check (public.is_org_operator_or_above(organization_id));
create policy "fish_farms_update" on public.fish_farms for update using (public.is_org_operator_or_above(organization_id));
create policy "fish_farms_delete" on public.fish_farms for delete using (public.is_org_admin(organization_id));

create policy "ponds_select" on public.ponds for select
  using (public.is_org_member((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_insert" on public.ponds for insert
  with check (public.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_update" on public.ponds for update
  using (public.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_delete" on public.ponds for delete
  using (public.is_org_admin((select organization_id from public.fish_farms where id = fish_farm_id)));
