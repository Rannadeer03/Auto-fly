-- Drop every policy that references the old public.* helper functions first
-- (is_paired_device can't be dropped/replaced while policies depend on it).
drop policy "organizations_select" on public.organizations;
drop policy "organizations_update" on public.organizations;
drop policy "members_select" on public.organization_members;
drop policy "members_insert" on public.organization_members;
drop policy "members_update" on public.organization_members;
drop policy "members_delete" on public.organization_members;
drop policy "drones_select" on public.drones;
drop policy "drones_insert" on public.drones;
drop policy "drones_update" on public.drones;
drop policy "drones_delete" on public.drones;
drop policy "commands_select" on public.drone_commands;
drop policy "commands_insert" on public.drone_commands;
drop policy "commands_update" on public.drone_commands;
drop policy "commands_delete" on public.drone_commands;
drop policy "notifications_select" on public.notifications;
drop policy "notifications_insert" on public.notifications;
drop policy "farms_select" on public.farms;
drop policy "farms_insert" on public.farms;
drop policy "farms_update" on public.farms;
drop policy "farms_delete" on public.farms;
drop policy "fields_select" on public.fields;
drop policy "fields_insert" on public.fields;
drop policy "fields_update" on public.fields;
drop policy "fields_delete" on public.fields;
drop policy "fish_farms_select" on public.fish_farms;
drop policy "fish_farms_insert" on public.fish_farms;
drop policy "fish_farms_update" on public.fish_farms;
drop policy "fish_farms_delete" on public.fish_farms;
drop policy "ponds_select" on public.ponds;
drop policy "ponds_insert" on public.ponds;
drop policy "ponds_update" on public.ponds;
drop policy "ponds_delete" on public.ponds;

-- Move helper functions out of `public` entirely so PostgREST never exposes
-- them as RPC endpoints (the advisor flagged anon/authenticated could call
-- e.g. is_org_admin('<any-org-id>') directly and learn a boolean fact about
-- their own membership in any org — low severity, but schema isolation is
-- the standard Supabase-recommended fix, not a grant/revoke dance that RLS
-- evaluation could silently break).
create schema if not exists private;

alter function public.org_role(uuid) set schema private;
alter function public.is_org_member(uuid) set schema private;
alter function public.is_org_admin(uuid) set schema private;
alter function public.is_org_operator_or_above(uuid) set schema private;

drop function public.is_paired_device(uuid);
create function private.is_paired_device(drone_id uuid)
returns boolean language sql stable security definer set search_path = private
as $$
  select (auth.jwt() -> 'app_metadata' ->> 'drone_id')::uuid = drone_id
$$;

alter function public.handle_new_user() set schema private;
drop trigger on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure private.handle_new_user();

-- Recreate every policy against the new private.* names.
create policy "organizations_select" on public.organizations for select using (private.is_org_member(id));
create policy "organizations_update" on public.organizations for update using (private.is_org_admin(id));

create policy "members_select" on public.organization_members for select using (private.is_org_member(organization_id));
create policy "members_insert" on public.organization_members for insert
  with check (user_id = auth.uid() and (role = 'owner' or private.is_org_admin(organization_id)));
create policy "members_update" on public.organization_members for update using (private.is_org_admin(organization_id));
create policy "members_delete" on public.organization_members for delete using (private.is_org_admin(organization_id));

create policy "drones_select" on public.drones for select using (private.is_org_member(organization_id));
create policy "drones_insert" on public.drones for insert with check (private.is_org_admin(organization_id));
create policy "drones_update" on public.drones for update
  using (private.is_org_admin(organization_id) or private.is_paired_device(id));
create policy "drones_delete" on public.drones for delete using (private.is_org_admin(organization_id));

create policy "commands_select" on public.drone_commands for select
  using (private.is_org_member((select organization_id from public.drones where id = drone_id)));
create policy "commands_insert" on public.drone_commands for insert
  with check (private.is_org_operator_or_above((select organization_id from public.drones where id = drone_id)));
create policy "commands_update" on public.drone_commands for update
  using (
    private.is_org_admin((select organization_id from public.drones where id = drone_id))
    or private.is_paired_device(drone_id)
  );
create policy "commands_delete" on public.drone_commands for delete
  using (private.is_org_admin((select organization_id from public.drones where id = drone_id)));

create policy "notifications_select" on public.notifications for select using (private.is_org_member(organization_id));
create policy "notifications_insert" on public.notifications for insert
  with check (drone_id is not null and private.is_paired_device(drone_id));

create policy "farms_select" on public.farms for select using (private.is_org_member(organization_id));
create policy "farms_insert" on public.farms for insert with check (private.is_org_operator_or_above(organization_id));
create policy "farms_update" on public.farms for update using (private.is_org_operator_or_above(organization_id));
create policy "farms_delete" on public.farms for delete using (private.is_org_admin(organization_id));

create policy "fields_select" on public.fields for select
  using (private.is_org_member((select organization_id from public.farms where id = farm_id)));
create policy "fields_insert" on public.fields for insert
  with check (private.is_org_operator_or_above((select organization_id from public.farms where id = farm_id)));
create policy "fields_update" on public.fields for update
  using (private.is_org_operator_or_above((select organization_id from public.farms where id = farm_id)));
create policy "fields_delete" on public.fields for delete
  using (private.is_org_admin((select organization_id from public.farms where id = farm_id)));

create policy "fish_farms_select" on public.fish_farms for select using (private.is_org_member(organization_id));
create policy "fish_farms_insert" on public.fish_farms for insert with check (private.is_org_operator_or_above(organization_id));
create policy "fish_farms_update" on public.fish_farms for update using (private.is_org_operator_or_above(organization_id));
create policy "fish_farms_delete" on public.fish_farms for delete using (private.is_org_admin(organization_id));

create policy "ponds_select" on public.ponds for select
  using (private.is_org_member((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_insert" on public.ponds for insert
  with check (private.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_update" on public.ponds for update
  using (private.is_org_operator_or_above((select organization_id from public.fish_farms where id = fish_farm_id)));
create policy "ponds_delete" on public.ponds for delete
  using (private.is_org_admin((select organization_id from public.fish_farms where id = fish_farm_id)));
