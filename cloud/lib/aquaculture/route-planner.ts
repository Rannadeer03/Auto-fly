import { haversineDistanceM, type LngLat } from '@dronai/map-kit'

export interface FeedRoutePondInput {
  id: string
  centroid: LngLat
  expectedFeedKg: number
}

export interface FeedRoutePlan {
  orderedPondIds: string[]
  totalDistanceM: number
  totalFeedKg: number
  estimatedDurationS: number
  estimatedBatteryPercent: number
}

const HOVER_SECONDS_PER_POND = 15
const CRUISE_SPEED_MS = 5

// Rough heuristic, not a per-drone spec — no battery-capacity data exists
// per drone yet (Risk #5: feed-dispenser hardware, and the battery/current
// draw that would go with it, is unspecified). Modeled on a typical small
// multirotor's ~18 minute full-battery flight time; treat this as a ballpark
// planning number, not a guarantee, until real per-drone capacity exists.
const FULL_BATTERY_FLIGHT_SECONDS = 18 * 60

/**
 * Nearest-neighbor visitation order from a home point across selected ponds
 * — a TSP solver would be overkill for the pond counts this product deals
 * with (spec examples top out around 25 ponds per farm); greedy
 * nearest-neighbor is the same class of heuristic DroneDeploy/Pix4D-style
 * planners use for this kind of small routing problem.
 */
export function planFeedRoute(home: LngLat, ponds: FeedRoutePondInput[]): FeedRoutePlan {
  const remaining = [...ponds]
  const orderedPondIds: string[] = []
  let totalDistanceM = 0
  let cursor = home

  while (remaining.length > 0) {
    let nearestIndex = 0
    let nearestDistance = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const distance = haversineDistanceM(cursor, remaining[i].centroid)
      if (distance < nearestDistance) {
        nearestDistance = distance
        nearestIndex = i
      }
    }
    const [next] = remaining.splice(nearestIndex, 1)
    orderedPondIds.push(next.id)
    totalDistanceM += nearestDistance
    cursor = next.centroid
  }

  // Return leg back to home.
  totalDistanceM += haversineDistanceM(cursor, home)

  const flightSeconds = totalDistanceM / CRUISE_SPEED_MS
  const hoverSeconds = ponds.length * HOVER_SECONDS_PER_POND
  const estimatedDurationS = flightSeconds + hoverSeconds

  return {
    orderedPondIds,
    totalDistanceM,
    totalFeedKg: ponds.reduce((sum, p) => sum + p.expectedFeedKg, 0),
    estimatedDurationS,
    estimatedBatteryPercent: Math.min(100, (estimatedDurationS / FULL_BATTERY_FLIGHT_SECONDS) * 100),
  }
}

export { HOVER_SECONDS_PER_POND }
