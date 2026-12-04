import { useState } from 'react'
import { Clock3, UserCheck, UserMinus, X } from 'lucide-react'
import { Button } from '../ui/button'
import type { ActiveAssignment, Worker } from '../../types'

type Props = {
  open: boolean
  deviceId: string
  currentAssignment: ActiveAssignment | null
  currentWorker: Worker | null
  workers: Worker[]
  activeAssignments: ActiveAssignment[]
  saving?: boolean
  onClose: () => void
  onAssign: (values: {
    workerId: string
    shiftEnd: string | null
  }) => void | Promise<void>
  onEndAssignment: () => void | Promise<void>
}

export function DeviceAssignmentDialog({
  open,
  deviceId,
  currentAssignment,
  currentWorker,
  workers,
  activeAssignments,
  saving = false,
  onClose,
  onAssign,
  onEndAssignment,
}: Props) {
  const [selectedWorkerId, setSelectedWorkerId] = useState('')
  const [shiftEndLocal, setShiftEndLocal] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!open) return null

  const assignedDeviceByWorker = new Map<string, string>()
  activeAssignments.forEach((assignment) => {
    if (!assignedDeviceByWorker.has(assignment.workerId)) {
      assignedDeviceByWorker.set(assignment.workerId, assignment.deviceId)
    }
  })

  const activeWorkers = workers.filter((worker) => worker.active)
  const availableWorkers = activeWorkers.filter((worker) => {
    const existingDevice = assignedDeviceByWorker.get(worker.id)
    return !existingDevice
  })
  const busyWorkers = activeWorkers.filter((worker) => {
    const existingDevice = assignedDeviceByWorker.get(worker.id)
    return Boolean(existingDevice)
  })

  function resetForm() {
    setSelectedWorkerId('')
    setShiftEndLocal('')
    setErrorMessage(null)
  }

  function handleClose() {
    if (saving) return
    resetForm()
    onClose()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage(null)

    if (!selectedWorkerId) {
      setErrorMessage('Pilih personel aktif terlebih dahulu.')
      return
    }

    let shiftEndIso: string | null = null
    if (shiftEndLocal.trim()) {
      const parsed = new Date(shiftEndLocal)
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setErrorMessage('Waktu akhir shift harus lebih besar dari waktu sekarang.')
        return
      }
      shiftEndIso = parsed.toISOString()
    }

    await onAssign({
      workerId: selectedWorkerId,
      shiftEnd: shiftEndIso,
    })
    resetForm()
  }

  async function handleEnd() {
    setErrorMessage(null)
    await onEndAssignment()
    resetForm()
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Penugasan perangkat ${deviceId}`}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-xl border border-border bg-panel p-5 shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-foreground">
              Penugasan Perangkat
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Perangkat: <span className="font-mono text-foreground">{deviceId}</span>
            </p>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={handleClose}
            disabled={saving}
            aria-label="Tutup popup"
          >
            <X size={16} />
          </Button>
        </div>

        {currentAssignment && (
          <div className="mb-4 rounded-lg border border-border bg-muted/20 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-1">
                <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <UserCheck size={13} aria-hidden="true" />
                  Shift aktif saat ini
                </span>
                <strong className="text-sm font-medium text-foreground">
                  {currentWorker?.fullName ?? 'Personel aktif'}
                </strong>
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock3 size={12} aria-hidden="true" />
                  Mulai {new Date(currentAssignment.shiftStart).toLocaleString('id-ID')}
                  {currentAssignment.shiftEnd
                    ? ` · Selesai ${new Date(currentAssignment.shiftEnd).toLocaleString('id-ID')}`
                    : ' · Berlanjut'}
                </span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saving}
                onClick={() => void handleEnd()}
                className="shrink-0 text-destructive hover:text-destructive"
              >
                <UserMinus size={14} />
                Akhiri shift
              </Button>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-1.5">
            <label
              htmlFor="assign-worker-select"
              className="text-xs font-medium text-foreground"
            >
              {currentAssignment ? 'Ganti ke personel lain' : 'Pilih personel aktif'}
            </label>
            <select
              id="assign-worker-select"
              value={selectedWorkerId}
              onChange={(event) => {
                setSelectedWorkerId(event.target.value)
                setErrorMessage(null)
              }}
              disabled={saving || availableWorkers.length === 0}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
            >
              <option value="">
                {availableWorkers.length > 0
                  ? '— Pilih personel —'
                  : 'Semua personel aktif sudah memiliki perangkat'}
              </option>
              {availableWorkers.map((worker) => (
                <option key={worker.id} value={worker.id}>
                  {worker.fullName}
                  {worker.roleTitle ? ` · ${worker.roleTitle}` : ''}
                </option>
              ))}
              {busyWorkers.length > 0 && (
                <optgroup label="Sudah memiliki perangkat aktif">
                  {busyWorkers.map((worker) => (
                    <option key={worker.id} value={worker.id} disabled>
                      {worker.fullName} ({assignedDeviceByWorker.get(worker.id)})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <p className="text-xs text-muted-foreground">
              {currentAssignment
                ? 'Menugaskan personel baru akan otomatis mengakhiri shift perangkat sebelumnya.'
                : 'Shift dimulai sekarang dan langsung terhubung ke Peta situasional.'}
            </p>
          </div>

          <div className="grid gap-1.5">
            <label
              htmlFor="assign-shift-end"
              className="text-xs font-medium text-foreground"
            >
              Akhir shift (opsional)
            </label>
            <input
              id="assign-shift-end"
              type="datetime-local"
              value={shiftEndLocal}
              onChange={(event) => {
                setShiftEndLocal(event.target.value)
                setErrorMessage(null)
              }}
              disabled={saving}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60"
            />
            <p className="text-xs text-muted-foreground">
              Kosongkan jika shift berlangsung hingga diakhiri manual.
            </p>
          </div>

          {errorMessage && (
            <p className="text-xs font-medium text-destructive">{errorMessage}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={handleClose}
              disabled={saving}
              className="text-black! dark:text-secondary-foreground!"
            >
              Batal
            </Button>

            <Button
              type="submit"
              size="lg"
              disabled={saving || !selectedWorkerId}
            >
              {saving
                ? 'Menyimpan…'
                : currentAssignment
                  ? 'Ganti Personel'
                  : 'Tugaskan Perangkat'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
