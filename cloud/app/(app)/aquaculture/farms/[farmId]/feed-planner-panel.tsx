'use client'

import * as React from 'react'
import { toast } from 'sonner'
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
import { polygonCentroid, type LngLat } from '@dronai/map-kit'
import { supabase } from '@/lib/supabase/client'
import { useAuth } from '@/lib/auth/auth-provider'
import { exportToCsv } from '@/lib/export-csv'
import { pingDroneLan, type DroneConnection } from '@/lib/drone/connection'
import { fetchLanTelemetry, generateLanManualMission, type ManualMissionItem } from '@/lib/drone/commands'
import { planFeedRoute, HOVER_SECONDS_PER_POND, type FeedRoutePlan } from '@/lib/aquaculture/route-planner'
import { createFeedMission } from '@/lib/aquaculture/feed-missions'
import type { FishFarmRow, PondRow } from '@/lib/aquaculture/schema'
import type { Tables } from '@/lib/supabase/types'

type DroneRow = Tables<'drones'>
type FeedMissionRow = Tables<'feed_missions'>

export function FeedPlannerPanel({ farm, ponds }: { farm: FishFarmRow; ponds: PondRow[] }) {
  const { user } = useAuth()
  const [selectedPondIds, setSelectedPondIds] = React.useState<Set<string>>(new Set())
  const [plan, setPlan] = React.useState<FeedRoutePlan | null>(null)
  const [drones, setDrones] = React.useState<DroneRow[]>([])
  const [selectedDroneId, setSelectedDroneId] = React.useState<string>('')
  const [connection, setConnection] = React.useState<DroneConnection>('checking')
  const [missions, setMissions] = React.useState<FeedMissionRow[]>([])
  const [saving, setSaving] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)

  const selectedDrone = drones.find((d) => d.id === selectedDroneId) ?? null

  React.useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('drones')
        .select('*')
        .eq('organization_id', farm.organization_id)
        .eq('product', 'aquaculture')
      setDrones(data ?? [])
      if (data && data.length > 0) setSelectedDroneId((prev) => prev || data[0].id)
    }
    void load()
  }, [farm.organization_id])

  React.useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('feed_missions')
        .select('*')
        .eq('fish_farm_id', farm.id)
        .order('created_at', { ascending: false })
        .limit(20)
      setMissions(data ?? [])
    }
    void load()

    const channel = supabase
      .channel(`feed-missions-${farm.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'feed_missions', filter: `fish_farm_id=eq.${farm.id}` },
        () => void load(),
      )
      .subscribe()
    return () => void supabase.removeChannel(channel)
  }, [farm.id])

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

  function togglePond(pondId: string) {
    setSelectedPondIds((prev) => {
      const next = new Set(prev)
      if (next.has(pondId)) next.delete(pondId)
      else next.add(pondId)
      return next
    })
    setPlan(null)
  }

  function onPlanRoute() {
    const selected = ponds.filter((p) => selectedPondIds.has(p.id))
    if (selected.length === 0) {
      toast.error('Select at least one pond')
      return
    }
    const home: LngLat =
      farm.location_lat !== null && farm.location_lng !== null
        ? [farm.location_lng, farm.location_lat]
        : polygonCentroid(selected[0].polygon as unknown as LngLat[])
    const result = planFeedRoute(
      home,
      selected.map((p) => ({
        id: p.id,
        centroid: polygonCentroid(p.polygon as unknown as LngLat[]),
        expectedFeedKg: p.expected_feed_quantity_kg,
      })),
    )
    setPlan(result)
  }

  async function onSavePlan() {
    if (!plan || !user) return
    setSaving(true)
    try {
      await createFeedMission({
        fishFarmId: farm.id,
        pondIds: [...selectedPondIds],
        plan,
        droneId: null,
        createdBy: user.id,
      })
      toast.success('Feed mission plan saved')
    } catch {
      toast.error('Could not save plan')
    } finally {
      setSaving(false)
    }
  }

  async function onGenerateAndUpload() {
    if (!plan || !user || !selectedDrone?.lan_url || connection !== 'lan-direct') return
    setUploading(true)
    try {
      const telemetry = await fetchLanTelemetry(selectedDrone.lan_url)
      const home: [number, number] = [telemetry.position.latitude, telemetry.position.longitude]
      const maxAltitude = Math.max(
        ...plan.orderedPondIds.map(
          (id) => ponds.find((p) => p.id === id)?.max_flight_height_m ?? 15,
        ),
      )

      const items: ManualMissionItem[] = [
        { type: 'takeoff', lat: home[0], lon: home[1], altitude_m: maxAltitude },
      ]
      for (const pondId of plan.orderedPondIds) {
        const pond = ponds.find((p) => p.id === pondId)
        if (!pond) continue
        const [lng, lat] = polygonCentroid(pond.polygon as unknown as LngLat[])
        items.push({ type: 'waypoint', lat, lon: lng, altitude_m: pond.max_flight_height_m })
        // Hover only — this is where a feed-dispense trigger goes once
        // that hardware exists (see docs/ARCHITECTURE.md Risk #5). The
        // flight path itself (fly here, hover) is real today.
        items.push({
          type: 'loiter',
          lat,
          lon: lng,
          altitude_m: pond.max_flight_height_m,
          hold_time_s: HOVER_SECONDS_PER_POND,
        })
      }
      items.push({ type: 'rtl' })

      const result = await generateLanManualMission(selectedDrone.lan_url, {
        home,
        items,
        mission_name: `${farm.name}-feed-mission`,
      })
      toast.success(result.message || 'Feed mission uploaded')

      await createFeedMission({
        fishFarmId: farm.id,
        pondIds: [...selectedPondIds],
        plan,
        droneId: selectedDrone.id,
        createdBy: user.id,
        status: 'uploaded',
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not generate/upload feed mission')
    } finally {
      setUploading(false)
    }
  }

  return (
    <Panel>
      <PanelHeader>
        <PanelTitle>Feed planner</PanelTitle>
      </PanelHeader>
      <PanelBody className="flex flex-col gap-4">
        <p className="text-xs text-text-tertiary">
          Flight path only — hovers over each pond in optimized order. Actual feed dispensing
          needs dispenser hardware, not yet integrated.
        </p>

        {ponds.length === 0 ? (
          <p className="text-sm text-text-secondary">Add ponds first.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {ponds.map((pond) => (
                <label
                  key={pond.id}
                  className="flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedPondIds.has(pond.id)}
                    onChange={() => togglePond(pond.id)}
                  />
                  Pond {pond.number}
                </label>
              ))}
            </div>

            <Button variant="accent" onClick={onPlanRoute} className="self-start">
              Plan route
            </Button>

            {plan && (
              <div className="grid grid-cols-2 gap-2 rounded-[var(--radius-control)] border border-border bg-surface-2 p-3 text-xs sm:grid-cols-4">
                <Stat label="Ponds" value={String(plan.orderedPondIds.length)} />
                <Stat label="Feed" value={`${plan.totalFeedKg.toFixed(1)} kg`} />
                <Stat label="Distance" value={`${(plan.totalDistanceM / 1000).toFixed(2)} km`} />
                <Stat label="Est. duration" value={`${Math.round(plan.estimatedDurationS / 60)} min`} />
                <Stat label="Est. battery" value={`${plan.estimatedBatteryPercent.toFixed(0)}%`} />
              </div>
            )}

            {plan && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={saving} onClick={onSavePlan}>
                  {saving ? 'Saving…' : 'Save plan'}
                </Button>

                {drones.length > 0 && (
                  <>
                    <Select value={selectedDroneId} onValueChange={setSelectedDroneId}>
                      <SelectTrigger className="w-48">
                        <SelectValue placeholder="Select a drone" />
                      </SelectTrigger>
                      <SelectContent>
                        {drones.map((drone) => (
                          <SelectItem key={drone.id} value={drone.id}>
                            {drone.drone_code}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <ConnectionBadge connection={connection} />
                    <Button
                      variant="accent"
                      disabled={uploading || connection !== 'lan-direct'}
                      onClick={onGenerateAndUpload}
                    >
                      {uploading ? 'Uploading…' : 'Generate & upload flight'}
                    </Button>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {missions.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-border pt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Recent feed missions
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  exportToCsv(
                    `${farm.name}-feed-missions`,
                    missions.map(({ id, pond_ids, route_pond_ids, ...rest }) => ({
                      feedMissionId: id,
                      pondCount: route_pond_ids.length,
                      ...rest,
                    })),
                  )
                }
              >
                Export CSV
              </Button>
            </div>
            {missions.map((mission) => (
              <div key={mission.id} className="flex items-center justify-between text-xs text-text-secondary">
                <span>
                  {mission.route_pond_ids.length} ponds · {mission.total_feed_kg.toFixed(1)} kg ·{' '}
                  {new Date(mission.created_at).toLocaleString()}
                </span>
                <Badge variant={mission.status === 'uploaded' ? 'success' : 'neutral'}>{mission.status}</Badge>
              </div>
            ))}
          </div>
        )}
      </PanelBody>
    </Panel>
  )
}

function ConnectionBadge({ connection }: { connection: DroneConnection }) {
  if (connection === 'checking') return <Badge variant="neutral">Checking…</Badge>
  if (connection === 'lan-direct') return <Badge variant="success">LAN-direct</Badge>
  return <Badge variant="warning">Offline</Badge>
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-text-tertiary">{label}</span>
      <span className="text-text-primary">{value}</span>
    </div>
  )
}
