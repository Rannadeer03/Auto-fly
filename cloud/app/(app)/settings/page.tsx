'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'
import { useAuth } from '@/lib/auth/auth-provider'
import { supabase } from '@/lib/supabase/client'

export default function SettingsPage() {
  const { user } = useAuth()
  const [displayName, setDisplayName] = React.useState(user?.user_metadata?.display_name ?? '')
  const [saving, setSaving] = React.useState(false)

  async function onSave(event: React.FormEvent) {
    event.preventDefault()
    if (!user) return
    setSaving(true)
    try {
      const { error: authError } = await supabase.auth.updateUser({ data: { display_name: displayName } })
      if (authError) throw authError
      // Keep public.profiles in sync — it's only auto-populated once, at
      // signup, by the handle_new_user trigger; later edits need this too.
      await supabase.from('profiles').update({ display_name: displayName }).eq('id', user.id)
      toast.success('Profile updated')
    } catch {
      toast.error('Could not update profile')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Settings</h1>

      <Panel>
        <PanelHeader>
          <PanelTitle>Profile</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={onSave} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-text-secondary">Email</label>
              <Input value={user?.email ?? ''} disabled />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-text-secondary">Display name</label>
              <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            </div>
            <Button type="submit" variant="accent" disabled={saving} className="self-start">
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </form>
        </PanelBody>
      </Panel>
    </div>
  )
}
