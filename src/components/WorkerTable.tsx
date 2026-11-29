import { Edit, Trash2 } from 'lucide-react'
import type { Worker } from '../types'
import { WorkerStatusBadge } from './WorkerStatusBadge'
import { isDeviceRecentlySeen } from '../data/operational'
import { Button } from './ui/button'

type Props = {
  workers: Worker[]
  onEdit?: (worker: Worker) => void
  onDelete?: (worker: Worker) => void
}

function formatShift(start: string | null | undefined, end: string | null | undefined) {
  if (!start) return 'Tidak ada shift aktif'
  const formatter = new Intl.DateTimeFormat('id-ID', { dateStyle: 'short', timeStyle: 'short' })
  return `${formatter.format(new Date(start))} – ${end ? formatter.format(new Date(end)) : 'berlanjut'}`
}

export function WorkerTable({ workers, onEdit, onDelete }: Props) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-5xl border-collapse text-left text-sm">
        <thead className="bg-muted/30">
          <tr className="border-y border-border text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
            <th className="px-4 py-3 font-medium">Personel</th>
            <th className="px-4 py-3 font-medium">Jabatan / perusahaan</th>
            <th className="px-4 py-3 font-medium">Assignment / perangkat</th>
            <th className="px-4 py-3 font-medium">Baterai / komunikasi</th>
            <th className="px-4 py-3 font-medium">Status</th>
            <th className="px-4 py-3 font-medium text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {workers.map((worker) => (
            <tr key={worker.id} className="transition-colors hover:bg-muted/30">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-border bg-muted text-xs font-semibold text-foreground">
                    {worker.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                  </span>
                  <span className="grid gap-1">
                    <strong className="font-medium text-foreground">{worker.fullName}</strong>
                    <small className="font-mono text-[10px] text-muted-foreground">
                      {worker.id.slice(0, 8).toUpperCase()}
                    </small>
                  </span>
                </div>
              </td>
              <td className="px-4 py-3">
                <strong className="block font-medium text-foreground">
                  {worker.roleTitle || 'Jabatan belum diisi'}
                </strong>
                <small className="mt-1 block text-sm text-muted-foreground">
                  {worker.company || 'Perusahaan belum diisi'}
                </small>
              </td>
              <td className="px-4 py-3">
                <strong className="block font-mono font-medium text-foreground">
                  {worker.deviceId ?? 'Tidak ditugaskan'}
                </strong>
                <small className="mt-1 block text-sm text-muted-foreground">
                  {formatShift(worker.shiftStart, worker.shiftEnd)}
                </small>
              </td>
              <td className="px-4 py-3">
                <strong className="block font-medium text-foreground">
                  {worker.deviceBattery === null || worker.deviceBattery === undefined
                    ? 'Baterai tidak tersedia'
                    : `${worker.deviceBattery}%`}
                </strong>
                <small className="mt-1 block text-sm text-muted-foreground">
                  {worker.deviceLastSeen
                    ? `${isDeviceRecentlySeen(worker.deviceLastSeen) ? 'Terhubung' : 'Terakhir terlihat'} · ${
                        worker.deviceState ?? 'status tidak tersedia'
                      }`
                    : 'Belum ada komunikasi'}
                </small>
              </td>
              <td className="px-4 py-3"><WorkerStatusBadge active={worker.active} /></td>
              <td className="px-4 py-3 text-right">
                <div className="flex items-center justify-end gap-2">
                  {onEdit && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(worker)}
                      aria-label={`Edit ${worker.fullName}`}
                      className="text-black dark:text-secondary-foreground!"
                    >
                      <Edit size={14} />
                    </Button>
                  )}
                  {onDelete && (
                    <Button
                      variant="destructive"
                      size="icon-sm"
                      onClick={() => onDelete(worker)}
                      aria-label={`Hapus ${worker.fullName}`}
                      className="text-black dark:text-red-300!"
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
