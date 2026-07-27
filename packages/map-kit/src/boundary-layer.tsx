'use client'

import { useEffect } from 'react'
import type { GeoJSONSource } from 'maplibre-gl'
import type { Feature, Polygon } from 'geojson'
import { useMapInstance } from './map-context'
import type { LngLat } from './geo'

export interface BoundaryLayerProps {
  polygon: LngLat[]
  fitBounds?: boolean
}

/** Read-only polygon boundary display (fill + outline) — for viewing an
 * already-saved field/pond boundary, as opposed to PolygonDrawTool's
 * editable rectangle/polygon/select toolbar. */
export function BoundaryLayer({ polygon, fitBounds = true }: BoundaryLayerProps) {
  const map = useMapInstance()

  useEffect(() => {
    if (!map || polygon.length < 3) return

    const sourceId = 'boundary-layer-source'
    const closedRing = [...polygon, polygon[0]]
    const geojson: Feature<Polygon> = {
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [closedRing] },
    }

    if (map.getSource(sourceId)) {
      ;(map.getSource(sourceId) as GeoJSONSource).setData(geojson)
    } else {
      map.addSource(sourceId, { type: 'geojson', data: geojson })
      map.addLayer({
        id: 'boundary-layer-fill',
        type: 'fill',
        source: sourceId,
        paint: { 'fill-color': '#22c55e', 'fill-opacity': 0.15 },
      })
      map.addLayer({
        id: 'boundary-layer-line',
        type: 'line',
        source: sourceId,
        paint: { 'line-color': '#22c55e', 'line-width': 2 },
      })
    }

    if (fitBounds) {
      const lngs = polygon.map(([lng]) => lng)
      const lats = polygon.map(([, lat]) => lat)
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: 40, duration: 0 },
      )
    }

    return () => {
      if (map.getLayer('boundary-layer-fill')) map.removeLayer('boundary-layer-fill')
      if (map.getLayer('boundary-layer-line')) map.removeLayer('boundary-layer-line')
      if (map.getSource(sourceId)) map.removeSource(sourceId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, JSON.stringify(polygon)])

  return null
}
