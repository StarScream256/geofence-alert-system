import { useEffect, useRef } from 'react'
import L from 'leaflet'
import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import 'leaflet/dist/leaflet.css'
import type { GeofenceGeometry, Zone } from '../types'

type Props = {
  zones: Zone[]
  editable?: boolean
  onDraw?: (geometry: GeofenceGeometry) => void
  onGeometryChange?: (zoneId: string, geometry: GeofenceGeometry) => void
}

const zoneColors: Record<Zone['severity'], string> = {
  BAHAYA: '#ff8580',
  WASPADA: '#ffb84f',
  AMAN: '#48d5a3',
}

function polygonGeometry(layer: L.Polygon): GeofenceGeometry | null {
  const rings = layer.getLatLngs() as L.LatLng[][]
  const points = rings[0]
  if (!points || points.length < 3) return null

  const coordinates = points.map(
    ({ lat, lng }) => [lng, lat] as [longitude: number, latitude: number],
  )
  const first = coordinates[0]
  const last = coordinates[coordinates.length - 1]
  if (!first || !last) return null

  if (first[0] !== last[0] || first[1] !== last[1]) {
    coordinates.push([first[0], first[1]])
  }

  return { type: 'Polygon', coordinates: [coordinates] }
}

function polygonLatLngs(geometry: GeofenceGeometry): L.LatLngExpression[] {
  const ring = geometry.coordinates[0] ?? []
  const openRing =
    ring.length > 1 &&
    ring[0]?.[0] === ring[ring.length - 1]?.[0] &&
    ring[0]?.[1] === ring[ring.length - 1]?.[1]
      ? ring.slice(0, -1)
      : ring

  return openRing.map(
    ([longitude, latitude]) => [latitude, longitude] as L.LatLngTuple,
  )
}

export function LeafletGeofenceMap({
  zones,
  editable = false,
  onDraw,
  onGeometryChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const savedLayersRef = useRef<L.FeatureGroup | null>(null)
  const draftLayersRef = useRef<L.FeatureGroup | null>(null)
  const zoneIdsRef = useRef(new WeakMap<L.Layer, string>())
  const onDrawRef = useRef(onDraw)
  const onGeometryChangeRef = useRef(onGeometryChange)

  onDrawRef.current = onDraw
  onGeometryChangeRef.current = onGeometryChange

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: true,
    }).setView([-2.5489, 118.0149], 5)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)

    const savedLayers = L.featureGroup().addTo(map)
    const draftLayers = L.featureGroup().addTo(map)

    mapRef.current = map
    savedLayersRef.current = savedLayers
    draftLayersRef.current = draftLayers

    if (editable) {
      map.pm.addControls({
        position: 'topleft',
        drawPolygon: true,
        drawMarker: false,
        drawCircleMarker: false,
        drawPolyline: false,
        drawRectangle: false,
        drawText: false,
        drawCircle: false,
        editMode: true,
        dragMode: false,
        cutPolygon: false,
        removalMode: false,
        rotateMode: false,
        snappingOption: true,
      })
      map.pm.setGlobalOptions({ allowSelfIntersection: false })
      map.pm.setLang('id')

      map.on('pm:create', ({ layer }) => {
        if (!(layer instanceof L.Polygon)) return

        draftLayers.addLayer(layer)
        const geometry = polygonGeometry(layer)
        if (geometry) onDrawRef.current?.(geometry)
      })
    }

    return () => {
      map.remove()
      mapRef.current = null
      savedLayersRef.current = null
      draftLayersRef.current = null
    }
  }, [editable])

  useEffect(() => {
    const map = mapRef.current
    const savedLayers = savedLayersRef.current
    const draftLayers = draftLayersRef.current
    if (!map || !savedLayers || !draftLayers) return

    savedLayers.clearLayers()
    draftLayers.clearLayers()
    zoneIdsRef.current = new WeakMap<L.Layer, string>()

    const bounds = L.latLngBounds([])
    zones.forEach((zone) => {
      if (!zone.geometry) return

      const layer = L.polygon(polygonLatLngs(zone.geometry), {
        color: zoneColors[zone.severity],
        fillColor: zoneColors[zone.severity],
        fillOpacity: 0.18,
        weight: 2,
      })

      layer.bindTooltip(zone.name, { sticky: true })
      zoneIdsRef.current.set(layer, zone.id)
      if (editable) {
        layer.on('pm:update', () => {
          const geometry = polygonGeometry(layer)
          const zoneId = zoneIdsRef.current.get(layer)
          if (geometry && zoneId) onGeometryChangeRef.current?.(zoneId, geometry)
        })
      }

      savedLayers.addLayer(layer)
      bounds.extend(layer.getBounds())
    })

    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 })
    }
  }, [zones, editable])

  return (
    <div
      ref={containerRef}
      className={`leaflet-map ${editable ? 'leaflet-map-editable' : ''}`}
      aria-label={editable ? 'Peta OpenStreetMap untuk menggambar zona geofence' : 'Peta OpenStreetMap'}
    />
  )
}
