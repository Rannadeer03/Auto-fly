'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle, Badge } from '@dronai/ui-kit'
import { useAuth } from '@/lib/auth/auth-provider'
import { useOrg } from '@/lib/org/org-provider'
import { createOrganization } from '@/lib/org/create-org'

export default function OrganizationsPage() {
  const { user } = useAuth()
  const { memberships, loading } = useOrg()
  const [name, setName] = React.useState('')
  const [creating, setCreating] = React.useState(false)

  async function onCreate(event: React.FormEvent) {
    event.preventDefault()
    if (!user || !name.trim()) return
    setCreating(true)
    try {
      await createOrganization(user, name.trim())
      setName('')
      toast.success('Organization created')
    } catch {
      toast.error('Could not create organization')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Organizations</h1>

      <Panel>
        <PanelHeader>
          <PanelTitle>Your organizations</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {loading && <p className="text-sm text-text-secondary">Loading…</p>}
          {!loading && memberships.length === 0 && (
            <p className="text-sm text-text-secondary">
              No organizations yet — create one below to register drones and invite your team.
            </p>
          )}
          {memberships.map((m) => (
            <div
              key={m.orgId}
              className="flex items-center justify-between rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2"
            >
              <span className="text-sm">{m.org.name}</span>
              <Badge variant={m.role === 'owner' ? 'accent' : 'neutral'}>{m.role}</Badge>
            </div>
          ))}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Create organization</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={onCreate} className="flex gap-2">
            <Input
              placeholder="Organization name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" variant="accent" disabled={creating || !name.trim()}>
              {creating ? 'Creating…' : 'Create'}
            </Button>
          </form>
        </PanelBody>
      </Panel>
    </div>
  )
}
