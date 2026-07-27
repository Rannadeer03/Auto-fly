-- createOrganization (cloud/lib/org/create-org.ts) inserts the org, then
-- immediately .select().single()s it back, before the membership row (the
-- next insert) exists — organizations_select's is_org_member() check hid
-- the just-created row from its own creator, so PostgREST returned zero
-- rows for .single() (surfaced to the browser as a 404). The owner must
-- always be able to see an org they own, membership row or not.
drop policy "organizations_select" on public.organizations;
create policy "organizations_select" on public.organizations for select
  using (owner_id = auth.uid() OR private.is_org_member(id));
