import { useMemo } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
  Layers3,
  Map as MapIcon,
  Radio,
  ShieldAlert,
  ShieldCheck,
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
import { WorkerStatusBadge } from '../components/WorkerStatusBadge'
import {
  findZonesContainingPoint,
  getHighestAlertLevel,
  getZoneAlertLevel,
  type ZoneAlertLevel,
} from '../lib/geofence'
import type {
  ActiveAssignment,
  CurrentPosition,
  LatestDeviceFix,
  PageKey,
  SafetyEvent,
  Worker,
  Zone,
} from '../types'

type Props = {
  workers: Worker[]
  dataStatus: 'loading' | 'loaded' | 'error'
  operationalStatus: 'loading' | 'loaded' | 'error'
  activeWorkerCount: number
  assignedWorkerCount: number
  activeDeviceCount: number
  zones: Zone[]
  positions: CurrentPosition[]
  latestFixes: LatestDeviceFix[]
  assignments: ActiveAssignment[]
  events: SafetyEvent[]
  onNavigate: (page: PageKey) => void
}

type Metric = {
  label: string
  value: string
  detail: string
  icon: LucideIcon
  tone?: 'danger' | 'warning' | 'default'
}

type WorkerZoneAlert = {
  deviceId: string
  fullName: string
  roleTitle: string | null
  company: string | null
  timestamp: string
  matchedZones: Zone[]
  alertLevel: ZoneAlertLevel
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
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

export function OverviewPage({
  workers,
  dataStatus,
  operationalStatus,
  activeWorkerCount,
  assignedWorkerCount,
  activeDeviceCount,
  zones,
  positions,
  latestFixes,
  assignments,
  events,
  onNavigate,
}: Props) {
  const activeWorkers = workers.filter((worker) => worker.active)

  const workerAlerts = useMemo<WorkerZoneAlert[]>(() => {
    const workersById = new Map(workers.map((worker) => [worker.id, worker]))
    const assignmentsByDevice = new Map<string, ActiveAssignment>()
    assignments.forEach((assignment) => {
      if (!assignmentsByDevice.has(assignment.deviceId)) {
        assignmentsByDevice.set(assignment.deviceId, assignment)
      }
    })

    const byDevice = new Map<string, WorkerZoneAlert>()

    const evaluate = (
      deviceId: string,
      fullName: string,
      roleTitle: string | null,
      company: string | null,
      timestamp: string,
      coordinates: [number, number],
    ) => {
      const matchedZones = findZonesContainingPoint(coordinates, zones)
      const alertLevel =
        matchedZones.length > 0 ? getHighestAlertLevel(matchedZones) : 'SAFE'

      byDevice.set(deviceId, {
        deviceId,
        fullName,
        roleTitle,
        company,
        timestamp,
        matchedZones,
        alertLevel,
      })
    }

    positions.forEach((position) => {
      evaluate(
        position.deviceId,
        position.fullName,
        position.roleTitle,
        position.company,
        position.timestamp,
        position.geometry.coordinates,
      )
    })

    latestFixes.forEach((fix) => {
      const existing = byDevice.get(fix.deviceId)
      if (existing && Date.parse(existing.timestamp) >= Date.parse(fix.timestamp)) {
        return
      }

      const assignment = assignmentsByDevice.get(fix.deviceId)
      const worker = assignment ? workersById.get(assignment.workerId) : undefined

      evaluate(
        fix.deviceId,
        worker?.fullName ?? `Perangkat ${fix.deviceId}`,
        worker?.roleTitle ?? null,
        worker?.company ?? null,
        fix.timestamp,
        fix.geometry.coordinates,
      )
    })

    return Array.from(byDevice.values())
      .filter((entry) => entry.alertLevel === 'DANGER' || entry.alertLevel === 'WARNING')
      .sort((left, right) => {
        if (left.alertLevel !== right.alertLevel) {
          return left.alertLevel === 'DANGER' ? -1 : 1
        }
        return Date.parse(right.timestamp) - Date.parse(left.timestamp)
      })
  }, [assignments, latestFixes, positions, workers, zones])

  const workersInDangerCount = workerAlerts.filter(
    (entry) => entry.alertLevel === 'DANGER',
  ).length
  const workersInWarningCount = workerAlerts.filter(
    (entry) => entry.alertLevel === 'WARNING',
  ).length

  const metrics: Metric[] = [
    {
      label: 'Personel dalam bahaya',
      value: operationalStatus === 'loaded' ? String(workersInDangerCount) : '—',
      detail: 'Di dalam zona Bahaya',
      icon: ShieldAlert,
      tone: workersInDangerCount > 0 ? 'danger' : 'default',
    },
    {
      label: 'Personel waspada',
      value: operationalStatus === 'loaded' ? String(workersInWarningCount) : '—',
      detail: 'Di dalam zona Waspada',
      icon: AlertTriangle,
      tone: workersInWarningCount > 0 ? 'warning' : 'default',
    },
    {
      label: 'Personel aktif',
      value: dataStatus === 'loaded' ? String(activeWorkerCount) : '—',
      detail:
        operationalStatus === 'loaded'
          ? `${assignedWorkerCount} memegang perangkat`
          : 'public.worker',
      icon: Users,
    },
    {
      label: 'Perangkat aktif',
      value: operationalStatus === 'loaded' ? String(activeDeviceCount) : '—',
      detail: 'Komunikasi ≤ 15 menit',
      icon: Wifi,
    },
    {
      label: 'Zona aktif',
      value: operationalStatus === 'loaded' ? String(zones.length) : '—',
      detail: 'Polygon geofence berlaku',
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
      label: 'Peta situasional',
      description: 'Pantau posisi personel & isi polygon',
      page: 'map',
      icon: MapIcon,
    },
    {
      label: 'Zona geofence',
      description: 'Gambar atau ubah polygon zona aktif',
      page: 'zones',
      icon: Layers3,
    },
    {
      label: 'Perangkat & simulasi',
      description: 'Tugaskan perangkat dan simulasi lokasi',
      page: 'devices',
      icon: Radio,
    },
    {
      label: 'Daftar personel',
      description: 'Kelola data pekerja dan status shift',
      page: 'presence',
      icon: Users,
    },
  ]

  const safetyEvents = events.filter((event) =>
    ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(event.type),
  )

  return (
    <div className="grid gap-4">
      <section
        className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-5"
        aria-label="Ringkasan operasional"
      >
        {metrics.map(({ label, value, detail, icon: Icon, tone = 'default' }) => (
          <Card
            key={label}
            className={`gap-3 p-4 sm:p-5 ${
              tone === 'danger'
                ? 'border-red-500/35 bg-red-500/5 dark:border-[#ff8580]/40 dark:bg-[#ff8580]/5'
                : tone === 'warning'
                  ? 'border-amber-500/35 bg-amber-500/5 dark:border-[#ffb84f]/40 dark:bg-[#ffb84f]/5'
                  : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <span
                className={`grid size-9 place-items-center rounded-lg border ${
                  tone === 'danger'
                    ? 'border-red-500/35 bg-red-500/10 text-red-600 dark:border-[#ff8580]/40 dark:bg-[#ff8580]/15 dark:text-[#ff8580]'
                    : tone === 'warning'
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:border-[#ffb84f]/40 dark:bg-[#ffb84f]/15 dark:text-[#ffb84f]'
                      : 'border-border bg-muted text-muted-foreground'
                }`}
              >
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="max-w-28 text-right text-xs text-muted-foreground">
                {detail}
              </span>
            </div>
            <div className="grid gap-1">
              <p className="text-sm font-medium text-muted-foreground">{label}</p>
              <span
                className={`text-2xl font-semibold tracking-tight ${
                  tone === 'danger'
                    ? 'text-red-600 dark:text-[#ff8580]'
                    : tone === 'warning'
                      ? 'text-amber-600 dark:text-[#ffb84f]'
                      : 'text-foreground'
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
                  <ShieldAlert
                    size={18}
                    className={
                      workersInDangerCount > 0
                        ? 'text-[#ff8580]'
                        : 'text-muted-foreground'
                    }
                    aria-hidden="true"
                  />
                  Personel dalam zona bahaya & waspada
                </CardTitle>
                <CardDescription className="text-sm">
                  {operationalStatus === 'loaded'
                    ? `${workersInDangerCount} bahaya · ${workersInWarningCount} waspada berdasarkan posisi terakhir`
                    : 'Mengevaluasi posisi personel terhadap zona aktif...'}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => onNavigate('map')}>
                Buka peta <ArrowRight />
              </Button>
            </CardHeader>

            {workerAlerts.length > 0 ? (
              <CardContent className="grid gap-0 px-4 sm:px-5">
                {workerAlerts.map((entry) => (
                  <article
                    key={entry.deviceId}
                    className="grid gap-2 border-b border-border py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                  >
                    <div className="grid gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong className="text-sm font-medium text-foreground">
                          {entry.fullName}
                        </strong>
                        <span className="font-mono text-xs text-muted-foreground">
                          {entry.deviceId}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {entry.matchedZones.map((zone) => (
                          <span
                            key={zone.id}
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${alertBadgeClasses(
                              getZoneAlertLevel(zone),
                            )}`}
                          >
                            {zone.id}
                            {zone.severity ? ` · ${zone.severity}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                    <time
                      className="text-xs text-muted-foreground"
                      dateTime={entry.timestamp}
                    >
                      {formatTime(entry.timestamp)}
                    </time>
                  </article>
                ))}
              </CardContent>
            ) : (
              <CardContent className="grid min-h-36 place-content-center justify-items-center gap-2 p-5 text-center">
                <ShieldCheck
                  size={24}
                  className="text-[#48d5a3]"
                  aria-hidden="true"
                />
                <strong className="text-sm font-medium text-foreground">
                  {operationalStatus === 'loading'
                    ? 'Memeriksa status keselamatan...'
                    : 'Tidak ada personel di zona bahaya atau waspada'}
                </strong>
                <span className="max-w-md text-xs text-muted-foreground">
                  Semua posisi perangkat terakhir berada di luar zona berisiko tinggi.
                </span>
              </CardContent>
            )}
          </Card>

          <Card className="gap-0 overflow-hidden">
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ClipboardCheck
                    size={18}
                    className="text-muted-foreground"
                    aria-hidden="true"
                  />
                  Event geofence terbaru
                </CardTitle>
                <CardDescription className="text-sm">
                  Perpindahan masuk dan keluar zona 24 jam terakhir
                </CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => onNavigate('map')}>
                Lihat di peta <ArrowRight />
              </Button>
            </CardHeader>
            {safetyEvents.length ? (
              <CardContent className="grid gap-0 px-4 sm:px-5">
                {safetyEvents.slice(0, 6).map((event) => {
                  const worker = workers.find(
                    (record) => record.deviceId === event.deviceId,
                  )
                  const isDanger = event.type.includes('DANGER')
                  const isWarning = event.type.includes('WARNING')
                  return (
                    <article
                      key={event.eventId}
                      className="grid gap-2 border-b border-border py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                    >
                      <div className="grid gap-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                              isDanger
                                ? alertBadgeClasses('DANGER')
                                : isWarning
                                  ? alertBadgeClasses('WARNING')
                                  : alertBadgeClasses('SAFE')
                            }`}
                          >
                            {event.type.replaceAll('_', ' ')}
                          </span>
                          <strong className="text-sm font-medium text-foreground">
                            {worker?.fullName ?? event.deviceId}
                          </strong>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {event.zoneId
                            ? `Zona ${event.zoneId} v${event.zoneVersion ?? '—'}`
                            : event.deviceId}
                        </span>
                      </div>
                      <time
                        className="text-xs text-muted-foreground"
                        dateTime={event.timestamp}
                      >
                        {formatTime(event.timestamp)}
                      </time>
                    </article>
                  )
                })}
              </CardContent>
            ) : (
              <CardContent className="grid min-h-32 place-content-center justify-items-center gap-2 p-5 text-center">
                <ClipboardCheck
                  size={22}
                  className="text-muted-foreground"
                  aria-hidden="true"
                />
                <strong className="text-sm font-medium text-foreground">
                  {operationalStatus === 'loading'
                    ? 'Memuat event geofence...'
                    : 'Belum ada event geofence terbaru'}
                </strong>
                <span className="max-w-md text-xs text-muted-foreground">
                  Event akan tercatat otomatis saat perangkat masuk atau keluar polygon zona.
                </span>
              </CardContent>
            )}
            <CardFooter className="border-t border-border pt-3">
              <span className="text-xs text-muted-foreground">
                Sumber: public.event · 24 jam terakhir
              </span>
            </CardFooter>
          </Card>
        </div>

        <aside className="grid content-start gap-4">
          <Card className="gap-0">
            <CardHeader className="p-4 sm:p-5">
              <CardTitle className="flex items-center gap-2 text-lg">
                <ClipboardCheck
                  size={18}
                  className="text-muted-foreground"
                  aria-hidden="true"
                />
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
                  <span className="grid min-w-0 flex-1 gap-0.5 whitespace-normal text-left">
                    <strong className="text-sm font-medium text-foreground">
                      {label}
                    </strong>
                    <small className="text-xs font-normal text-muted-foreground">
                      {description}
                    </small>
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground" />
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="gap-0">
            <CardHeader className="flex flex-row items-start justify-between gap-3 p-4 sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users
                    size={18}
                    className="text-muted-foreground"
                    aria-hidden="true"
                  />
                  Personel aktif
                </CardTitle>
                <CardDescription className="text-sm">
                  Ringkasan roster & perangkat shift
                </CardDescription>
              </div>
              <span className="grid min-w-8 place-items-center rounded-md border border-border bg-muted px-2 py-1 font-mono text-sm text-muted-foreground">
                {dataStatus === 'loaded' ? activeWorkers.length : '—'}
              </span>
            </CardHeader>
            <CardContent className="grid gap-2 px-4 pb-4 sm:px-5 sm:pb-5">
              {activeWorkers.slice(0, 4).map((worker) => (
                <article
                  className="grid gap-1.5 rounded-lg border border-border bg-background/40 p-3"
                  key={worker.id}
                >
                  <div className="flex min-w-0 items-center justify-between gap-3">
                    <WorkerStatusBadge active={worker.active} />
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {worker.deviceId ?? 'Belum ditugaskan'}
                    </span>
                  </div>
                  <div className="grid gap-0.5">
                    <strong className="truncate text-sm font-medium text-foreground">
                      {worker.fullName}
                    </strong>
                    <span className="truncate text-xs text-muted-foreground">
                      {worker.roleTitle ||
                        worker.company ||
                        'Informasi jabatan tidak tersedia'}
                    </span>
                  </div>
                </article>
              ))}
              {dataStatus !== 'loaded' && (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {dataStatus === 'loading'
                    ? 'Memuat data personel...'
                    : 'Data personel tidak tersedia.'}
                </p>
              )}
              {dataStatus === 'loaded' && activeWorkers.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">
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
        </aside>
      </div>
    </div>
  )
}
