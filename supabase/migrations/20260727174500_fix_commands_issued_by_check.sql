-- cloud/lib/drone/commands.ts's queueRelayCommand lets the client set
-- issued_by — without this check, any operator+ could misattribute a
-- command to a different user in the audit trail.
drop policy "commands_insert" on public.drone_commands;
create policy "commands_insert" on public.drone_commands for insert
  with check (
    issued_by = auth.uid()
    and private.is_org_operator_or_above((select organization_id from public.drones where id = drone_id))
  );
