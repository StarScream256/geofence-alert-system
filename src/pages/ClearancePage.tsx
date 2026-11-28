import { AlertTriangle, CircleHelp, ShieldAlert } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { getCurrentSafetyStates } from '../data/operational'
import type { SafetyEvent, Worker } from '../types'

type Props = {
  workers: Worker[]
  events: SafetyEvent[]
  loading: boolean
  dataStatus: 'loading' | 'loaded' | 'error'
}

export function ClearancePage({ workers, events, loading, dataStatus }: Props) {
  const activeWorkers = workers.filter((worker) => worker.active)
  const states = getCurrentSafetyStates(events)
  const warningCount = activeWorkers.filter(
    (worker) => worker.deviceId && states.get(worker.deviceId) === 'WARNING',
  ).length
  const dangerCount = activeWorkers.filter(
    (worker) => worker.deviceId && states.get(worker.deviceId) === 'DANGER',
  ).length

  const latestEventByDevice = new Map<string, SafetyEvent>()
  events
    .filter((event) =>
      ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(event.type),
    )
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
    .forEach((event) => {
      if (!latestEventByDevice.has(event.deviceId)) {
        latestEventByDevice.set(event.deviceId, event)
      }
    })

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Personel aktif', String(activeWorkers.length)],
          ['Peringatan', dataStatus === 'loaded' ? String(warningCount) : '—'],
          ['Bahaya', dataStatus === 'loaded' ? String(dangerCount) : '—'],
        ].map(([label, value]) => (
          <Card className="gap-2 p-4 sm:p-5" key={label}>
            <span className="text-sm text-muted-foreground">{label}</span>
            <strong className="text-2xl font-semibold text-foreground">{value}</strong>
          </Card>
        ))}
      </div>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="border-b border-border p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldAlert size={18} className="text-muted-foreground" aria-hidden="true" />
            Clearance dari event terbaru
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Status berdasarkan urutan event geofence per perangkat, bukan inferensi dari roster.
          </p>
        </CardHeader>
        {activeWorkers.length ? (
          <CardContent className="grid gap-0 px-4 sm:px-5">
            {activeWorkers.map((worker) => {
              const status = worker.deviceId ? states.get(worker.deviceId) : undefined
              const latestEvent = worker.deviceId
                ? latestEventByDevice.get(worker.deviceId)
                : undefined
              return (
                <article
                  className="grid gap-2 border-b border-border py-4 last:border-b-0 sm:grid-cols-[minmax(0,1.1fr)_minmax(9rem,0.8fr)_minmax(0,1fr)] sm:items-center"
                  key={worker.id}
                >
                  <div className="grid gap-1">
                    <strong className="text-sm font-medium text-foreground">{worker.fullName}</strong>
                    <span className="text-sm text-muted-foreground">
                      {worker.deviceId ?? 'Tidak ada assignment shift aktif'}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    {status === 'DANGER' || status === 'WARNING' ? (
                      <AlertTriangle size={16} aria-hidden="true" />
                    ) : (
                      <CircleHelp size={16} aria-hidden="true" />
                    )}
                    {status === 'DANGER'
                      ? 'Bahaya aktif menurut event'
                      : status === 'WARNING'
                        ? 'Peringatan aktif menurut event'
                        : status === 'SAFE'
                          ? 'Tidak ada bahaya aktif menurut event'
                          : 'Belum ada event status'}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {latestEvent
                      ? `${latestEvent.type.replaceAll('_', ' ')} · ${
                          latestEvent.zoneId ?? 'Zona tidak tercatat'
                        } · ${new Date(latestEvent.timestamp).toLocaleString('id-ID')}`
                      : 'Tidak ada event geofence dalam 24 jam terakhir'}
                  </span>
                </article>
              )
            })}
          </CardContent>
        ) : (
          <CardContent className="grid min-h-40 place-content-center justify-items-center gap-2 p-5 text-center">
            <CircleHelp size={22} className="text-muted-foreground" aria-hidden="true" />
            <strong className="text-sm font-medium text-foreground">
              {loading ? 'Memuat data clearance...' : 'Belum ada personel aktif'}
            </strong>
            <span className="text-sm text-muted-foreground">
              Data worker dan event berasal dari tabel Supabase.
            </span>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
