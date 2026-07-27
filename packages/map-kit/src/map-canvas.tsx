'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { MapContext } from './map-context'
import { createMapStyle, MAP_MAX_ZOOM, type MapStyleOptions } from './map-style'

export interface MapCanvasProps {
  children?: ReactNode
  className?: string
  center?: [number, number]
  zoom?: number
  styleOptions?: MapStyleOptions
}

/**
 * Owns a single MapLibre GL instance for the lifetime of the mounting
 * component. Modeled on web/src/features/map/components/mission-map.tsx
 * (same ResizeObserver/error-handling/overzoom tuning), generalized to a
 * plain boundary-editing canvas — no drone markers, waypoint overlays, or
 * mission-specific docked-panel assumptions, since this is shared between
 * Agriculture fields and Aquaculture ponds, neither of which is a live
 * mission view.
 */
export function MapCanvas({ children, className, center, zoom, styleOptions }: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const [map, setMap] = useState<maplibregl.Map | null>(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const instance = new maplibregl.Map({
      container: containerRef.current,
      style: createMapStyle(styleOptions),
      center: center ?? [77.5946, 12.9716],
      zoom: zoom ?? 17,
      maxZoom: MAP_MAX_ZOOM,
      pitchWithRotate: false,
      dragRotate: false,
      touchPitch: false,
      attributionControl: { compact: true },
      fadeDuration: 0,
      maxTileCacheSize: 200,
    })

    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    instance.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'top-left')

    instance.on('load', () => {
      mapRef.current = instance
      setMap(instance)
    })

    // A single tile failure (no imagery at this zoom, a flaky network) must
    // never take down the whole map — log and move on.
    instance.on('error', (e) => {
      console.warn('Map error (tile or style issue, non-fatal):', e.error?.message ?? e)
    })

    // MapLibre only measures its container on construction and window
    // 'resize' — a layout resize that isn't a window resize (panel
    // collapse, CSS settling) would otherwise leave the canvas stuck at a
    // stale size.
    const resizeObserver = new ResizeObserver(() => instance.resize())
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      instance.remove()
      mapRef.current = null
      setMap(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className={className ?? 'relative h-full w-full'}>
      {/* MapLibre owns this div's DOM imperatively — React must never render
          children into the same node. Position is inline for the same
          specificity-tie reason as mission-map.tsx: maplibre-gl.css sets
          `.maplibregl-map { position: relative }` at equal specificity to
          any Tailwind `.absolute`/`.relative` utility class. */}
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      <MapContext.Provider value={map}>
        {map && <div className="pointer-events-none absolute inset-0 z-10">{children}</div>}
      </MapContext.Provider>
    </div>
  )
}
