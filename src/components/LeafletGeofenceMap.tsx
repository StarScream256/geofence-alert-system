import { useEffect, useRef } from 'react'
import L from 'leaflet'
import '@geoman-io/leaflet-geoman-free'
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css'
import 'leaflet/dist/leaflet.css'
import type {
  CurrentPosition,
  GeofenceGeometry,
  Position,
  SafetyEvent,
  Zone,
} from '../types'


export type SelectedMapPosition = {
  latitude: number
  longitude: number
}

export type EscapeRouteOverlay = {
  from: Position
  to: Position
  distanceMeters: number
  compassDirection: string
  bearingDegrees: number
  alertLevel: 'DANGER' | 'WARNING' | 'SAFE'
}

type Props = {
  zones: Zone[]
  positions?: CurrentPosition[]
  events?: SafetyEvent[]
  escapeRoute?: EscapeRouteOverlay | null
  editable?: boolean
  focusZone?: { id: string; request: number } | null
  focusPosition?: { latitude: number; longitude: number; request: number } | null
  onZoneClick?: (zoneId: string) => void
  onDraw?: (geometry: GeofenceGeometry) => void
  onGeometryChange?: (zoneId: string, geometry: GeofenceGeometry) => void
  
  selectPosition?: boolean
  selectedPosition?: SelectedMapPosition | null
  onPositionSelect?: (position: SelectedMapPosition) => void
  style?: React.CSSProperties
}

function positionFromCoordinates(coordinates: number[]): Position {
  const longitude = coordinates[0]
  const latitude = coordinates[1]
  if (longitude === undefined || latitude === undefined) {
    throw new Error('Leaflet mengembalikan koordinat yang tidak lengkap.')
  }
  return [longitude, latitude]
}

function polygonGeometry(layer: L.Polygon): GeofenceGeometry | null {
  const geometry = layer.toGeoJSON().geometry
  if (geometry.type === 'Polygon') {
    return {
      type: 'Polygon',
      coordinates: geometry.coordinates.map((ring) =>
        ring.map(positionFromCoordinates),
      ),
    }
  }

  if (geometry.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geometry.coordinates.map((polygon) =>
        polygon.map((ring) =>
          ring.map(positionFromCoordinates),
        ),
      ),
    }
  }

  return null
}

function toLatLngRing(ring: Position[]): L.LatLngExpression[] {
  const closed =
    ring.length > 1 &&
    ring[0]?.[0] === ring[ring.length - 1]?.[0] &&
    ring[0]?.[1] === ring[ring.length - 1]?.[1]
      ? ring.slice(0, -1)
      : ring

  return closed.map(([longitude, latitude]) => [latitude, longitude] as L.LatLngTuple)
}

function polygonLatLngs(
  geometry: GeofenceGeometry,
): L.LatLngExpression[] | L.LatLngExpression[][] | L.LatLngExpression[][][] {
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.map(toLatLngRing)
  }

  return geometry.coordinates.map((polygon) => polygon.map(toLatLngRing))
}

function zoneStyle(zone: Zone): L.PathOptions {
  const severity = zone.severity?.toUpperCase()
  const kind = zone.kind.toUpperCase()
  const color =
    severity === 'BAHAYA' || severity === 'DANGER' || severity === 'HIGH'
      ? '#a4c5ff'
      : severity === 'WASPADA' || severity === 'WARNING' || severity === 'MEDIUM'
        ? '#7898bc'
        : kind === 'SITE' || kind === 'MUSTER' || kind === 'REST'
          ? '#526c87'
          : '#c1d4e8'

  return {
    color,
    fillColor: color,
    fillOpacity: zone.status === 'ACTIVE' ? 0.18 : 0.06,
    weight: kind === 'SITE' ? 3 : 2,
    dashArray: zone.status === 'DRAFT' || zone.status === 'ARCHIVED' ? '6 5' : undefined,
  }
}

function eventColor(type: string): string {
  const normalized = type.toUpperCase()
  if (normalized.includes('DANGER')) return '#a4c5ff'
  if (normalized.includes('WARNING')) return '#7898bc'
  return '#526c87'
}

function positionColor(level?: CurrentPosition['alertLevel']): string {
  if (level === 'DANGER') return '#ff8580'
  if (level === 'WARNING') return '#ffb84f'
  if (level === 'SAFE') return '#48d5a3'
  return '#7898bc'
}

function focusPolygon(map: L.Map, layer: L.Polygon) {
  map.flyToBounds(layer.getBounds(), { padding: [40, 40], maxZoom: 18 })
}

export function LeafletGeofenceMap({
  zones,
  positions = [],
  events = [],
  escapeRoute = null,
  editable = false,
  focusZone = null,
  focusPosition = null,
  onZoneClick,
  onDraw,
  onGeometryChange,

  selectPosition = false,
  selectedPosition = null,
  onPositionSelect,
  style
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const savedLayersRef = useRef<L.FeatureGroup | null>(null)
  const draftLayersRef = useRef<L.FeatureGroup | null>(null)
  const liveLayersRef = useRef<L.FeatureGroup | null>(null)
  const zoneIdsRef = useRef(new WeakMap<L.Layer, string>())
  const didInitialFitRef = useRef(false)
  const onDrawRef = useRef(onDraw)
  const onGeometryChangeRef = useRef(onGeometryChange)
  const onPositionSelectRef = useRef(onPositionSelect)
  const onZoneClickRef = useRef(onZoneClick)
  const selectedMarkerRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    onPositionSelectRef.current = onPositionSelect
    onDrawRef.current = onDraw
    onGeometryChangeRef.current = onGeometryChange
    onZoneClickRef.current = onZoneClick
  })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = L.map(container, {
      zoomControl: true,
      attributionControl: true,
    }).setView([0, 0], 2)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)

    if (selectPosition) {
      map.on('click', (event: L.LeafletMouseEvent) => {
        onPositionSelectRef.current?.({
          latitude: event.latlng.lat,
          longitude: event.latlng.lng,
        })
      })
    }

    const savedLayers = L.featureGroup().addTo(map)
    const draftLayers = L.featureGroup().addTo(map)
    const liveLayers = L.featureGroup().addTo(map)

    mapRef.current = map
    savedLayersRef.current = savedLayers
    draftLayersRef.current = draftLayers
    liveLayersRef.current = liveLayers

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
      liveLayersRef.current = null
      didInitialFitRef.current = false
    }
  }, [editable, selectPosition])

  useEffect(() => {
    const map = mapRef.current
    const savedLayers = savedLayersRef.current
    const draftLayers = draftLayersRef.current
    const liveLayers = liveLayersRef.current
    if (!map || !savedLayers || !draftLayers || !liveLayers) return

    savedLayers.clearLayers()
    draftLayers.clearLayers()
    liveLayers.clearLayers()
    zoneIdsRef.current = new WeakMap<L.Layer, string>()

    const bounds = L.latLngBounds([])
    zones.forEach((zone) => {
      const layer = L.polygon(polygonLatLngs(zone.geometry), zoneStyle(zone))
      layer.bindTooltip(`${zone.kind} · ${zone.id}`, { sticky: true })
      layer.on('click', () => {
        focusPolygon(map, layer)
        onZoneClickRef.current?.(zone.id)
      })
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

    positions.forEach((position) => {
      const [longitude, latitude] = position.geometry.coordinates
      const fillColor = positionColor(position.alertLevel)
      const halo = L.circleMarker([latitude, longitude], {
        radius: 13,
        color: fillColor,
        weight: 1.5,
        opacity: 0.65,
        fillColor,
        fillOpacity: 0.22,
        interactive: false,
      })
      const zoneSummary =
        position.zoneLabels && position.zoneLabels.length > 0
          ? ` · Zona: ${position.zoneLabels.join(', ')}`
          : ' · Di luar zona'
      const batterySummary =
        position.battery !== null ? ` · Baterai ${position.battery}%` : ''
      const marker = L.circleMarker([latitude, longitude], {
        radius: 8,
        color: '#07121d',
        weight: 2.5,
        fillColor,
        fillOpacity: 1,
      }).bindTooltip(
        `${position.fullName} (${position.deviceId})${batterySummary} · ±${Math.round(position.accuracy)} m${zoneSummary}`,
        { direction: 'top' },
      )
      liveLayers.addLayer(halo)
      liveLayers.addLayer(marker)
      bounds.extend([latitude, longitude])
    })

    events.forEach((event) => {
      if (!event.geometry || event.type === 'CHECK_IN' || event.type === 'CHECK_OUT') return
      const [longitude, latitude] = event.geometry.coordinates
      const marker = L.circleMarker([latitude, longitude], {
        radius: 5,
        color: eventColor(event.type),
        weight: 1,
        fillColor: eventColor(event.type),
        fillOpacity: 0.85,
      }).bindTooltip(`${event.type} · ${event.zoneId ?? event.deviceId}`, { direction: 'top' })
      liveLayers.addLayer(marker)
      bounds.extend([latitude, longitude])
    })

    if (escapeRoute) {
      const [fromLng, fromLat] = escapeRoute.from
      const [toLng, toLat] = escapeRoute.to
      const routeColor =
        escapeRoute.alertLevel === 'DANGER' ? '#ef4444' : '#f59e0b'

      const line = L.polyline(
        [
          [fromLat, fromLng],
          [toLat, toLng],
        ],
        {
          color: routeColor,
          weight: 4,
          dashArray: '8 6',
          opacity: 0.95,
        },
      )

      const exitHalo = L.circleMarker([toLat, toLng], {
        radius: 12,
        color: '#22c55e',
        weight: 2,
        fillColor: '#22c55e',
        fillOpacity: 0.22,
        interactive: false,
      })

      const exitTarget = L.circleMarker([toLat, toLng], {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#16a34a',
        fillOpacity: 1,
      }).bindTooltip(
        `Batas keluar terdekat · ${Math.round(escapeRoute.distanceMeters)} m · ${escapeRoute.compassDirection} (${Math.round(escapeRoute.bearingDegrees)}°)`,
        { permanent: true, direction: 'top', offset: [0, -8] },
      )

      liveLayers.addLayer(line)
      liveLayers.addLayer(exitHalo)
      liveLayers.addLayer(exitTarget)
      bounds.extend([fromLat, fromLng])
      bounds.extend([toLat, toLng])
    }

    if (!didInitialFitRef.current && bounds.isValid()) {
      map.invalidateSize({ pan: false })
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 16 })
      didInitialFitRef.current = true
    }
  }, [zones, positions, events, escapeRoute, editable])

  useEffect(() => {
    const map = mapRef.current
    const savedLayers = savedLayersRef.current
    if (!map || !savedLayers || !focusZone) return

    savedLayers.eachLayer((layer) => {
      if (layer instanceof L.Polygon && zoneIdsRef.current.get(layer) === focusZone.id) {
        focusPolygon(map, layer)
      }
    })
  }, [focusZone, zones])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !focusPosition) return

    map.flyTo([focusPosition.latitude, focusPosition.longitude], 17, {
      duration: 0.6,
    })
  }, [focusPosition])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove()
      selectedMarkerRef.current = null
    }

    if (!selectedPosition) return

    const marker = L.marker(
      [selectedPosition.latitude, selectedPosition.longitude],
      {
        draggable: selectPosition,
      },
    ).addTo(map)

    marker.bindTooltip('Virtual Device', {
      direction: 'top',
    })

    marker.on('dragend', () => {
      const position = marker.getLatLng()

      onPositionSelectRef.current?.({
        latitude: position.lat,
        longitude: position.lng,
      })
    })

    selectedMarkerRef.current = marker

    return () => {
      marker.remove()
      selectedMarkerRef.current = null
    }
  }, [selectedPosition, selectPosition])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(() => {
      mapRef.current?.invalidateSize({ pan: false })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={containerRef}
      style={style}
      className={`leaflet-map ${editable ? 'leaflet-map-editable' : ''}`}
      aria-label={editable ? 'Peta OpenStreetMap untuk menggambar zona geofence' : 'Peta OpenStreetMap'}
    />
  )
}
