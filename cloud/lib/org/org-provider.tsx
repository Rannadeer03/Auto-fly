'use client'

import * as React from 'react'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/auth-provider'
import type { Tables, Enums } from '@/lib/supabase/types'

export interface OrgMembership {
  orgId: string
  role: Enums<'org_role'>
  org: Tables<'organizations'>
}

interface OrgState {
  memberships: OrgMembership[]
  activeOrgId: string | null
  setActiveOrgId: (orgId: string) => void
  loading: boolean
}

const OrgContext = React.createContext<OrgState>({
  memberships: [],
  activeOrgId: null,
  setActiveOrgId: () => {},
  loading: true,
})

const ACTIVE_ORG_STORAGE_KEY = 'dronai.activeOrgId'

export function OrgProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const [memberships, setMemberships] = React.useState<OrgMembership[]>([])
  const [loading, setLoading] = React.useState(true)
  const [activeOrgId, setActiveOrgIdState] = React.useState<string | null>(null)

  const refetch = React.useCallback(async (userId: string) => {
    setLoading(true)
    const { data, error } = await supabase
      .from('organization_members')
      .select('organization_id, role, organizations(*)')
      .eq('user_id', userId)

    if (!error && data) {
      setMemberships(
        data
          .filter((row) => row.organizations !== null)
          .map((row) => ({
            orgId: row.organization_id,
            role: row.role,
            org: row.organizations as Tables<'organizations'>,
          })),
      )
    }
    setLoading(false)
  }, [])

  React.useEffect(() => {
    if (!user) {
      setMemberships([])
      setLoading(false)
      return
    }

    void refetch(user.id)

    // Firestore's onSnapshot gave live updates for free; Postgres needs an
    // explicit Realtime subscription — refetch-on-change rather than
    // patching incrementally, since a membership change is rare and the
    // full list is cheap to reload.
    const channel = supabase
      .channel(`org-memberships-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'organization_members', filter: `user_id=eq.${user.id}` },
        () => void refetch(user.id),
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [user, refetch])

  React.useEffect(() => {
    const stored = typeof window !== 'undefined' ? localStorage.getItem(ACTIVE_ORG_STORAGE_KEY) : null
    if (stored) setActiveOrgIdState(stored)
  }, [])

  React.useEffect(() => {
    if (activeOrgId && !memberships.some((m) => m.orgId === activeOrgId)) {
      setActiveOrgIdState(memberships[0]?.orgId ?? null)
    } else if (!activeOrgId && memberships.length > 0) {
      setActiveOrgIdState(memberships[0].orgId)
    }
  }, [memberships, activeOrgId])

  const setActiveOrgId = React.useCallback((orgId: string) => {
    setActiveOrgIdState(orgId)
    if (typeof window !== 'undefined') localStorage.setItem(ACTIVE_ORG_STORAGE_KEY, orgId)
  }, [])

  return (
    <OrgContext.Provider value={{ memberships, activeOrgId, setActiveOrgId, loading }}>
      {children}
    </OrgContext.Provider>
  )
}

export function useOrg(): OrgState {
  return React.useContext(OrgContext)
}
