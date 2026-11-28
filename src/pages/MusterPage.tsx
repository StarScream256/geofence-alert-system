import { CircleHelp, LogIn, LogOut, Siren } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import type { SafetyEvent, Worker } from '../types'

type Props = {
  workers: Worker[]
  events: SafetyEvent[]
  loading: boolean
  dataStatus: 'loading' | 'loaded' | 'error'
}

export function MusterPage({ workers, events, loading, dataStatus }: Props) {
  const activeWorkers = workers.filter((worker) => worker.active)
  const latestCheckInByDevice = new Map<string, SafetyEvent>()
  events
    .filter((event) => event.type === 'CHECK_IN' || event.type === 'CHECK_OUT')
    .sort((left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp))
    .forEach((event) => {
      if (!latestCheckInByDevice.has(event.deviceId)) {
        latestCheckInByDevice.set(event.deviceId, event)
      }
    })

  const checkedInCount = activeWorkers.filter(
    (worker) => worker.deviceId && latestCheckInByDevice.get(worker.deviceId)?.type === 'CHECK_IN',
  ).length

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Personel aktif', String(activeWorkers.length)],
          ['Check-in terbaru', dataStatus === 'loaded' ? String(checkedInCount) : '—'],
          ['Belum terkonfirmasi', dataStatus === 'loaded' ? String(activeWorkers.length - checkedInCount) : '—'],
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
            <Siren size={18} className="text-muted-foreground" aria-hidden="true" />
            Roll-call dari event perangkat
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Hanya event CHECK_IN dan CHECK_OUT terbaru per perangkat yang dihitung.
          </p>
        </CardHeader>
        {activeWorkers.length ? (
          <CardContent className="grid gap-0 px-4 sm:px-5">
            {activeWorkers.map((worker) => {
              const event = worker.deviceId
                ? latestCheckInByDevice.get(worker.deviceId)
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
                    {event?.type === 'CHECK_IN' ? (
                      <LogIn size={16} aria-hidden="true" />
                    ) : event?.type === 'CHECK_OUT' ? (
                      <LogOut size={16} aria-hidden="true" />
                    ) : (
                      <CircleHelp size={16} aria-hidden="true" />
                    )}
                    {event?.type === 'CHECK_IN'
                      ? 'Check-in tercatat'
                      : event?.type === 'CHECK_OUT'
                        ? 'Check-out tercatat'
                        : 'Belum ada konfirmasi'}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {event
                      ? `${event.zoneId ?? 'Lokasi tidak tercatat'} · ${new Date(
                          event.timestamp,
                        ).toLocaleString('id-ID')}`
                      : 'Tidak ada event check-in/out dalam 24 jam terakhir'}
                  </span>
                </article>
              )
            })}
          </CardContent>
        ) : (
          <CardContent className="grid min-h-40 place-content-center justify-items-center gap-2 p-5 text-center">
            <CircleHelp size={22} className="text-muted-foreground" aria-hidden="true" />
            <strong className="text-sm font-medium text-foreground">
              {loading ? 'Memuat data roll-call...' : 'Belum ada personel aktif'}
            </strong>
            <span className="text-sm text-muted-foreground">
              Tidak ada kehadiran yang dibuat atau dikonfirmasi secara lokal.
            </span>
          </CardContent>
        )}
      </Card>
    </div>
  )
}
