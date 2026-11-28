import { AlertTriangle, CheckCircle2, ShieldAlert, WifiOff } from 'lucide-react'
import type { PersonStatus } from '../types'

export const statusClass: Record<PersonStatus, string> = {
  AMAN: 'status-safe',
  PERINGATAN: 'status-warn',
  BAHAYA: 'status-danger',
  'PERLU DICEK': 'status-check',
  OFFLINE: 'status-muted',
}

export function StatusBadge({ status }: { status: PersonStatus }) {
  const Icon =
    status === 'AMAN'
      ? CheckCircle2
      : status === 'OFFLINE'
        ? WifiOff
        : status === 'BAHAYA'
          ? ShieldAlert
          : AlertTriangle

  return (
    <span className={`status-badge ${statusClass[status]}`}>
      <Icon size={12} />
      {status}
    </span>
  )
}
