import { supabase } from '../lib/supabaseClient'
import type { Json } from '../lib/database.types'
import type {
  ActiveAssignment,
  AuditEntry,
  CurrentPosition,
  Device,
  GeofenceGeometry,
  LatestDeviceFix,
  OperationalSnapshot,
  PointGeometry,
  Position,
  SafetyEvent,
  Zone,
  ZoneStatus,
} from '../types'

function isPosition(value: unknown): value is Position {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'number' &&
    Number.isFinite(value[0]) &&
    value[0] >= -180 &&
    value[0] <= 180 &&
    typeof value[1] === 'number' &&
    Number.isFinite(value[1]) &&
    value[1] >= -90 &&
    value[1] <= 90
  )
}

function parseGeometry(value: unknown): unknown {
  if (typeof value === 'string') return JSON.parse(value) as unknown
  return value
}

function parseZoneGeometry(value: unknown, zoneId: string): GeofenceGeometry {
  const parsed = parseGeometry(value)
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error(`Zona ${zoneId} mengembalikan geometri yang tidak valid.`)
  }

  const geometry = parsed as { type?: unknown; coordinates?: unknown }
  if (!Array.isArray(geometry.coordinates)) {
    throw new Error(`Geometri zona ${zoneId} tidak memiliki coordinates yang valid.`)
  }

  if (geometry.type === 'Polygon') {
    const rings = geometry.coordinates
    if (
      !rings.every(
        (ring) =>
          Array.isArray(ring) &&
          ring.length >= 4 &&
          ring.every(isPosition),
      )
    ) {
      throw new Error(`Koordinat polygon zona ${zoneId} tidak valid.`)
    }

    return { type: 'Polygon', coordinates: geometry.coordinates as Position[][] }
  }

  if (geometry.type === 'MultiPolygon') {
    const polygons = geometry.coordinates
    if (
      !polygons.every(
        (polygon) =>
          Array.isArray(polygon) &&
          polygon.length > 0 &&
          polygon.every(
            (ring) =>
              Array.isArray(ring) &&
              ring.length >= 4 &&
              ring.every(isPosition),
          ),
      )
    ) {
      throw new Error(`Koordinat multipolygon zona ${zoneId} tidak valid.`)
    }

    return { type: 'MultiPolygon', coordinates: geometry.coordinates as Position[][][] }
  }

  throw new Error(`Tipe geometri zona ${zoneId} bukan Polygon atau MultiPolygon.`)
}

function parsePointGeometry(value: Json | null, recordId: string): PointGeometry | null {
  const parsed = parseGeometry(value)
  if (parsed === null) return null
  if (typeof parsed !== 'object') {
    throw new Error(`Lokasi ${recordId} mengembalikan geometri yang tidak valid.`)
  }

  const geometry = parsed as { type?: unknown; coordinates?: unknown }
  if (geometry.type !== 'Point' || !isPosition(geometry.coordinates)) {
    throw new Error(`Lokasi ${recordId} bukan Point GeoJSON yang valid.`)
  }

  return { type: 'Point', coordinates: geometry.coordinates }
}

function parseZoneStatus(value: string, zoneId: string): ZoneStatus {
  if (value === 'DRAFT' || value === 'ACTIVE' || value === 'ARCHIVED') return value
  throw new Error(`Zona ${zoneId} memiliki status yang tidak dikenal: ${value}.`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function fetchZones(): Promise<Zone[]> {
  const { data, error } = await supabase
    .from('zone')
    .select('id, version, kind, severity, warn_buffer_m, geom, valid_from, valid_to, status')
    .order('updated_at', { ascending: false })
    .geojson()
  if (error) throw error

  if (!isRecord(data) || !Array.isArray(data.features)) {
    throw new Error('Supabase tidak mengembalikan GeoJSON FeatureCollection untuk public.zone.')
  }

  return data.features.map((feature, index) => {
    if (!isRecord(feature) || !isRecord(feature.properties)) {
      throw new Error(`Feature zona ke-${index + 1} tidak memiliki properties yang valid.`)
    }

    const properties = feature.properties
    const zoneId = properties.id
    if (
      typeof zoneId !== 'string' ||
      typeof properties.kind !== 'string' ||
      typeof properties.status !== 'string' ||
      typeof properties.version !== 'number' ||
      typeof properties.warn_buffer_m !== 'number' ||
      (properties.severity !== null && typeof properties.severity !== 'string') ||
      (properties.valid_from !== null && typeof properties.valid_from !== 'string') ||
      (properties.valid_to !== null && typeof properties.valid_to !== 'string')
    ) {
      throw new Error(`Properties zona ke-${index + 1} tidak sesuai dengan skema public.zone.`)
    }

    return {
      id: zoneId,
      kind: properties.kind,
      severity: properties.severity,
      status: parseZoneStatus(properties.status, zoneId),
      version: properties.version,
      warnBufferM: properties.warn_buffer_m,
      validFrom: properties.valid_from,
      validTo: properties.valid_to,
      geometry: parseZoneGeometry(feature.geometry, zoneId),
    }
  })
}

export async function fetchActiveAssignments(): Promise<ActiveAssignment[]> {
  const now = new Date().toISOString()
  const { data, error } = await supabase
    .from('assignment')
    .select('id, device_id, worker_id, shift_start, shift_end')
    .lte('shift_start', now)
    .or(`shift_end.is.null,shift_end.gt.${now}`)
    .order('shift_start', { ascending: false })

  if (error) throw error

  return data.map((row) => ({
    id: row.id,
    deviceId: row.device_id,
    workerId: row.worker_id,
    shiftStart: row.shift_start,
    shiftEnd: row.shift_end,
  }))
}

export async function fetchDevices(): Promise<Device[]> {
  const { data, error } = await supabase
    .from('device')
    .select('id, battery, last_seen, zones_version_synced, state')
    .order('id')

  if (error) throw error

  return data.map((row) => ({
    id: row.id,
    battery: row.battery,
    lastSeen: row.last_seen,
    zonesVersionSynced: row.zones_version_synced,
    state: row.state,
  }))
}

export async function fetchCurrentPositions(): Promise<CurrentPosition[]> {
  const { data, error } = await supabase.rpc('get_current_positions')
  if (error) throw error

  return data.map((row) => {
    const geometry = parsePointGeometry(row.geometry, row.device_id)
    if (!geometry) throw new Error(`Perangkat ${row.device_id} tidak memiliki lokasi.`)
    return {
      deviceId: row.device_id,
      workerId: row.worker_id,
      fullName: row.full_name,
      roleTitle: row.role_title,
      company: row.company,
      shiftStart: row.shift_start,
      shiftEnd: row.shift_end,
      battery: row.battery,
      lastSeen: row.last_seen,
      zonesVersionSynced: row.zones_version_synced,
      deviceState: row.device_state,
      timestamp: row.ts,
      geometry,
      accuracy: row.acc,
    }
  })
}

export async function fetchLatestDeviceFixes(): Promise<LatestDeviceFix[]> {
  const { data, error } = await supabase
    .from('fix_log')
    .select('device_id, ts, geom, acc')
    .order('ts', { ascending: false })
    .limit(500)
    .geojson()

  if (error) throw error

  if (!isRecord(data) || !Array.isArray(data.features)) {
    throw new Error('Supabase tidak mengembalikan GeoJSON FeatureCollection untuk public.fix_log.')
  }

  const latestByDevice = new Map<string, LatestDeviceFix>()

  data.features.forEach((feature, index) => {
    if (!isRecord(feature) || !isRecord(feature.properties)) return

    const properties = feature.properties
    const deviceId = properties.device_id
    const timestamp = properties.ts
    const accuracy = properties.acc

    if (
      typeof deviceId !== 'string' ||
      typeof timestamp !== 'string' ||
      typeof accuracy !== 'number'
    ) {
      return
    }

    if (latestByDevice.has(deviceId)) return

    const geometry = parsePointGeometry(
      (feature.geometry ?? null) as Json | null,
      `${deviceId}#${index}`,
    )
    if (!geometry) return

    latestByDevice.set(deviceId, {
      deviceId,
      timestamp,
      geometry,
      accuracy,
    })
  })

  return Array.from(latestByDevice.values())
}

export async function fetchRecentSafetyEvents(): Promise<SafetyEvent[]> {
  const { data, error } = await supabase.rpc('get_recent_safety_events')
  if (error) throw error

  return data.map((row) => ({
    eventId: row.event_id,
    deviceId: row.device_id,
    sequence: Number(row.seq),
    type: row.type,
    zoneId: row.zone_id,
    zoneVersion: row.zone_version,
    timestamp: row.ts,
    geometry: parsePointGeometry(row.geometry, row.event_id),
    accuracy: row.acc,
    deviceState: row.device_state,
    battery: row.battery,
    receivedAt: row.received_at,
  }))
}

export async function fetchAuditEntries(): Promise<AuditEntry[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('id, ts, actor, action, target, detail, reason')
    .order('ts', { ascending: false })
    .limit(100)

  if (error) throw error

  return data.map((row) => ({
    id: row.id,
    timestamp: row.ts,
    actorId: row.actor,
    action: row.action,
    target: row.target,
    detail: row.detail,
    reason: row.reason,
  }))
}

export async function publishZone(
  zone: Omit<Zone, 'status' | 'version'>
): Promise<void> {
  if (!zone.severity) {
    throw new Error('Severity zona wajib diisi sebelum dipublikasikan.')
  }

  const { error } = await supabase.rpc('publish_zone', {
    p_id: zone.id,
    p_kind: zone.kind,
    p_severity: zone.severity,
    p_warn_buffer_m: zone.warnBufferM,
    p_geometry: zone.geometry,
  })

  if (error) throw error
}

export async function archiveZone(zoneId: string): Promise<void> {
  const { error } = await supabase.rpc('archive_zone', { p_id: zoneId })
  if (error) throw error
}

export async function deleteZone(zoneId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_zone', { p_id: zoneId })
  if (error) throw error
}

export function isCurrentZone(zone: Zone, now = Date.now()): boolean {
  return (
    zone.status === 'ACTIVE' &&
    (!zone.validFrom || Date.parse(zone.validFrom) <= now) &&
    (!zone.validTo || Date.parse(zone.validTo) > now)
  )
}

export function getCurrentSafetyStates(events: SafetyEvent[]): Map<string, 'DANGER' | 'WARNING' | 'SAFE'> {
  const states = new Map<string, 'DANGER' | 'WARNING' | 'SAFE'>()
  const relevantEvents = events
    .filter((event) =>
      ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(event.type),
    )
    .sort((left, right) => {
      const timeDifference = Date.parse(right.timestamp) - Date.parse(left.timestamp)
      return timeDifference || right.sequence - left.sequence
    })

  for (const event of relevantEvents) {
    if (states.has(event.deviceId)) continue
    if (event.type === 'ENTER_DANGER') states.set(event.deviceId, 'DANGER')
    else if (event.type === 'ENTER_WARNING' || event.type === 'EXIT_DANGER') {
      states.set(event.deviceId, 'WARNING')
    } else states.set(event.deviceId, 'SAFE')
  }

  return states
}

export function isDeviceRecentlySeen(lastSeen: string | null, now = Date.now()): boolean {
  if (!lastSeen) return false
  const timestamp = Date.parse(lastSeen)
  const age = now - timestamp
  return Number.isFinite(timestamp) && age >= 0 && age <= 15 * 60 * 1000
}

export async function fetchOperationalSnapshot(): Promise<OperationalSnapshot> {
  const resources = await Promise.allSettled([
    fetchZones(),
    fetchActiveAssignments(),
    fetchDevices(),
    fetchCurrentPositions(),
    fetchLatestDeviceFixes(),
    fetchRecentSafetyEvents(),
  ] as const)
  const errors: string[] = []
  const resourceErrors: OperationalSnapshot['resourceErrors'] = {}

  const readResource = <Value,>(
    result: PromiseSettledResult<Value[]>,
    resource: keyof OperationalSnapshot['resourceErrors'],
    label: string,
  ): Value[] => {
    if (result.status === 'fulfilled') return result.value
    const reason = result.reason
    const detail =
      reason instanceof Error
        ? reason.message
        : isRecord(reason) && typeof reason.message === 'string'
          ? reason.message
          : String(reason)
    resourceErrors[resource] = detail
    errors.push(`${label}: ${detail}`)
    return []
  }

  const [
    zoneResult,
    assignmentResult,
    deviceResult,
    positionResult,
    latestFixResult,
    eventResult,
  ] = resources

  return {
    zones: readResource(zoneResult, 'zones', 'Zona geofence'),
    assignments: readResource(assignmentResult, 'assignments', 'Assignment aktif'),
    devices: readResource(deviceResult, 'devices', 'Perangkat'),
    positions: readResource(positionResult, 'positions', 'Posisi perangkat'),
    latestFixes: readResource(latestFixResult, 'latestFixes', 'Riwayat posisi terakhir'),
    events: readResource(eventResult, 'events', 'Event keselamatan'),
    resourceErrors,
    errors,
  }
}
