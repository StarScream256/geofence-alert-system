export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type Table<Row, Insert, Update> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: []
}

export type WorkerRow = {
  id: string
  full_name: string
  role_title: string | null
  company: string | null
  emergency_contact: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export type DeviceRow = {
  id: string
  secret_hash: string | null
  battery: number | null
  last_seen: string | null
  zones_version_synced: number | null
  state: string | null
  created_at: string
  updated_at: string
}

export type AssignmentRow = {
  id: string
  device_id: string
  worker_id: string
  shift_start: string
  shift_end: string | null
  verified_by: string | null
  created_at: string
}

export type ZoneRow = {
  id: string
  version: number
  kind: string
  severity: string | null
  warn_buffer_m: number
  geom: unknown
  valid_from: string | null
  valid_to: string | null
  status: string
  created_by: string | null
  updated_at: string
}

export type ZoneHistoryRow = {
  zone_id: string
  version: number
  kind: string
  severity: string | null
  warn_buffer_m: number
  geom: unknown
  valid_from: string | null
  valid_to: string | null
  status: string
  changed_by: string | null
  changed_at: string
}

export type EventRow = {
  event_id: string
  device_id: string
  seq: number
  type: string
  zone_id: string | null
  zone_version: number | null
  ts: string
  geom: unknown | null
  acc: number | null
  device_state: string | null
  battery: number | null
  received_at: string
}

export type FixLogRow = {
  device_id: string
  ts: string
  geom: unknown
  acc: number
}

export type AuditLogRow = {
  id: number
  ts: string
  actor: string | null
  action: string
  target: string | null
  detail: Json | null
  reason: string | null
}

export type ProfileRow = {
  id: string
  username: string
  role: string
  area_zone_ids: string[]
  created_at: string
  updated_at: string
}

export type Database = {
  public: {
    Tables: {
      worker: Table<
        WorkerRow,
        Omit<WorkerRow, 'id' | 'created_at' | 'updated_at'> & {
          id?: string
          created_at?: string
          updated_at?: string
        },
        Partial<WorkerRow>
      >
      device: Table<
        DeviceRow,
        Omit<DeviceRow, 'created_at' | 'updated_at'> & {
          created_at?: string
          updated_at?: string
        },
        Partial<DeviceRow>
      >
      assignment: Table<
        AssignmentRow,
        Omit<AssignmentRow, 'id' | 'created_at'> & {
          id?: string
          created_at?: string
        },
        Partial<AssignmentRow>
      >
      zone: Table<ZoneRow, Omit<ZoneRow, 'updated_at'> & { updated_at?: string }, Partial<ZoneRow>>
      zone_history: Table<ZoneHistoryRow, Omit<ZoneHistoryRow, 'changed_at'> & { changed_at?: string }, Partial<ZoneHistoryRow>>
      event: Table<EventRow, Omit<EventRow, 'event_id' | 'received_at'> & {
        event_id?: string
        received_at?: string
      }, Partial<EventRow>>
      fix_log: Table<FixLogRow, FixLogRow, Partial<FixLogRow>>
      audit_log: Table<AuditLogRow, Omit<AuditLogRow, 'id' | 'ts'> & {
        id?: never
        ts?: string
      }, Partial<AuditLogRow>>
      profiles: Table<
        ProfileRow,
        Omit<ProfileRow, 'created_at' | 'updated_at'> & {
          created_at?: string
          updated_at?: string
        },
        Partial<ProfileRow>
      >
    }
    Views: Record<string, never>
    Functions: {
      get_zones_geojson: {
        Args: Record<PropertyKey, never>
        Returns: Array<{
          id: string
          version: number
          kind: string
          severity: string | null
          warn_buffer_m: number
          geometry: Json | null
          valid_from: string | null
          valid_to: string | null
          status: string
          updated_at: string
        }>
      }
      get_current_positions: {
        Args: Record<PropertyKey, never>
        Returns: Array<{
          device_id: string
          worker_id: string
          full_name: string
          role_title: string | null
          company: string | null
          shift_start: string
          shift_end: string | null
          battery: number | null
          last_seen: string | null
          zones_version_synced: number | null
          device_state: string | null
          ts: string
          geometry: Json
          acc: number
        }>
      }
      get_recent_safety_events: {
        Args: Record<PropertyKey, never>
        Returns: Array<{
          event_id: string
          device_id: string
          seq: number
          type: string
          zone_id: string | null
          zone_version: number | null
          ts: string
          geometry: Json | null
          acc: number | null
          device_state: string | null
          battery: number | null
          received_at: string
        }>
      }
      publish_zone: {
        Args: {
          p_id: string
          p_kind: string
          p_severity: string | null
          p_warn_buffer_m: number
          p_geometry: Json
        }
        Returns: undefined
      }
      archive_zone: {
        Args: { p_id: string }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
