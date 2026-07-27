import type { StyleSpecification } from 'maplibre-gl'

export type BaseLayerId = 'satellite' | 'street' | 'hybrid'

export interface MapStyleOptions {
  /** Defaults to Esri World Imagery (free, no API key, ~z19 native resolution). */
  satelliteTileUrl?: string
  satelliteMaxZoom?: number
  satelliteAttribution?: string
}

const DEFAULT_SATELLITE_TILE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
const ESRI_LABELS_TILES = [
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
]
const LABELS_MAX_ZOOM = 16
const OSM_TILES = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png']
const OSM_MAX_ZOOM = 19

// The view is allowed to zoom in well past the imagery's native resolution —
// MapLibre overzooms (upscales the deepest tile it has) rather than
// stopping, which precise boundary placement needs.
export const MAP_MAX_ZOOM = 22

/**
 * Takes explicit config rather than reading env vars directly, since this
 * package is consumed by both a Vite app (import.meta.env) and a Next.js
 * app (process.env) — those aren't bundler-interchangeable, so each
 * consumer reads its own env vars and passes the values in. Mirrors
 * web/src/constants/map.ts's MAP_STYLE (same layer structure, same
 * visibility-toggle-not-style-swap approach) so both apps behave
 * identically for the same config.
 */
export function createMapStyle(options: MapStyleOptions = {}): StyleSpecification {
  const satelliteTileUrl = options.satelliteTileUrl ?? DEFAULT_SATELLITE_TILE_URL
  const satelliteMaxZoom = options.satelliteMaxZoom ?? 19
  const satelliteAttribution = options.satelliteAttribution ?? '© Esri'

  return {
    version: 8,
    glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
    sources: {
      'esri-imagery': {
        type: 'raster',
        tiles: [satelliteTileUrl],
        tileSize: 256,
        maxzoom: satelliteMaxZoom,
        attribution: satelliteAttribution,
      },
      osm: {
        type: 'raster',
        tiles: OSM_TILES,
        tileSize: 256,
        maxzoom: OSM_MAX_ZOOM,
        attribution: '© OpenStreetMap contributors',
      },
      'esri-labels': {
        type: 'raster',
        tiles: ESRI_LABELS_TILES,
        tileSize: 256,
        maxzoom: LABELS_MAX_ZOOM,
        attribution: '© Esri',
      },
    },
    layers: [
      {
        id: 'esri-imagery-layer',
        type: 'raster',
        source: 'esri-imagery',
        layout: { visibility: 'visible' },
        paint: { 'raster-fade-duration': 0 },
      },
      {
        id: 'osm-layer',
        type: 'raster',
        source: 'osm',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 0 },
      },
      {
        id: 'esri-labels-layer',
        type: 'raster',
        source: 'esri-labels',
        layout: { visibility: 'none' },
        paint: { 'raster-fade-duration': 0 },
      },
    ],
  }
}

export const BASE_LAYER_VISIBLE_LAYERS: Record<BaseLayerId, string[]> = {
  satellite: ['esri-imagery-layer'],
  street: ['osm-layer'],
  hybrid: ['esri-imagery-layer', 'esri-labels-layer'],
}

export const ALL_BASE_LAYER_IDS = ['esri-imagery-layer', 'osm-layer', 'esri-labels-layer']

export const BASE_LAYER_LABELS: Record<BaseLayerId, string> = {
  satellite: 'Satellite',
  street: 'Street',
  hybrid: 'Hybrid',
}
