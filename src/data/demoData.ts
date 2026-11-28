import type { Worker, Zone } from '../types'

export const initialWorkers: Worker[] = [
  {
    id: 'W-001',
    name: 'Dani Irwan',
    role: 'Teknisi Elektrikal',
    company: 'PT Madani Talenta',
    device: 'D-7F3A',
    area: 'Pit Barat · Bench 4',
    status: 'BAHAYA',
    battery: 82,
    lastSeen: '8 dtk lalu',
  },
  {
    id: 'W-002',
    name: 'Budi Santoso',
    role: 'Operator Haul Truck',
    company: 'PT Madani Talenta',
    device: 'D-109X',
    area: 'Ramp Barat',
    status: 'PERINGATAN',
    battery: 64,
    lastSeen: '14 dtk lalu',
  },
  {
    id: 'W-003',
    name: 'Supardi',
    role: 'Helper Mekanik',
    company: 'PT Pama Indo',
    device: 'D-9041',
    area: 'Sump Pit Barat',
    status: 'PERLU DICEK',
    battery: 41,
    lastSeen: '3 mnt lalu',
  },
  {
    id: 'W-004',
    name: 'Ahmad Fauzi',
    role: 'Surveyor Geoteknik',
    company: 'Internal HSE',
    device: 'D-3108',
    area: 'Bench 2 · Pit Timur',
    status: 'AMAN',
    battery: 91,
    lastSeen: '12 dtk lalu',
  },
  {
    id: 'W-005',
    name: 'Eko Pratama',
    role: 'Driver Water Truck',
    company: 'PT Bukit Asam Mitra',
    device: 'D-9044',
    area: 'Pelataran Office Pit',
    status: 'AMAN',
    battery: 76,
    lastSeen: '21 dtk lalu',
  },
  {
    id: 'W-006',
    name: 'Rendra Kusuma',
    role: 'Pengawas Lapangan K3',
    company: 'Internal HSE',
    device: 'D-4102',
    area: 'Titik Kumpul Alpha',
    status: 'AMAN',
    battery: 88,
    lastSeen: '6 dtk lalu',
  },
  {
    id: 'W-007',
    name: 'Rizky Ramadhan',
    role: 'Operator Pompa',
    company: 'PT Pama Indo',
    device: 'D-3017',
    area: 'Jalur Hauling KM 3',
    status: 'OFFLINE',
    battery: 9,
    lastSeen: '6 mnt lalu',
  },
]

export const initialZones: Zone[] = [
  {
    id: 'ZN-BLAST-04',
    name: 'Zona Peledakan Bench 4',
    kind: 'BLAST',
    severity: 'BAHAYA',
    status: 'ACTIVE',
    version: 7,
    people: 1,
  },
  {
    id: 'ZN-RAMP-02',
    name: 'Ramp Barat · Jalur Hauling',
    kind: 'HEAVY_EQUIPMENT',
    severity: 'WASPADA',
    status: 'ACTIVE',
    version: 4,
    people: 1,
  },
  {
    id: 'ZN-GEO-08',
    name: 'Area Rawan Longsor Timur',
    kind: 'GEOTECH',
    severity: 'WASPADA',
    status: 'ACTIVE',
    version: 12,
    people: 0,
  },
  {
    id: 'ZN-MUSTER-A',
    name: 'Titik Kumpul Alpha',
    kind: 'MUSTER',
    severity: 'AMAN',
    status: 'ACTIVE',
    version: 2,
    people: 6,
  },
]

export const ZONES_STORAGE_KEY = 'safezone.geofences.v1'

export type ZoneLoadResult = {
  zones: Zone[]
  error?: string
}

function isZone(value: unknown): value is Zone {
  if (typeof value !== 'object' || value === null) return false
  const zone = value as Record<string, unknown>
  const geometry = zone.geometry

  if (
    typeof zone.id !== 'string' ||
    typeof zone.name !== 'string' ||
    typeof zone.kind !== 'string' ||
    (zone.severity !== 'BAHAYA' && zone.severity !== 'WASPADA' && zone.severity !== 'AMAN') ||
    (zone.status !== 'ACTIVE' && zone.status !== 'DRAFT') ||
    typeof zone.version !== 'number' ||
    typeof zone.people !== 'number'
  ) {
    return false
  }

  if (geometry === undefined) return true
  if (typeof geometry !== 'object' || geometry === null) return false

  const polygon = geometry as Record<string, unknown>
  if (
    polygon.type !== 'Polygon' ||
    !Array.isArray(polygon.coordinates) ||
    polygon.coordinates.length !== 1
  ) {
    return false
  }

  const ring: unknown = polygon.coordinates[0]
  if (!Array.isArray(ring) || ring.length < 4) return false

  const validPositions = ring.every(
    (position: unknown) =>
      Array.isArray(position) &&
      position.length === 2 &&
      typeof position[0] === 'number' &&
      Number.isFinite(position[0]) &&
      position[0] >= -180 &&
      position[0] <= 180 &&
      typeof position[1] === 'number' &&
      Number.isFinite(position[1]) &&
      position[1] >= -90 &&
      position[1] <= 90,
  )
  if (!validPositions) return false

  const firstPosition: unknown = ring[0]
  const lastPosition: unknown = ring[ring.length - 1]
  if (!Array.isArray(firstPosition) || !Array.isArray(lastPosition)) return false
  return firstPosition[0] === lastPosition[0] && firstPosition[1] === lastPosition[1]
}

export function readZones(): ZoneLoadResult {
  try {
    const stored = localStorage.getItem(ZONES_STORAGE_KEY)
    if (!stored) return { zones: initialZones }

    const parsed: unknown = JSON.parse(stored)
    if (!Array.isArray(parsed) || !parsed.every(isZone)) {
      throw new Error('Data geofence tersimpan tidak sesuai format.')
    }

    return { zones: parsed }
  } catch (error) {
    console.error('Gagal membaca geofence tersimpan dari browser.', error)
    return {
      zones: initialZones,
      error: 'Geofence tersimpan gagal dibaca. Daftar zona demo ditampilkan sebagai gantinya.',
    }
  }
}
