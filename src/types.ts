export type PageKey =
  | 'overview'
  | 'map'
  | 'zones'
  | 'presence'
  | 'clearance'
  | 'muster'
  | 'analytics'
  | 'audit'

export type PersonStatus =
  | 'AMAN'
  | 'PERINGATAN'
  | 'BAHAYA'
  | 'PERLU DICEK'
  | 'OFFLINE'

export type Worker = {
  id: string
  name: string
  role: string
  company: string
  device: string
  area: string
  status: PersonStatus
  battery: number
  lastSeen: string
}

export type Position = [longitude: number, latitude: number]

export type GeofenceGeometry = {
  type: 'Polygon'
  coordinates: Position[][]
}

export type Zone = {
  id: string
  name: string
  kind: string
  severity: 'BAHAYA' | 'WASPADA' | 'AMAN'
  status: 'ACTIVE' | 'DRAFT'
  version: number
  people: number
  geometry?: GeofenceGeometry
}
