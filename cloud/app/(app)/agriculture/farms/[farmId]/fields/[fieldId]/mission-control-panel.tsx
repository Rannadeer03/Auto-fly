'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Battery, Navigation, Satellite, Gauge } from 'lucide-react'
import {
  Button,
  Panel,
  PanelBody,
  PanelHeader,
  PanelTitle,
  Badge,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dronai/ui-kit'
import { toBackendPolygon, type LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/auth-provider'
import { pingDroneLan, type DroneConnection } from '@/lib/drone/connection'
import {
  sendLanCommand,
  queueRelayCommand,
  generateLanMission,
  fetchLanTelemetry,
  RELAY_ALLOWED_COMMANDS,
  type CommandType,
  type LanTelemetry,
} from '@/lib/drone/commands'
import type { FieldRow } from '@/lib/agriculture/schema'
import type { Tables } from '@/lib/supabase/types'

type DroneRow = Tables<'drones'>

const COMMAND_LABELS: Record<CommandType, string> = {
  arm: 'Arm',
  disarm: 'Disarm',
  start: 'Start (AUTO)',
  pause: 'Pause',
  resume: 'Resume',
  rtl: 'Return to Launch',
  land: 'Land',
  emergency_stop: 'Emergency Stop',
  upload_mission: 'Upload Mission',
}

// Every command except upload_mission (which needs a payload, sent via
// generateLanMission's own upload:true) is a plain button here.
const COMMAND_BUTTONS: CommandType[] = ['arm', 'start', 'pause', 'resume', 'rtl', 'land', 'disarm', 'emergency_stop']

export function MissionControlPanel({ orgId, field }: { orgId: string; field: FieldRow }) {
  const { user } = useAuth()
  const [drones, setDrones] = React.useState<DroneRow[]>([])
  const [selectedDroneId, setSelectedDroneId] = React.useState<string>('')
  const [connection, setConnection] = React.useState<DroneConnection>('checking')
  const [telemetry, setTelemetry] = React.useState<LanTelemetry | null>(null)
  const [generating, setGenerating] = React.useState(false)
  const [sendingCommand, setSendingCommand] = React.useState<CommandType | null>(null)

  const selectedDrone = drones.find((d) => d.id === selectedDroneId) ?? null

  React.useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('drones')
        .select('*')
        .eq('organization_id', orgId)
        .eq('product', 'agriculture')
      setDrones(data ?? [])
      if (data && data.length > 0 && !selectedDroneId) setSelectedDroneId(data[0].id)
    }
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId])

  React.useEffect(() => {
    if (!selectedDrone?.lan_url) {
      setConnection('unreachable')
      return
    }
    let cancelled = false
    setConnection('checking')
    void pingDroneLan(selectedDrone.lan_url).then((reachable) => {
      if (!cancelled) setConnection(reachable ? 'lan-direct' : 'unreachable')
    })
    return () => {
      cancelled = true
    }
  }, [selectedDrone?.lan_url])

  React.useEffect(() => {
    if (connection !== 'lan-direct' || !selectedDrone?.lan_url) {
      setTelemetry(null)
      return
    }
    const lanUrl = selectedDrone.lan_url
    let cancelled = false
    const poll = async () => {
      try {
        const data = await fetchLanTelemetry(lanUrl)
        if (!cancelled) setTelemetry(data)
      } catch {
        if (!cancelled) setConnection('unreachable')
      }
    }
    void poll()
    const interval = setInterval(poll, 2000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [connection, selectedDrone?.lan_url])

  async function onGenerateMission() {
    if (!selectedDrone?.lan_url) return
    setGenerating(true)
    try {
      const result = await generateLanMission(selectedDrone.lan_url, {
        polygon: toBackendPolygon(field.polygon as unknown as LngLat[]),
        altitude_m: field.preferred_flight_height_m,
        speed_ms: field.preferred_speed_ms,
        mission_name: field.name,
      })
      toast.success(result.message || 'Mission generated and uploaded')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Mission generation failed')
    } finally {
      setGenerating(false)
    }
  }

  async function onCommand(type: CommandType) {
    if (!selectedDrone || !user) return
    setSendingCommand(type)
    try {
      if (connection === 'lan-direct' && selectedDrone.lan_url) {
        const result = await sendLanCommand(selectedDrone.lan_url, type)
        if (result.success) toast.success(result.message || COMMAND_LABELS[type])
        else toast.error(result.message || 'Command failed')
      } else if (RELAY_ALLOWED_COMMANDS.has(type)) {
        await queueRelayCommand(selectedDrone.id, type, user.id)
        toast.success(`${COMMAND_LABELS[type]} queued via cloud relay`)
      } else {
        toast.error(`${COMMAND_LABELS[type]} requires a direct LAN connection to this drone.`)
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Command failed')
    } finally {
      setSendingCommand(null)
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Fly this field</PanelTitle>
        <ConnectionBadge connection={connection} />
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        {drones.length === 0 ? (
          <p className="text-sm text-text-secondary">
            No Agriculture drones linked to this organization yet — link one on the Drones page.
          </p>
        ) : (
          <>
            <Select value={selectedDroneId} onValueChange={setSelectedDroneId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a drone" />
              </SelectTrigger>
              <SelectContent>
                {drones.map((drone) => (
                  <SelectItem key={drone.id} value={drone.id}>
                    {drone.drone_code} — {drone.model}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {selectedDrone && !selectedDrone.lan_url && (
              <p className="text-xs text-text-tertiary">
                No LAN address set for this drone — set one on the Drones page for full control.
                Cloud-relay commands ({[...RELAY_ALLOWED_COMMANDS].join(', ')}) still work.
              </p>
            )}

            {telemetry && (
              <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-control)] border border-border bg-surface-2 p-3 text-xs sm:grid-cols-4">
                <TelemetryStat icon={<Battery size={14} />} label="Battery" value={`${telemetry.battery.remaining_percent}%`} />
                <TelemetryStat icon={<Gauge size={14} />} label="Speed" value={`${telemetry.position.ground_speed.toFixed(1)} m/s`} />
                <TelemetryStat icon={<Navigation size={14} />} label="Mode" value={telemetry.flight_mode} />
                <TelemetryStat icon={<Satellite size={14} />} label="GPS" value={`${telemetry.gps.satellites_visible} sats`} />
              </div>
            )}

            <Button
              variant="accent"
              disabled={generating || connection !== 'lan-direct'}
              onClick={onGenerateMission}
              className="self-start"
            >
              {generating ? 'Generating…' : 'Generate & upload survey mission'}
            </Button>

            <div className="flex flex-wrap gap-2">
              {COMMAND_BUTTONS.map((type) => {
                const relayEligible = RELAY_ALLOWED_COMMANDS.has(type)
                const disabled =
                  sendingCommand !== null || (connection !== 'lan-direct' && !relayEligible)
                return (
                  <Button
                    key={type}
                    variant={type === 'emergency_stop' ? 'danger' : 'outline'}
                    size="sm"
                    disabled={disabled}
                    onClick={() => onCommand(type)}
                    title={
                      connection !== 'lan-direct' && !relayEligible
                        ? 'Requires a direct LAN connection'
                        : undefined
                    }
                  >
                    {sendingCommand === type ? '…' : COMMAND_LABELS[type]}
                  </Button>
                )
              })}
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  )
}

function ConnectionBadge({ connection }: { connection: DroneConnection }) {
  if (connection === 'checking') return <Badge variant="neutral">Checking…</Badge>
  if (connection === 'lan-direct') return <Badge variant="success">LAN-direct</Badge>
  return <Badge variant="warning">Cloud-relay only</Badge>
}

function TelemetryStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5 text-text-secondary">
      {icon}
      <span className="text-text-tertiary">{label}:</span>
      <span className="text-text-primary">{value}</span>
    </div>
  )
}
