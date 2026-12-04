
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
import type { ActiveAssignment, Device, Worker, Zone } from '../types'

type Props = {
  devices: Device[]
  assignments: ActiveAssignment[]
  workers: Worker[]
  zones: Zone[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onRefresh: () => Promise<unknown> | unknown
}

function formatTime(value: string | null) {
  if (!value) return 'Belum pernah berkomunikasi'
  return new Date(value).toLocaleString('id-ID')
}

export function DevicesPage({
  devices,
  assignments,
  workers,
  dataStatus,
  zones,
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
            className={`dark:text-secondary! ${
              showForm ? 'dark:text-secondary-foreground!' : ''
            }`}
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
                className="dark:text-secondary!"
              >
                {saving ? 'Menyimpan...' : 'Simpan perangkat'}
              </Button>
            </div>
          </form>
        )}

        {devices.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-232 border-collapse text-left text-sm">
              <thead className="bg-muted/30">
                <tr className="border-y border-border text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Perangkat</th>
                  <th className="px-4 py-3 font-medium">
                    Personel / shift aktif
                  </th>
                  <th className="px-4 py-3 font-medium">Baterai</th>
                  <th className="px-4 py-3 font-medium">Komunikasi</th>
                  <th className="px-4 py-3 font-medium">State perangkat</th>
                  <th className="px-4 py-3 font-medium">Versi zona</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/70">
                {devices.map((device) => {
                  const assignment = assignmentsByDevice.get(device.id)
                  const worker = assignment
                    ? workersById.get(assignment.workerId)
                    : undefined
                  const isOnline = isDeviceRecentlySeen(device.lastSeen)

                  return (
                    <tr className="hover:bg-muted/30" key={device.id}>
                      <td className="px-4 py-3 font-mono font-medium">
                        {device.id}
                      </td>

                      <td className="px-4 py-3">
                        <strong className="block font-medium">
                          {worker?.fullName ?? 'Tidak ada assignment aktif'}
                        </strong>
                        <span className="text-muted-foreground">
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
                        <strong className="block font-medium">
                          {isOnline ? 'Terhubung' : 'Tidak terkini'}
                        </strong>
                        <span className="text-muted-foreground">
                          {formatTime(device.lastSeen)}
                        </span>
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {device.state ?? 'Tidak tersedia'}
                      </td>

                      <td className="px-4 py-3 text-muted-foreground">
                        {device.zonesVersionSynced ?? 'Tidak tersedia'}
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
                            title="Simulasikan perangkat"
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
