
import { useState } from 'react'
import {
  Battery,
  MapPin,
  Plus,
  Radio,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { DeviceAssignmentDialog } from '../components/devices/DeviceAssignmentDialog'
import {
  VirtualDeviceSimulator,
  type VirtualDeviceTelemetry,
} from '../components/devices/VirtualDeviceSimulator'
import { isDeviceRecentlySeen } from '../data/operational'
import {
  assignDeviceToWorker,
  createDevice,
  deleteDevice,
  endDeviceAssignment,
  simulateDeviceTelemetry,
} from '../data/devices'
import {
  findZonesContainingPoint,
  getZoneAlertLevel,
  type ZoneAlertLevel,
} from '../lib/geofence'
import type {
  ActiveAssignment,
  Device,
  LatestDeviceFix,
  Worker,
  Zone,
} from '../types'

type Props = {
  devices: Device[]
  assignments: ActiveAssignment[]
  workers: Worker[]
  zones: Zone[]
  latestFixes: LatestDeviceFix[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onRefresh: () => Promise<unknown> | unknown
}

function formatTime(value: string | null) {
  if (!value) return 'Belum ada pembaruan'
  return new Date(value).toLocaleString('id-ID')
}

function alertBadgeClasses(level: ZoneAlertLevel) {
  if (level === 'DANGER') {
    return 'border-red-500/35 bg-red-500/10 text-red-700 dark:border-[#ff8580]/40 dark:bg-[#ff8580]/15 dark:text-[#ff8580]'
  }
  if (level === 'WARNING') {
    return 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:border-[#ffb84f]/40 dark:bg-[#ffb84f]/15 dark:text-[#ffb84f]'
  }
  return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:border-[#48d5a3]/40 dark:bg-[#48d5a3]/15 dark:text-[#48d5a3]'
}

export function DevicesPage({
  devices,
  assignments,
  workers,
  dataStatus,
  zones,
  latestFixes,
  onRefresh,
}: Props) {
  const [showForm, setShowForm] = useState(false)
  const [deviceId, setDeviceId] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const [simulatorDeviceId, setSimulatorDeviceId] = useState<string | null>(null)
  const [simulatorSaving, setSimulatorSaving] = useState(false)
  const [assignDeviceId, setAssignDeviceId] = useState<string | null>(null)
  const [assignSaving, setAssignSaving] = useState(false)

  const assignmentsByDevice = new Map<string, ActiveAssignment>()

  assignments.forEach((assignment) => {
    if (!assignmentsByDevice.has(assignment.deviceId)) {
      assignmentsByDevice.set(assignment.deviceId, assignment)
    }
  })

  const workersById = new Map(workers.map((worker) => [worker.id, worker]))
  const latestFixByDevice = new Map(
    latestFixes.map((fix) => [fix.deviceId, fix]),
  )

  const recentlySeenCount = devices.filter((device) =>
    isDeviceRecentlySeen(device.lastSeen),
  ).length

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const id = deviceId.trim()
    if (!id) return

    setSaving(true)

    try {
      await createDevice(id)

      toast.success('Perangkat berhasil ditambahkan', {
        description: `Perangkat ${id} sudah terdaftar.`,
      })

      setDeviceId('')
      setShowForm(false)

      try {
        await onRefresh()
      } catch (refreshError) {
        console.error('Gagal memperbarui daftar perangkat:', refreshError)

        toast.error('Daftar perangkat gagal diperbarui', {
          description:
            'Perangkat berhasil ditambahkan, tetapi tabel belum dapat mengambil data terbaru.',
        })
      }
    } catch (error) {
      console.error('Gagal menambahkan perangkat:', error)

      toast.error('Gagal menambahkan perangkat', {
        description:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat menambahkan perangkat.',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return

    const id = deleteTarget

    setDeletingId(id)

    try {
      await deleteDevice(id)

      setDeleteTarget(null)

      toast.success('Perangkat berhasil dihapus', {
        description: `Perangkat ${id} sudah dihapus.`,
      })

      try {
        await onRefresh()
      } catch (refreshError) {
        console.error('Gagal memperbarui daftar perangkat:', refreshError)

        toast.error('Daftar perangkat gagal diperbarui', {
          description:
            'Perangkat berhasil dihapus, tetapi tabel belum dapat mengambil data terbaru.',
        })
      }
    } catch (error) {
      console.error('Gagal menghapus perangkat:', error)

      toast.error('Gagal menghapus perangkat', {
        description:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat menghapus perangkat.',
      })

      setDeleteTarget(null)
    } finally {
      setDeletingId(null)
    }
  }

  
  async function handleSimulationSubmit(values: VirtualDeviceTelemetry) {
    const deviceId = simulatorDeviceId

    if (!deviceId) return

    setSimulatorSaving(true)

    try {
      const result = await simulateDeviceTelemetry({
        deviceId,
        battery: values.battery,
        latitude: values.latitude,
        longitude: values.longitude,
      })

      console.log('Simulation result:', result)

      // Perbarui daftar perangkat setelah telemetry tersimpan.
      await onRefresh()

      setSimulatorDeviceId(null)

      toast.success('Simulasi berhasil diterapkan', {
        description: `Telemetry ${deviceId} berhasil disimpan dan dievaluasi.`,
      })
    } catch (error) {
      console.error('Gagal menerapkan simulasi:', error)

      toast.error('Gagal menerapkan simulasi', {
        description:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat menyimpan telemetry.',
      })
    } finally {
      setSimulatorSaving(false)
    }
  }

  async function handleAssignSubmit(values: {
    workerId: string
    shiftEnd: string | null
  }) {
    if (!assignDeviceId) return

    const existingAssignment = assignmentsByDevice.get(assignDeviceId) ?? null
    const targetWorker = workersById.get(values.workerId)

    setAssignSaving(true)

    try {
      await assignDeviceToWorker({
        deviceId: assignDeviceId,
        workerId: values.workerId,
        shiftEnd: values.shiftEnd,
        existingAssignment,
      })

      await onRefresh()

      setAssignDeviceId(null)

      toast.success('Penugasan perangkat diperbarui', {
        description: `${assignDeviceId} kini ditugaskan ke ${targetWorker?.fullName ?? 'personel terpilih'}.`,
      })
    } catch (error) {
      console.error('Gagal menugaskan perangkat:', error)

      toast.error('Gagal menugaskan perangkat', {
        description:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat menyimpan penugasan perangkat.',
      })
    } finally {
      setAssignSaving(false)
    }
  }

  async function handleEndAssignment() {
    if (!assignDeviceId) return

    const existingAssignment = assignmentsByDevice.get(assignDeviceId)
    if (!existingAssignment) return

    setAssignSaving(true)

    try {
      await endDeviceAssignment(existingAssignment)
      await onRefresh()

      setAssignDeviceId(null)

      toast.success('Shift perangkat diakhiri', {
        description: `${assignDeviceId} kini tidak lagi ditugaskan ke personel.`,
      })
    } catch (error) {
      console.error('Gagal mengakhiri penugasan perangkat:', error)

      toast.error('Gagal mengakhiri shift', {
        description:
          error instanceof Error
            ? error.message
            : 'Terjadi kesalahan saat mengakhiri shift perangkat.',
      })
    } finally {
      setAssignSaving(false)
    }
  }

  const activeAssignDialogAssignment = assignDeviceId
    ? (assignmentsByDevice.get(assignDeviceId) ?? null)
    : null
  const activeAssignDialogWorker = activeAssignDialogAssignment
    ? (workersById.get(activeAssignDialogAssignment.workerId) ?? null)
    : null

  const activeSimulatorAssignment = simulatorDeviceId
    ? (assignmentsByDevice.get(simulatorDeviceId) ?? null)
    : null
  const activeSimulatorWorker = activeSimulatorAssignment
    ? (workersById.get(activeSimulatorAssignment.workerId) ?? null)
    : null


  return (
    <div className="grid gap-4">
      <section className="grid gap-4 sm:grid-cols-2">
        <Card className="gap-2 p-4 sm:p-5">
          <span className="text-sm text-muted-foreground">
            Perangkat terdaftar
          </span>
          <strong className="text-2xl font-semibold text-foreground">
            {dataStatus === 'loaded' ? devices.length : '—'}
          </strong>
        </Card>

        <Card className="gap-2 p-4 sm:p-5">
          <span className="text-sm text-muted-foreground">
            Terlihat dalam 15 menit
          </span>
          <strong className="text-2xl font-semibold text-foreground">
            {dataStatus === 'loaded' ? recentlySeenCount : '—'}
          </strong>
        </Card>
      </section>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between border-b border-border p-4 sm:p-5">
          <div className="grid gap-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Radio size={18} className="text-muted-foreground" />
              Status perangkat
            </CardTitle>
            <CardDescription>
              Kelola registrasi perangkat dan pantau status komunikasinya.
            </CardDescription>
          </div>

          <Button
            size="lg"
            variant={showForm ? 'secondary' : 'default'}
            onClick={() => setShowForm(!showForm)}
          >
            {showForm ? <X size={16} /> : <Plus size={16} />}
            {showForm ? 'Tutup' : 'Tambah perangkat'}
          </Button>
        </CardHeader>

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="grid gap-3 border-b border-border bg-muted/20 p-4 sm:p-5"
          >
            <div className="grid gap-1">
              <label htmlFor="device-id" className="text-sm font-medium">
                ID Perangkat
              </label>
              <Input
                id="device-id"
                placeholder="Contoh: GPS-006"
                value={deviceId}
                onChange={(event) => setDeviceId(event.target.value)}
                required
                disabled={saving}
              />
              <p className="text-xs text-muted-foreground">
                Gunakan ID unik untuk setiap perangkat.
              </p>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                size="lg"
                disabled={saving || !deviceId.trim()}
              >
                {saving ? 'Menyimpan...' : 'Simpan perangkat'}
              </Button>
            </div>
          </form>
        )}

        {devices.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-180 border-collapse text-left text-sm">
              <thead className="bg-muted/30">
                <tr className="border-y border-border text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Perangkat</th>
                  <th className="px-4 py-3 font-medium">
                    Personel / shift aktif
                  </th>
                  <th className="px-4 py-3 font-medium">Baterai</th>
                  <th className="px-4 py-3 font-medium">Lokasi terkini</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/70">
                {devices.map((device) => {
                  const assignment = assignmentsByDevice.get(device.id)
                  const worker = assignment
                    ? workersById.get(assignment.workerId)
                    : undefined
                  const fix = latestFixByDevice.get(device.id)
                  const matchedZones = fix
                    ? findZonesContainingPoint(fix.geometry.coordinates, zones)
                    : []
                  const isFresh = fix
                    ? isDeviceRecentlySeen(fix.timestamp)
                    : false

                  return (
                    <tr className="hover:bg-muted/30" key={device.id}>
                      <td className="px-4 py-3 font-mono font-medium">
                        {device.id}
                      </td>

                      <td className="px-4 py-3">
                        <strong className="block font-medium">
                          {worker?.fullName ?? 'Tidak ada assignment aktif'}
                        </strong>
                        <span className="text-xs text-muted-foreground">
                          {assignment
                            ? `${new Date(
                                assignment.shiftStart,
                              ).toLocaleString('id-ID')} – ${
                                assignment.shiftEnd
                                  ? new Date(
                                      assignment.shiftEnd,
                                    ).toLocaleString('id-ID')
                                  : 'berlanjut'
                              }`
                            : '—'}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2">
                          <Battery size={16} />
                          {device.battery === null
                            ? '—'
                            : `${device.battery}%`}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {fix ? (
                          <div className="grid gap-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {matchedZones.length > 0 ? (
                                matchedZones.map((zone) => (
                                  <span
                                    key={zone.id}
                                    className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${alertBadgeClasses(
                                      getZoneAlertLevel(zone),
                                    )}`}
                                  >
                                    {zone.id}
                                    {zone.severity ? ` · ${zone.severity}` : ''}
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs font-medium text-muted-foreground">
                                  Di luar zona aktif
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-xs text-foreground">
                              {fix.geometry.coordinates[1].toFixed(5)},{' '}
                              {fix.geometry.coordinates[0].toFixed(5)}
                            </span>
                            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <span>{formatTime(fix.timestamp)}</span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  isFresh
                                    ? 'bg-emerald-500/10 text-emerald-700 dark:bg-[#48d5a3]/15 dark:text-[#48d5a3]'
                                    : 'bg-muted/50 text-muted-foreground'
                                }`}
                              >
                                {isFresh ? 'Aktif' : 'Terakhir'}
                              </span>
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Belum ada lokasi GPS
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            title={
                              assignment
                                ? 'Kelola atau ganti penugasan personel'
                                : 'Tugaskan perangkat ke personel'
                            }
                            aria-label={
                              assignment
                                ? `Kelola penugasan perangkat ${device.id}`
                                : `Tugaskan perangkat ${device.id}`
                            }
                            onClick={() => setAssignDeviceId(device.id)}
                          >
                            {assignment ? (
                              <UserCheck size={15} />
                            ) : (
                              <UserPlus size={15} />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            disabled={!assignment || !worker}
                            title={
                              assignment && worker
                                ? `Simulasikan perangkat (${worker.fullName})`
                                : 'Tugaskan perangkat ke personel aktif terlebih dahulu'
                            }
                            aria-label={`Simulasikan perangkat ${device.id}`}
                            onClick={() => setSimulatorDeviceId(device.id)}
                          >
                            <MapPin size={15} />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={deletingId === device.id}
                            onClick={() => setDeleteTarget(device.id)}
                            aria-label={`Hapus perangkat ${device.id}`}
                          >
                            <Trash2 size={16} className="text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <CardContent className="grid min-h-36 place-content-center justify-items-center gap-2 p-5 text-center">
            <Radio size={22} className="text-muted-foreground" />
            <strong className="text-sm font-medium">
              {dataStatus === 'loading'
                ? 'Memuat perangkat...'
                : dataStatus === 'error'
                  ? 'Data perangkat tidak tersedia'
                  : 'Belum ada perangkat terdaftar'}
            </strong>
            <span className="text-sm text-muted-foreground">
              {dataStatus === 'error'
                ? 'Periksa koneksi Supabase dan kebijakan akses public.device.'
                : 'Tambahkan perangkat untuk mulai mengelolanya.'}
            </span>
          </CardContent>
        )}
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Hapus perangkat"
        description={
          deleteTarget
            ? `Apakah kamu yakin ingin menghapus perangkat ${deleteTarget}? Tindakan ini tidak dapat dibatalkan.`
            : 'Apakah kamu yakin ingin menghapus perangkat ini?'
        }
        confirmLabel="Hapus perangkat"
        loading={deletingId !== null}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deletingId) setDeleteTarget(null)
        }}
      />

      <VirtualDeviceSimulator
        open={simulatorDeviceId !== null}
        deviceId={simulatorDeviceId ?? ''}
        workerName={activeSimulatorWorker?.fullName ?? null}
        workerRole={
          activeSimulatorWorker
            ? [activeSimulatorWorker.roleTitle, activeSimulatorWorker.company]
                .filter(Boolean)
                .join(' · ') || null
            : null
        }
        saving={simulatorSaving}
        zones={zones}
        onClose={() => {
          if (!simulatorSaving) setSimulatorDeviceId(null)
        }}
        onSubmit={handleSimulationSubmit}
      />

      <DeviceAssignmentDialog
        key={assignDeviceId ?? 'closed'}
        open={assignDeviceId !== null}
        deviceId={assignDeviceId ?? ''}
        currentAssignment={activeAssignDialogAssignment}
        currentWorker={activeAssignDialogWorker}
        workers={workers}
        activeAssignments={assignments}
        saving={assignSaving}
        onClose={() => {
          if (!assignSaving) setAssignDeviceId(null)
        }}
        onAssign={handleAssignSubmit}
        onEndAssignment={handleEndAssignment}
      />
    </div>
  )
}
