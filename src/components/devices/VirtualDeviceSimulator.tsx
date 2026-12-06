
import { useState } from 'react'
import { BatteryFull, UserCheck, X } from 'lucide-react'
import { Button } from '../ui/button'
import type { Zone } from '../../types'
import {
  LeafletGeofenceMap,
  type SelectedMapPosition,
} from '../LeafletGeofenceMap'

export type VirtualDeviceTelemetry = {
  battery: number
  latitude: number
  longitude: number
}

type Props = {
  open: boolean
  deviceId: string
  workerName?: string | null
  workerRole?: string | null
  zones: Zone[]
  saving?: boolean
  onClose: () => void
  onSubmit: (values: VirtualDeviceTelemetry) => void | Promise<void>
}

export function VirtualDeviceSimulator({
  open,
  deviceId,
  workerName = null,
  workerRole = null,
  zones,
  saving = false,
  onClose,
  onSubmit,
}: Props) {
  const [battery, setBattery] = useState('100')
  const [selectedPosition, setSelectedPosition] =
    useState<SelectedMapPosition | null>(null)

  function resetForm() {
    setBattery('100')
    setSelectedPosition(null)
  }

  function handleClose() {
    if (saving) return

    resetForm()
    onClose()
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const parsedBattery = Number(battery)

    if (
      !Number.isInteger(parsedBattery) ||
      parsedBattery < 0 ||
      parsedBattery > 100
    ) {
      return
    }

    if (!selectedPosition) return

    if (
      !Number.isFinite(selectedPosition.latitude) ||
      selectedPosition.latitude < -90 ||
      selectedPosition.latitude > 90 ||
      !Number.isFinite(selectedPosition.longitude) ||
      selectedPosition.longitude < -180 ||
      selectedPosition.longitude > 180
    ) {
      return
    }

    await onSubmit({
      battery: parsedBattery,
      latitude: selectedPosition.latitude,
      longitude: selectedPosition.longitude,
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Simulasi perangkat ${deviceId}`}
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-foreground">
              Simulasi Perangkat
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Konfigurasi virtual device:{' '}
              <span className="font-mono text-foreground">{deviceId}</span>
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

        <form
          onSubmit={handleSubmit}
          className="grid gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
        >
          {/* Left column: Map picker */}
          <div className="grid content-start gap-2">
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Lokasi Perangkat (klik atau geser pin di peta)
            </label>

            <div className="h-64 overflow-hidden rounded-lg border border-border md:h-80">
              <LeafletGeofenceMap
                zones={zones}
                selectPosition
                selectedPosition={selectedPosition}
                onPositionSelect={setSelectedPosition}
                style={{ height: '100%', width: '100%' }}
              />
            </div>
          </div>

          {/* Right column: Worker info, battery, coordinates, actions */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-background text-primary">
                  <UserCheck size={16} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    Personel Ditugaskan
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {workerName ?? 'Belum ada personel ditugaskan'}
                  </p>
                  {workerRole && (
                    <p className="truncate text-xs text-muted-foreground">
                      {workerRole}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="sim-battery"
                    className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
                  >
                    Level Baterai
                  </label>

                  <span className="text-sm font-semibold text-foreground">
                    {battery}%
                  </span>
                </div>

                <input
                  id="sim-battery"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={battery}
                  onChange={(event) => setBattery(event.target.value)}
                  className="w-full accent-primary"
                />

                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>0%</span>
                  <span>50%</span>
                  <span>100%</span>
                </div>
              </div>

              {selectedPosition ? (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Latitude</p>
                    <p className="font-mono text-sm font-medium dark:text-primary">
                      {selectedPosition.latitude.toFixed(6)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-muted-foreground">Longitude</p>
                    <p className="font-mono text-sm font-medium dark:text-primary">
                      {selectedPosition.longitude.toFixed(6)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  Klik titik pada peta di sebelah kiri untuk menentukan posisi
                  perangkat virtual.
                </p>
              )}

              <div className="rounded-lg border border-border bg-background/50 p-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <BatteryFull size={14} />
                  <span>Mode simulasi manual</span>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  Telemetry simulasi disimpan ke Supabase, dievaluasi terhadap
                  polygon aktif, dan ditampilkan di Peta situasional.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleClose}
                disabled={saving}
              >
                Batal
              </Button>

              <Button
                type="submit"
                size="lg"
                disabled={saving || !selectedPosition || !workerName}
              >
                {saving ? 'Memproses…' : 'Terapkan Simulasi'}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
