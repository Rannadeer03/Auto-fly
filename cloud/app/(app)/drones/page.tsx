'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Battery, Signal, Thermometer } from 'lucide-react'
import { Button, Input, Panel, PanelBody, PanelHeader, PanelTitle, Badge } from '@dronai/ui-kit'
import { useOrg } from '@/lib/org/org-provider'
import { supabase } from '@/lib/supabase/client'
import { registerDrone } from '@/lib/api/register-drone'
import { exportToCsv } from '@/lib/export-csv'
import type { Tables } from '@/lib/supabase/types'

type DroneRow = Tables<'drones'>

export default function DronesPage() {
  const { activeOrgId } = useOrg()
  const [drones, setDrones] = React.useState<DroneRow[]>([])
  const [droneCode, setDroneCode] = React.useState('')
  const [verificationCode, setVerificationCode] = React.useState('')
  const [registering, setRegistering] = React.useState(false)
  const [pairing, setPairing] = React.useState<{ email: string; password: string } | null>(null)
  const [lanUrlDrafts, setLanUrlDrafts] = React.useState<Record<string, string>>({})

  React.useEffect(() => {
    if (!activeOrgId) {
      setDrones([])
      return
    }
    const orgId = activeOrgId

    async function load() {
      const { data } = await supabase
        .from('drones')
        .select('*')
        .eq('organization_id', orgId)
        .order('linked_at', { ascending: false })
      setDrones(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`drones-${orgId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'drones', filter: `organization_id=eq.${orgId}` },
        () => void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [activeOrgId])

  async function onRegister(event: React.FormEvent) {
    event.preventDefault()
    if (!activeOrgId) return
    setRegistering(true)
    try {
      const result = await registerDrone({
        droneCode: droneCode.trim(),
        verificationCode: verificationCode.trim(),
        orgId: activeOrgId,
      })
      setDroneCode('')
      setVerificationCode('')
      setPairing({ email: result.deviceEmail, password: result.devicePassword })
      toast.success('Drone linked')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not register drone')
    } finally {
      setRegistering(false)
    }
  }

  async function onSaveLanUrl(droneId: string) {
    const lanUrl = (lanUrlDrafts[droneId] ?? '').trim()
    const { error } = await supabase.from('drones').update({ lan_url: lanUrl || null }).eq('id', droneId)
    if (error) {
      toast.error('Could not save LAN address')
      return
    }
    toast.success('LAN address saved')
  }

  if (!activeOrgId) {
    return <p className="text-text-secondary">Create or select an organization first.</p>
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Drones</h1>

      {pairing && (
        <Panel className="border-accent-500/40">
          <PanelHeader>
            <PanelTitle>Pairing credentials — copy these now</PanelTitle>
          </PanelHeader>
          <PanelBody className="flex flex-col gap-2">
            <p className="text-sm text-text-secondary">
              Paste these into the drone&apos;s <code>server/.env</code> as{' '}
              <code>CLOUD_DEVICE_EMAIL</code> / <code>CLOUD_DEVICE_PASSWORD</code>, set{' '}
              <code>CLOUD_AGENT_ENABLED=true</code>, <code>CLOUD_ORG_ID</code> and{' '}
              <code>CLOUD_DRONE_ID</code>, then restart the server. Shown only once.
            </p>
            <div className="flex gap-2">
              <Input readOnly value={pairing.email} className="font-mono text-xs" />
              <Input readOnly value={pairing.password} className="font-mono text-xs" />
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(`${pairing.email}\n${pairing.password}`)
                  toast.success('Copied')
                }}
              >
                Copy
              </Button>
            </div>
          </PanelBody>
        </Panel>
      )}

      <Panel>
        <PanelHeader>
          <PanelTitle>Register a drone</PanelTitle>
        </PanelHeader>
        <PanelBody>
          <form onSubmit={onRegister} className="flex flex-wrap gap-2">
            <Input
              placeholder="DRN-00081"
              value={droneCode}
              onChange={(event) => setDroneCode(event.target.value.toUpperCase())}
              className="w-40"
            />
            <Input
              placeholder="Verification code"
              value={verificationCode}
              onChange={(event) => setVerificationCode(event.target.value)}
              className="w-40"
            />
            <Button type="submit" variant="accent" disabled={registering || !droneCode || !verificationCode}>
              {registering ? 'Linking…' : 'Link drone'}
            </Button>
          </form>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader>
          <PanelTitle>Fleet ({drones.length})</PanelTitle>
          {drones.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportToCsv('drones', drones.map(({ id, ...rest }) => ({ droneId: id, ...rest })))
              }
            >
              Export CSV
            </Button>
          )}
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2">
          {drones.length === 0 && (
            <p className="text-sm text-text-secondary">No drones linked yet.</p>
          )}
          {drones.map((drone) => (
            <div
              key={drone.id}
              className="flex flex-col gap-2 rounded-[var(--radius-control)] border border-border bg-surface-2 px-3 py-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm">{drone.drone_code}</span>
                  <Badge variant={drone.product === 'agriculture' ? 'success' : 'info'}>
                    {drone.product}
                  </Badge>
                  <span className="text-xs text-text-tertiary">{drone.model}</span>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-secondary">
                  <span className="flex items-center gap-1">
                    <Battery size={14} /> {drone.battery_percent ?? '—'}%
                  </span>
                  <span className="flex items-center gap-1">
                    <Signal size={14} /> {drone.signal_strength ?? '—'}
                  </span>
                  <span className="flex items-center gap-1">
                    <Thermometer size={14} /> {drone.temperature_c ?? '—'}°C
                  </span>
                  <Badge variant="neutral">{drone.mission_status ?? 'unlinked'}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  placeholder="LAN address, e.g. https://192.168.1.50:8000"
                  value={lanUrlDrafts[drone.id] ?? drone.lan_url ?? ''}
                  onChange={(event) =>
                    setLanUrlDrafts((prev) => ({ ...prev, [drone.id]: event.target.value }))
                  }
                  className="text-xs"
                />
                <Button variant="outline" size="sm" onClick={() => onSaveLanUrl(drone.id)}>
                  Save
                </Button>
              </div>
            </div>
          ))}
        </PanelBody>
      </Panel>
    </div>
  )
}
