export type LngLat = [number, number]

const M_PER_DEG_LAT = 111_320

/**
 * Polygon area in m^2 via the shoelace formula over a local equirectangular
 * projection centred on the polygon centroid — kept numerically identical to
 * web/src/utils/geo.ts's polygonAreaM2 (itself matched to
 * server/services/grid_planner.py's projection) so area readouts agree
 * everywhere a polygon boundary is drawn, across both apps.
 */
export function polygonAreaM2(coords: LngLat[]): number {
  if (coords.length < 3) return 0

  const lat0 = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180)

  const pts = coords.map(([lng, lat]) => [lng * mPerDegLon, lat * M_PER_DEG_LAT])

  let area = 0
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[(i + 1) % pts.length]
    area += x1 * y2 - x2 * y1
  }
  return Math.abs(area) / 2
}

export function m2ToHectares(m2: number): number {
  return m2 / 10_000
}

export function m2ToAcres(m2: number): number {
  return m2 / 4046.8564224
}

/** [lng, lat][] (map convention) -> [lat, lon][] (backend GridRequest convention). */
export function toBackendPolygon(coords: LngLat[]): [number, number][] {
  return coords.map(([lng, lat]) => [lat, lng])
}

/** Plain average of vertices — fine for the roughly-convex pond/field
 * shapes this app draws; not a true area-weighted centroid, doesn't need
 * to be for "which point do I fly to and hover over." */
export function polygonCentroid(coords: LngLat[]): LngLat {
  const lng = coords.reduce((sum, [lng]) => sum + lng, 0) / coords.length
  const lat = coords.reduce((sum, [, lat]) => sum + lat, 0) / coords.length
  return [lng, lat]
}

const EARTH_RADIUS_M = 6_371_000

/** Great-circle distance — used for route planning between points that may
 * be far enough apart (across a whole fish farm) that the local
 * equirectangular approximation polygonAreaM2 uses isn't as safe an
 * assumption. */
export function haversineDistanceM(a: LngLat, b: LngLat): number {
  const [lng1, lat1] = a
  const [lng2, lat2] = b
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const sinDLat = Math.sin(dLat / 2)
  const sinDLng = Math.sin(dLng / 2)
  const h =
    sinDLat * sinDLat + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * sinDLng * sinDLng
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h))
}
