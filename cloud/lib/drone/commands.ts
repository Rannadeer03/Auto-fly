import { supabase } from '@/lib/supabase/client'
import type { Enums, Json } from '@/lib/supabase/types'

export type CommandType = Enums<'command_type'>

/** Mirrors server/config.py's CLOUD_RELAY_ALLOWED_COMMAND_TYPES default —
 * kept in sync manually since one is Python, one is TS. Only affects which
 * buttons the UI offers over the relay path; the edge's own allowlist is
 * the actual enforcement (defense in depth, see docs/ARCHITECTURE.md §3/#6). */
export const RELAY_ALLOWED_COMMANDS: ReadonlySet<CommandType> = new Set(['rtl', 'pause', 'resume'])

interface ApiResponseShape {
  success: boolean
  message: string
}

/** No-body POST endpoints on the edge (server/api/commands.py). */
const COMMAND_ENDPOINTS: Record<string, string> = {
  arm: '/arm',
  disarm: '/disarm',
  start: '/start',
  pause: '/pause',
  resume: '/resume',
  rtl: '/rtl',
  land: '/land',
  emergency_stop: '/emergency_stop',
}

export async function sendLanCommand(lanUrl: string, type: CommandType): Promise<ApiResponseShape> {
  const endpoint = COMMAND_ENDPOINTS[type]
  if (!endpoint) throw new Error(`No LAN endpoint for command type '${type}'`)
  const response = await fetch(`${lanUrl.replace(/\/$/, '')}${endpoint}`, { method: 'POST' })
  const body = await response.json().catch(() => ({ success: false, message: 'Invalid response' }))
  if (!response.ok) throw new Error(body.message ?? `Command failed (${response.status})`)
  return body
}

export async function queueRelayCommand(
  droneId: string,
  type: CommandType,
  userId: string,
  params: Record<string, unknown> = {},
): Promise<void> {
  const { error } = await supabase
    .from('drone_commands')
    .insert({ drone_id: droneId, type, issued_by: userId, params: params as Json })
  if (error) throw error
}

export interface GridRequestBody {
  polygon: [number, number][] // [[lat, lon], ...] — note: opposite of the map's [lng,lat] convention
  altitude_m: number
  speed_ms: number
  side_overlap_pct?: number
  front_overlap_pct?: number
  mission_name?: string
}

export interface GridResponseBody {
  success: boolean
  message: string
  uploaded_to_drone: boolean
  verified: boolean
  mission_info?: { waypoint_count: number; distance_m?: number; estimated_duration_s?: number } | null
}

export async function generateLanMission(lanUrl: string, body: GridRequestBody): Promise<GridResponseBody> {
  const response = await fetch(`${lanUrl.replace(/\/$/, '')}/mission/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, upload: true }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new Error(data?.message ?? `Mission generation failed (${response.status})`)
  }
  return data
}

export interface LanTelemetry {
  connected: boolean
  armed: boolean
  flight_mode: string
  battery: { remaining_percent: number }
  gps: { fix_type: number; satellites_visible: number }
  position: { latitude: number; longitude: number; altitude_rel: number; ground_speed: number }
  mission: { current_waypoint: number; total_waypoints: number; progress_percent: number }
}

export async function fetchLanTelemetry(lanUrl: string): Promise<LanTelemetry> {
  const response = await fetch(`${lanUrl.replace(/\/$/, '')}/telemetry`)
  if (!response.ok) throw new Error(`Telemetry fetch failed (${response.status})`)
  return response.json()
}

// Mirrors server/models/manual_mission.py's ManualItemInput discriminated
// union — see server/api/missions.py's POST /mission/generate-manual.
export type ManualMissionItem =
  | { type: 'takeoff'; lat: number; lon: number; altitude_m: number }
  | { type: 'waypoint'; lat: number; lon: number; altitude_m: number }
  | { type: 'loiter'; lat: number; lon: number; altitude_m: number; hold_time_s: number }
  | { type: 'rtl' }
  | { type: 'land'; lat: number; lon: number }
  | { type: 'change_speed'; speed_ms: number }

export interface ManualMissionRequestBody {
  home: [number, number] // [lat, lon]
  items: ManualMissionItem[]
  speed_ms?: number
  mission_name?: string
}

export async function generateLanManualMission(
  lanUrl: string,
  body: ManualMissionRequestBody,
): Promise<GridResponseBody> {
  const response = await fetch(`${lanUrl.replace(/\/$/, '')}/mission/generate-manual`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, upload: true }),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new Error(data?.message ?? `Manual mission generation failed (${response.status})`)
  }
  return data
}
