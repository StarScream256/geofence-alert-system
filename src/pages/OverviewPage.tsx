import {
  ArrowDownToLine,
  ArrowRight,
  ClipboardCheck,
  Layers3,
  Map,
  Shield,
  ShieldAlert,
  Users,
  Wifi,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import { WorkerStatusBadge } from '../components/WorkerStatusBadge'
import { WorkerTable } from '../components/WorkerTable'
import type { CurrentPosition, PageKey, SafetyEvent, Worker, Zone } from '../types'

type Props = {
  workers: Worker[]
  dataStatus: 'loading' | 'loaded' | 'error'
  operationalStatus: 'loading' | 'loaded' | 'error'
  activeWorkerCount: number
  assignedWorkerCount: number
  activeDeviceCount: number
  workersInWarningOrDanger: number
  zones: Zone[]
  positions: CurrentPosition[]
  events: SafetyEvent[]
  onNavigate: (page: PageKey) => void
  onExport: () => void
}

type Metric = {
  label: string
  value: string
  detail: string
  icon: LucideIcon
  warning?: boolean
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function OverviewPage({
  workers,
  dataStatus,
  operationalStatus,
  activeWorkerCount,
  assignedWorkerCount,
  activeDeviceCount,
  workersInWarningOrDanger,
  zones,
  positions,
  events,
  onNavigate,
  onExport,
}: Props) {
  const activeWorkers = workers.filter((worker) => worker.active)
  const metrics: Metric[] = [
    {
      label: 'Personel aktif',
      value: dataStatus === 'loaded' ? String(activeWorkerCount) : '—',
      detail: 'public.worker',
      icon: Users,
    },
    {
      label: 'Ditugaskan ke perangkat',
      value: operationalStatus === 'loaded' ? String(assignedWorkerCount) : '—',
      detail: 'Assignment shift aktif',
      icon: Wifi,
    },
    {
      label: 'Perangkat aktif',
      value: operationalStatus === 'loaded' ? String(activeDeviceCount) : '—',
      detail: 'Komunikasi ≤ 15 menit',
      icon: Shield,
    },
    {
      label: 'Peringatan keselamatan',
      value: operationalStatus === 'loaded' ? String(workersInWarningOrDanger) : '—',
      detail: 'Warning atau danger terbaru',
      icon: ShieldAlert,
      warning: workersInWarningOrDanger > 0,
    },
    {
      label: 'Zona aktif',
      value: operationalStatus === 'loaded' ? String(zones.length) : '—',
      detail: 'Berlaku saat ini',
      icon: Layers3,
    },
  ]

  const quickActions: {
    label: string
    description: string
    page: PageKey
    icon: LucideIcon
  }[] = [
    {
      label: 'Pemeriksaan clearance',
      description: 'Status event terbaru per perangkat',
      page: 'clearance',
      icon: ShieldAlert,
    },
    {
      label: 'Roll-call',
      description: 'Event check-in dan check-out',
      page: 'muster',
      icon: Users,
    },
    {
      label: 'Kelola zona',
      description: 'Zona PostGIS dari Supabase',
      page: 'zones',
      icon: Layers3,
    },
  ]

  return (
    <div className="grid gap-4">
      <section
        className="grid gap-3 grid-cols-2 sm:grid-cols-2 md:grid-cols-3"
        aria-label="Ringkasan operasional"
      >
        {metrics.map(({ label, value, detail, icon: Icon, warning }) => (
          <Card key={label} className="gap-3 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-9 place-items-center rounded-lg border border-border bg-muted text-muted-foreground">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="max-w-28 text-right text-sm text-muted-foreground">{detail}</span>
            </div>
            <div className="grid gap-1">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <span
                className={`text-2xl font-semibold tracking-tight ${
                  warning ? 'text-primary' : 'text-foreground'
                }`}
              >
                {value}
              </span>
            </div>
          </Card>
        ))}
      </section>

      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(18rem,0.95fr)]">
        <div className="grid min-w-0 content-start gap-4">
          <Card className="gap-0 overflow-hidden">
            <CardHeader className="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Map size={18} className="text-muted-foreground" aria-hidden="true" />
                  Peta geofence aktif
                </CardTitle>
                <CardDescription className="text-sm">
                  Zona dan posisi terbaru dari database operasional
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => onNavigate('map')}>
                Buka peta <ArrowRight />
              </Button>
            </CardHeader>
            <div className="map-canvas map-canvas-overview">
              <LeafletGeofenceMap zones={zones} positions={positions} events={events.slice(0, 20)} />
            </div>
          </Card>

          <Card className="gap-0 overflow-hidden">
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardCheck size={18} className="text-muted-foreground" aria-hidden="true" />
                  Event keselamatan terbaru
                </CardTitle>
                <CardDescription className="text-sm">
                  Data event 24 jam terakhir dari Supabase
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('audit')}>
                Lihat audit <ArrowRight />
              </Button>
            </CardHeader>
            {events.length ? (
              <CardContent className="grid gap-0 px-4 sm:px-5">
                {events.slice(0, 5).map((event) => {
                  const worker = workers.find((record) => record.deviceId === event.deviceId)
                  return (
                    <article
                      key={event.eventId}
                      className="grid gap-2 border-b border-border py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    >
                      <div className="grid gap-1">
                        <strong className="text-sm font-medium text-foreground">
                          {event.type.replaceAll('_', ' ')}
                        </strong>
                        <span className="text-sm text-muted-foreground">
                          {worker?.fullName ?? event.deviceId}
                          {event.zoneId ? ` · ${event.zoneId} v${event.zoneVersion ?? '—'}` : ''}
                        </span>
                      </div>
                      <time className="text-sm text-muted-foreground" dateTime={event.timestamp}>
                        {formatTime(event.timestamp)}
                      </time>
                    </article>
                  )
                })}
              </CardContent>
            ) : (
              <CardContent className="grid min-h-32 place-content-center justify-items-center gap-2 p-5 text-center">
                <ClipboardCheck size={22} className="text-muted-foreground" aria-hidden="true" />
                <strong className="text-sm font-medium text-foreground">
                  {operationalStatus === 'loading'
                    ? 'Memuat event keselamatan...'
                    : 'Belum ada event keselamatan terbaru'}
                </strong>
                <span className="max-w-md text-sm text-muted-foreground">
                  Event akan muncul setelah perangkat mengirim data ke public.event.
                </span>
              </CardContent>
            )}
            <CardFooter className="border-t border-border pt-3">
              <span className="text-sm text-muted-foreground">
                Sumber: public.event · maksimal 100 event terakhir
              </span>
            </CardFooter>
          </Card>
        </div>

        <aside className="grid content-start gap-4">
          <Card className="gap-0">
            <CardHeader className="flex flex-row items-start justify-between gap-3 p-4 sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users size={18} className="text-muted-foreground" aria-hidden="true" />
                  Personel aktif
                </CardTitle>
                <CardDescription className="text-sm">
                  Roster dari public.worker
                </CardDescription>
              </div>
              <span className="grid min-w-8 place-items-center rounded-md border border-border bg-muted px-2 py-1 font-mono text-sm text-muted-foreground">
                {dataStatus === 'loaded' ? activeWorkers.length : '—'}
              </span>
            </CardHeader>
            <CardContent className="grid gap-2 px-4 pb-4 sm:px-5 sm:pb-5">
              {activeWorkers.slice(0, 4).map((worker) => (
                <article
                  className="grid gap-2 rounded-lg border border-border bg-background/40 p-3"
                  key={worker.id}
                >
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <WorkerStatusBadge active={worker.active} />
                    <span className="truncate text-sm text-muted-foreground">
                      {worker.deviceId ?? 'Belum ada assignment aktif'}
                    </span>
                  </div>
                  <div className="grid gap-1">
                    <strong className="truncate text-sm font-medium text-foreground">
                      {worker.fullName}
                    </strong>
                    <span className="truncate text-sm text-muted-foreground">
                      {worker.roleTitle || worker.company || 'Informasi jabatan tidak tersedia'}
                    </span>
                  </div>
                </article>
              ))}
              {dataStatus !== 'loaded' && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {dataStatus === 'loading'
                    ? 'Memuat data personel...'
                    : 'Data personel tidak tersedia.'}
                </p>
              )}
              {dataStatus === 'loaded' && activeWorkers.length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Tidak ada personel aktif.
                </p>
              )}
            </CardContent>
            <CardFooter className="border-t border-border pt-3">
              <Button
                variant="ghost"
                className="w-full justify-between"
                onClick={() => onNavigate('presence')}
              >
                Lihat daftar personel <ArrowRight />
              </Button>
            </CardFooter>
          </Card>

          <Card className="gap-0">
            <CardHeader className="p-4 sm:p-5">
              <CardTitle className="flex items-center gap-2 text-lg">
                <ClipboardCheck size={18} className="text-muted-foreground" aria-hidden="true" />
                Akses cepat
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-1 px-3 pb-3 sm:px-4 sm:pb-4">
              {quickActions.map(({ label, description, page, icon: Icon }) => (
                <Button
                  key={page}
                  variant="ghost"
                  className="h-auto w-full justify-start gap-3 rounded-lg border border-transparent px-3 py-3 text-left hover:border-border"
                  onClick={() => onNavigate(page)}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-muted text-muted-foreground">
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span className="grid min-w-0 flex-1 gap-1 whitespace-normal text-left">
                    <strong className="text-sm font-medium text-foreground">{label}</strong>
                    <small className="text-sm font-normal text-muted-foreground">
                      {description}
                    </small>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>
        </aside>
      </div>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
          <div className="grid gap-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users size={18} className="text-muted-foreground" aria-hidden="true" />
              Personel terdaftar
            </CardTitle>
            <CardDescription className="text-sm">
              Data personel dan assignment aktif dari Supabase
            </CardDescription>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="outline" size="sm" onClick={onExport} disabled={dataStatus !== 'loaded'}>
              <ArrowDownToLine /> Ekspor CSV
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('presence')}>
              Buka roster <ArrowRight />
            </Button>
          </div>
        </CardHeader>
        {dataStatus === 'loaded' && workers.length > 0 ? (
          <WorkerTable workers={workers.slice(0, 5)} />
        ) : (
          <CardContent className="grid min-h-36 place-content-center justify-items-center gap-2 p-5 text-center text-sm text-muted-foreground">
            {dataStatus === 'loading'
              ? 'Memuat data personel...'
              : dataStatus === 'error'
                ? 'Data worker belum tersedia.'
                : 'Belum ada personel terdaftar.'}
          </CardContent>
        )}
      </Card>
    </div>
  )
}
