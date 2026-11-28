import type { PersonStatus } from '../types'

export const statusClass: Record<PersonStatus, string> = {
  AMAN: 'status-safe',
  PERINGATAN: 'status-warn',
  BAHAYA: 'status-danger',
  'PERLU DICEK': 'status-check',
  OFFLINE: 'status-muted',
}