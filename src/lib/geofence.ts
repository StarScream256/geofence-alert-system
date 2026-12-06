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

  if (severity === 'AMAN' || severity === 'SAFE' || severity === 'NORMAL') {
    return 'SAFE'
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

export type EscapeGuidance = {
  zone: Zone
  alertLevel: ZoneAlertLevel
  nearestBorderPoint: Position
  distanceMeters: number
  bearingDegrees: number
  compassDirection: string
}

const EARTH_RADIUS_M = 6371000
const COMPASS_LABELS = [
  'Utara',
  'Timur Laut',
  'Timur',
  'Tenggara',
  'Selatan',
  'Barat Daya',
  'Barat',
  'Barat Laut',
] as const

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180
}

export function haversineDistanceMeters(a: Position, b: Position): number {
  const [lng1, lat1] = a
  const [lng2, lat2] = b
  const dLat = toRadians(lat2 - lat1)
  const dLng = toRadians(lng2 - lng1)
  const rLat1 = toRadians(lat1)
  const rLat2 = toRadians(lat2)

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

export function computeBearingDegrees(from: Position, to: Position): number {
  const [lng1, lat1] = from
  const [lng2, lat2] = to
  const phi1 = toRadians(lat1)
  const phi2 = toRadians(lat2)
  const dLambda = toRadians(lng2 - lng1)

  const y = Math.sin(dLambda) * Math.cos(phi2)
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda)

  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

export function getCompassDirection(bearingDegrees: number): string {
  const index = Math.round((((bearingDegrees % 360) + 360) % 360) / 45) % 8
  return COMPASS_LABELS[index] ?? 'Utara'
}

function closestPointOnSegment(
  point: Position,
  start: Position,
  end: Position,
): Position {
  const [pLng, pLat] = point
  const [aLng, aLat] = start
  const [bLng, bLat] = end

  const cosLat = Math.cos(toRadians(pLat)) || 1e-6
  const dx = (bLng - aLng) * cosLat
  const dy = bLat - aLat
  const lenSq = dx * dx + dy * dy

  if (lenSq === 0) return start

  const t = Math.max(
    0,
    Math.min(1, ((pLng - aLng) * cosLat * dx + (pLat - aLat) * dy) / lenSq),
  )

  return [aLng + t * (bLng - aLng), aLat + t * (bLat - aLat)]
}

function collectRings(geometry: GeofenceGeometry): Position[][] {
  if (geometry.type === 'Polygon') return geometry.coordinates
  return geometry.coordinates.flat()
}

export function findNearestBorderPoint(
  point: Position,
  geometry: GeofenceGeometry,
): { nearestPoint: Position; distanceMeters: number } | null {
  const rings = collectRings(geometry)
  let bestPoint: Position | null = null
  let bestDistance = Number.POSITIVE_INFINITY

  for (const ring of rings) {
    if (ring.length < 2) continue
    for (let i = 0; i < ring.length; i++) {
      const start = ring[i]
      const end = ring[(i + 1) % ring.length]
      if (!start || !end) continue

      const candidate = closestPointOnSegment(point, start, end)
      const dist = haversineDistanceMeters(point, candidate)
      if (dist < bestDistance) {
        bestDistance = dist
        bestPoint = candidate
      }
    }
  }

  if (!bestPoint) return null
  return { nearestPoint: bestPoint, distanceMeters: bestDistance }
}

/**
 * Finds the nearest exit border point & bearing from a worker's position
 * out of the highest-severity hazard polygon they are currently inside.
 */
export function findNearestEscapeGuidance(
  point: Position,
  containingZones: Zone[],
): EscapeGuidance | null {
  const dangerZones = containingZones.filter(
    (zone) => getZoneAlertLevel(zone) === 'DANGER',
  )
  const warningZones = containingZones.filter(
    (zone) => getZoneAlertLevel(zone) === 'WARNING',
  )

  const targetZones =
    dangerZones.length > 0 ? dangerZones : warningZones

  if (targetZones.length === 0) return null

  let best: EscapeGuidance | null = null

  for (const zone of targetZones) {
    const result = findNearestBorderPoint(point, zone.geometry)
    if (!result) continue
    if (!best || result.distanceMeters < best.distanceMeters) {
      const bearing = computeBearingDegrees(point, result.nearestPoint)
      best = {
        zone,
        alertLevel: getZoneAlertLevel(zone),
        nearestBorderPoint: result.nearestPoint,
        distanceMeters: result.distanceMeters,
        bearingDegrees: bearing,
        compassDirection: getCompassDirection(bearing),
      }
    }
  }

  return best
}
