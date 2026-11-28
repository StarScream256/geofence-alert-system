import { Battery, Radio } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { isDeviceRecentlySeen } from '../data/operational'
import type { ActiveAssignment, Device, Worker } from '../types'

type Props = {
  devices: Device[]
  assignments: ActiveAssignment[]
  workers: Worker[]
  dataStatus: 'loading' | 'loaded' | 'error'
}

function formatTime(value: string | null) {
  if (!value) return 'Belum pernah berkomunikasi'
  return new Date(value).toLocaleString('id-ID')
}

export function DevicesPage({ devices, assignments, workers, dataStatus }: Props) {
  const assignmentsByDevice = new Map<string, ActiveAssignment>()
  assignments.forEach((assignment) => {
    if (!assignmentsByDevice.has(assignment.deviceId)) {
      assignmentsByDevice.set(assignment.deviceId, assignment)
    }
  })
  const workersById = new Map(workers.map((worker) => [worker.id, worker]))
  const recentlySeenCount = devices.filter((device) => isDeviceRecentlySeen(device.lastSeen)).length

  return (
    <div className="grid gap-4">
      <section className="grid gap-4 sm:grid-cols-2">
        <Card className="gap-2 p-4 sm:p-5">
          <span className="text-sm text-muted-foreground">Perangkat terdaftar</span>
          <strong className="text-2xl font-semibold text-foreground">
            {dataStatus === 'loaded' ? devices.length : '—'}
          </strong>
        </Card>
        <Card className="gap-2 p-4 sm:p-5">
          <span className="text-sm text-muted-foreground">Terlihat dalam 15 menit</span>
          <strong className="text-2xl font-semibold text-foreground">
            {dataStatus === 'loaded' ? recentlySeenCount : '—'}
          </strong>
        </Card>
      </section>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="border-b border-border p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Radio size={18} className="text-muted-foreground" aria-hidden="true" />
            Status perangkat
          </CardTitle>
          <CardDescription className="text-sm">
            Data dari public.device dan assignment shift yang sedang berlaku. Secret hash tidak
            pernah diminta oleh aplikasi.
          </CardDescription>
        </CardHeader>
        {devices.length ? (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-232 border-collapse text-left text-sm">
              <thead className="bg-muted/30">
                <tr className="border-y border-border text-sm text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Perangkat</th>
                  <th className="px-4 py-3 font-medium">Personel / shift aktif</th>
                  <th className="px-4 py-3 font-medium">Baterai</th>
                  <th className="px-4 py-3 font-medium">Komunikasi</th>
                  <th className="px-4 py-3 font-medium">State perangkat</th>
                  <th className="px-4 py-3 font-medium">Versi zona</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {devices.map((device) => {
                  const assignment = assignmentsByDevice.get(device.id)
                  const worker = assignment ? workersById.get(assignment.workerId) : undefined
                  const isOnline = isDeviceRecentlySeen(device.lastSeen)
                  return (
                    <tr className="hover:bg-muted/30" key={device.id}>
                      <td className="px-4 py-3 font-mono font-medium text-foreground">{device.id}</td>
                      <td className="px-4 py-3">
                        <strong className="block font-medium text-foreground">
                          {worker?.fullName ?? 'Tidak ada assignment aktif'}
                        </strong>
                        <span className="text-sm text-muted-foreground">
                          {assignment
                            ? `${new Date(assignment.shiftStart).toLocaleString('id-ID')} – ${
                                assignment.shiftEnd
                                  ? new Date(assignment.shiftEnd).toLocaleString('id-ID')
                                  : 'berlanjut'
                              }`
                            : '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2 text-foreground">
                          <Battery size={16} aria-hidden="true" />
                          {device.battery === null ? '—' : `${device.battery}%`}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <strong className="block font-medium text-foreground">
                          {isOnline ? 'Terhubung' : 'Tidak terkini'}
                        </strong>
                        <span className="text-sm text-muted-foreground">
                          {formatTime(device.lastSeen)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {device.state ?? 'Tidak tersedia'}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {device.zonesVersionSynced ?? 'Tidak tersedia'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <CardContent className="grid min-h-36 place-content-center justify-items-center gap-2 p-5 text-center">
            <Radio size={22} className="text-muted-foreground" aria-hidden="true" />
            <strong className="text-sm font-medium text-foreground">
              {dataStatus === 'loading'
                ? 'Memuat perangkat...'
                : dataStatus === 'error'
                  ? 'Data perangkat tidak tersedia'
                  : 'Belum ada perangkat terdaftar'}
            </strong>
            <span className="text-sm text-muted-foreground">
              Periksa kebijakan akses public.device dan assignment.
            </span>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
