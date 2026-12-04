import type { GeofenceGeometry, Position, Zone } from '../types'

export type ZoneAlertLevel = 'DANGER' | 'WARNING' | 'SAFE'

function isPointOnSegment(point: Position, start: Position, end: Position): boolean {
  const [px, py] = point
  const [x1, y1] = start
  const [x2, y2] = end

  const cross = (py - y1) * (x2 - x1) - (px - x1) * (y2 - y1)
  if (Math.abs(cross) > 1e-10) return false

  const dot = (px - x1) * (px - x2) + (py - y1) * (py - y2)
  return dot <= 1e-10
}

function isPointInRing(point: Position, ring: Position[]): boolean {
  const [px, py] = point
  let inside = false

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const start = ring[j]
    const end = ring[i]
    if (!start || !end) continue

    if (isPointOnSegment(point, start, end)) return true

    const [xi, yi] = end
    const [xj, yj] = start

    const intersects =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi) + xi

    if (intersects) inside = !inside
  }

  return inside
}

function isPointInPolygonRings(point: Position, rings: Position[][]): boolean {
  if (rings.length === 0) return false
  const [outerRing, ...holes] = rings
  if (!outerRing || !isPointInRing(point, outerRing)) return false

  for (const hole of holes) {
    if (isPointInRing(point, hole)) return false
  }

  return true
}

export function isPointInGeometry(
  point: Position,
  geometry: GeofenceGeometry,
): boolean {
  if (geometry.type === 'Polygon') {
    return isPointInPolygonRings(point, geometry.coordinates)
  }

  return geometry.coordinates.some((polygon) =>
    isPointInPolygonRings(point, polygon),
  )
}

export function getZoneAlertLevel(zone: Zone): ZoneAlertLevel {
  const severity = zone.severity?.toUpperCase() ?? ''
  const kind = zone.kind.toUpperCase()

  if (severity === 'DANGER' || severity === 'BAHAYA' || severity === 'HIGH') {
    return 'DANGER'
  }

  if (
    severity === 'WARNING' ||
    severity === 'WASPADA' ||
    severity === 'MEDIUM' ||
    severity === 'AWAS'
  ) {
    return 'WARNING'
  }

  if (kind === 'SITE' || kind === 'MUSTER' || kind === 'REST') {
    return 'SAFE'
  }

  return 'WARNING'
}

export function findZonesContainingPoint(
  point: Position,
  zones: Zone[],
): Zone[] {
  return zones.filter((zone) => isPointInGeometry(point, zone.geometry))
}

export function getHighestAlertLevel(zones: Zone[]): ZoneAlertLevel {
  if (zones.some((zone) => getZoneAlertLevel(zone) === 'DANGER')) {
    return 'DANGER'
  }
  if (zones.some((zone) => getZoneAlertLevel(zone) === 'WARNING')) {
    return 'WARNING'
  }
  return 'SAFE'
}
