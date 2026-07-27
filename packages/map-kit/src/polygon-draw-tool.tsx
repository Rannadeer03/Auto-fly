'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TerraDraw, TerraDrawPolygonMode, TerraDrawRectangleMode, TerraDrawSelectMode } from 'terra-draw'
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter'
import type { Polygon } from 'geojson'
import { Pentagon, RectangleHorizontal, MousePointer2, Trash2 } from 'lucide-react'
import { useMapInstance } from './map-context'
import type { LngLat } from './geo'

// terra-draw defines FeatureId (string | number) in an internal module not
// re-exported from the package root — mirrored here rather than reaching
// into dist/store/store, same as web/'s farm-draw-tool.tsx.
type FeatureId = string | number

function ringToLngLat(polygon: Polygon): LngLat[] {
  const ring = polygon.coordinates[0]
  // GeoJSON closes the ring (first point repeated at the end) — the
  // returned polygon (and polygonAreaM2 in ./geo) doesn't need the closure.
  const open = ring.length > 1 ? ring.slice(0, -1) : ring
  return open.map(([lng, lat]) => [lng, lat] as LngLat)
}

type DrawTool = 'select' | 'rectangle' | 'polygon'

export interface PolygonDrawToolProps {
  /** Current boundary, or null if none drawn yet — this is a controlled component. */
  value: LngLat[] | null
  onChange: (polygon: LngLat[] | null) => void
}

/**
 * Single-boundary drawing (rectangle or freeform polygon) — a product-agnostic
 * version of web/src/features/map/components/farm-draw-tool.tsx: that
 * component writes straight into the Agriculture mission-draft Zustand
 * store, which doesn't exist in cloud/ and shouldn't — this one is a plain
 * controlled component so both a Field editor (Agriculture) and a Pond
 * editor (Aquaculture) can use it standalone.
 */
export function PolygonDrawTool({ value, onChange }: PolygonDrawToolProps) {
  const map = useMapInstance()
  const drawRef = useRef<TerraDraw | null>(null)
  const featureIdRef = useRef<FeatureId | null>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const [tool, setTool] = useState<DrawTool>('select')

  useEffect(() => {
    if (!map) return

    const draw = new TerraDraw({
      adapter: new TerraDrawMapLibreGLAdapter({ map }),
      modes: [
        new TerraDrawRectangleMode(),
        new TerraDrawPolygonMode(),
        new TerraDrawSelectMode({
          flags: {
            polygon: {
              feature: { draggable: true, coordinates: { midpoints: true, draggable: true } },
            },
            rectangle: {
              feature: { draggable: true, coordinates: { draggable: true } },
            },
          },
        }),
      ],
    })

    draw.start()
    draw.setMode('select')
    drawRef.current = draw

    const replaceFeature = (id: FeatureId) => {
      const previous = featureIdRef.current
      if (previous !== null && previous !== id && draw.hasFeature(previous)) {
        draw.removeFeatures([previous])
      }
      featureIdRef.current = id
    }

    const syncFromFeature = (id: FeatureId) => {
      const feature = draw.getSnapshotFeature(id)
      if (feature && feature.geometry.type === 'Polygon') {
        onChangeRef.current(ringToLngLat(feature.geometry))
      }
    }

    draw.on('finish', (id) => {
      replaceFeature(id)
      syncFromFeature(id)
      draw.setMode('select')
      setTool('select')
    })

    draw.on('change', (ids, type) => {
      if (type === 'delete' && featureIdRef.current !== null) {
        if (!draw.hasFeature(featureIdRef.current)) {
          featureIdRef.current = null
          onChangeRef.current(null)
        }
        return
      }
      if (featureIdRef.current !== null && ids.includes(featureIdRef.current)) {
        syncFromFeature(featureIdRef.current)
      }
    })

    return () => {
      draw.stop()
      drawRef.current = null
      featureIdRef.current = null
    }
  }, [map])

  // Seed an existing boundary (e.g. editing an already-saved field/pond)
  // once, when the draw instance first becomes ready with no feature yet.
  useEffect(() => {
    const draw = drawRef.current
    if (!draw || !value || value.length < 3 || featureIdRef.current !== null) return
    const closedRing = [...value, value[0]]
    const [feature] = draw.addFeatures([
      { type: 'Feature', geometry: { type: 'Polygon', coordinates: [closedRing] }, properties: {} },
    ])
    if (feature?.id !== undefined) featureIdRef.current = feature.id
  }, [value])

  const selectTool = (next: DrawTool) => {
    drawRef.current?.setMode(next)
    setTool(next)
  }

  const clear = () => {
    drawRef.current?.clear()
    featureIdRef.current = null
    onChange(null)
    drawRef.current?.setMode('select')
    setTool('select')
  }

  return (
    <div className="glass-panel flex items-center gap-0.5 rounded-[var(--radius-control)] p-1">
      <ToolButton
        active={tool === 'rectangle'}
        onClick={() => selectTool('rectangle')}
        label="Draw rectangle"
        icon={<RectangleHorizontal className="h-4 w-4" />}
      />
      <ToolButton
        active={tool === 'polygon'}
        onClick={() => selectTool('polygon')}
        label="Draw polygon"
        icon={<Pentagon className="h-4 w-4" />}
      />
      <ToolButton
        active={tool === 'select'}
        onClick={() => selectTool('select')}
        label="Select / edit boundary"
        icon={<MousePointer2 className="h-4 w-4" />}
      />
      <div className="mx-0.5 h-5 w-px bg-border" />
      <ToolButton onClick={clear} label="Clear boundary" icon={<Trash2 className="h-4 w-4" />} />
    </div>
  )
}

function ToolButton({
  active,
  onClick,
  label,
  icon,
}: {
  active?: boolean
  onClick: () => void
  label: string
  icon: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      type="button"
      className={`flex h-8 w-8 items-center justify-center rounded-[6px] transition-colors ${
        active
          ? 'bg-accent-500 text-canvas'
          : 'text-text-secondary hover:bg-surface-3 hover:text-text-primary'
      }`}
    >
      {icon}
    </button>
  )
}
