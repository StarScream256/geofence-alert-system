export type PageKey =
  | 'overview'
  | 'map'
  | 'zones'
  | 'presence'
  | 'devices'
  | 'clearance'
  | 'muster'
  | 'analytics'
  | 'audit'

export type Worker = {
  id: string
  fullName: string
  roleTitle: string | null
  company: string | null
  active: boolean
  deviceId?: string | null
  deviceBattery?: number | null
  deviceState?: string | null
  deviceLastSeen?: string | null
  shiftStart?: string | null
  shiftEnd?: string | null
}

export type Position = [longitude: number, latitude: number]

export type GeofenceGeometry =
  | {
      type: 'Polygon'
      coordinates: Position[][]
    }
  | {
      type: 'MultiPolygon'
      coordinates: Position[][][]
    }

export type PointGeometry = {
  type: 'Point'
  coordinates: Position
}

export type ZoneStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED'

export type Zone = {
  id: string
  kind: string
  severity: string | null
  status: ZoneStatus
  version: number
  warnBufferM: number
  validFrom: string | null
  validTo: string | null
  geometry: GeofenceGeometry
}

export interface Device {
  id: string
  battery: number | null
  lastSeen: string | null
  zonesVersionSynced: number | null
  state: string | null
}

export type ActiveAssignment = {
  id: string
  deviceId: string
  workerId: string
  shiftStart: string
  shiftEnd: string | null
}

export type CurrentPosition = {
  deviceId: string
  workerId: string
  fullName: string
  roleTitle: string | null
  company: string | null
  shiftStart: string
  shiftEnd: string | null
  battery: number | null
  lastSeen: string | null
  zonesVersionSynced: number | null
  deviceState: string | null
  timestamp: string
  geometry: PointGeometry
  accuracy: number
}

export type SafetyEvent = {
  eventId: string
  deviceId: string
  sequence: number
  type: string
  zoneId: string | null
  zoneVersion: number | null
  timestamp: string
  geometry: PointGeometry | null
  accuracy: number | null
  deviceState: string | null
  battery: number | null
  receivedAt: string
}

export type AuditEntry = {
  id: number
  timestamp: string
  actorId: string | null
  action: string
  target: string | null
  detail: unknown
  reason: string | null
}

export type OperationalSnapshot = {
  zones: Zone[]
  assignments: ActiveAssignment[]
  devices: Device[]
  positions: CurrentPosition[]
  events: SafetyEvent[]
  resourceErrors: Partial<
    Record<'zones' | 'assignments' | 'devices' | 'positions' | 'events', string>
  >
  errors: string[]
}

export type ConfirmDialogProps = {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}