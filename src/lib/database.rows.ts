import type { Database } from './database.types'

// Table Row types
export type DeviceRow =
  Database['public']['Tables']['device']['Row']

export type WorkerRow =
  Database['public']['Tables']['worker']['Row']

export type AssignmentRow =
  Database['public']['Tables']['assignment']['Row']

export type ZoneRow =
  Database['public']['Tables']['zone']['Row']

export type EventRow =
  Database['public']['Tables']['event']['Row']

export type FixLogRow =
  Database['public']['Tables']['fix_log']['Row']

export type ZoneHistoryRow =
  Database['public']['Tables']['zone_history']['Row']

export type ProfileRow =
  Database['public']['Tables']['profiles']['Row']

export type AuditLogRow =
  Database['public']['Tables']['audit_log']['Row']