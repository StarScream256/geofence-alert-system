import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Battery,
  Layers3,
  LocateFixed,
  Map as MapIcon,
  Shield,
  Users,
} from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import {
  findZonesContainingPoint,
  getHighestAlertLevel,
  getZoneAlertLevel,
  type ZoneAlertLevel,
} from '../lib/geofence'
import { isDeviceRecentlySeen } from '../data/operational'
import type {
  ActiveAssignment,
  CurrentPosition,
  Device,
  LatestDeviceFix,
  PageKey,
  SafetyEvent,
  Worker,
  Zone,
} from '../types'

type Props = {
  zones: Zone[]
  positions: CurrentPosition[]
  latestFixes: LatestDeviceFix[]
  devices: Device[]
  assignments: ActiveAssignment[]
  workers: Worker[]
  events: SafetyEvent[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onNavigate: (page: PageKey) => void
}

type PositionScope = 'ALL_LATEST' | 'RECENT_15M'
type ZoneFilter = 'INSIDE_ANY' | 'ALL_POSITIONS' | string

type TrackedWorkerPosition = CurrentPosition & {
  matchedZones: Zone[]
  isAssigned: boolean
  isFresh: boolean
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

export function MapPage({
  zones,
  positions,
  latestFixes,
  devices,
  assignments,
  workers,
  events,
  dataStatus,
  // onNavigate,
}: Props) {
  const [positionScope, setPositionScope] = useState<PositionScope>('ALL_LATEST')
  const [zoneFilter, setZoneFilter] = useState<ZoneFilter>('INSIDE_ANY')
  const [focusZone, setFocusZone] = useState<{ id: string; request: number } | null>(null)
  const [focusPosition, setFocusPosition] = useState<{
    latitude: number
    longitude: number
    request: number
  } | null>(null)

  const siteBoundaries = zones.filter((zone) => zone.kind === 'SITE')
  const safetyEvents = events.filter((event) =>
    ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(event.type),
  )

  const trackedPositions = useMemo<TrackedWorkerPosition[]>(() => {
    const devicesById = new Map(devices.map((device) => [device.id, device]))
    const workersById = new Map(workers.map((worker) => [worker.id, worker]))
    const assignmentsByDevice = new Map<string, ActiveAssignment>()
    assignments.forEach((assignment) => {
      if (!assignmentsByDevice.has(assignment.deviceId)) {
        assignmentsByDevice.set(assignment.deviceId, assignment)
      }
    })

    const byDevice = new Map<string, TrackedWorkerPosition>()

    const buildEntry = (base: CurrentPosition, isAssigned: boolean): TrackedWorkerPosition => {
      const matchedZones = findZonesContainingPoint(base.geometry.coordinates, zones)
      const alertLevel =
        matchedZones.length > 0 ? getHighestAlertLevel(matchedZones) : 'SAFE'
      const isFresh = isDeviceRecentlySeen(base.timestamp)

      return {
        ...base,
        matchedZones,
        isAssigned,
        isFresh,
        alertLevel,
        zoneLabels: matchedZones.map((zone) => zone.id),
      }
    }

    // Start with live positions from get_current_positions()
    positions.forEach((position) => {
      byDevice.set(position.deviceId, buildEntry(position, position.workerId !== null))
    })

    // Merge latest simulated/recorded fixes from public.fix_log
    latestFixes.forEach((fix) => {
      const existing = byDevice.get(fix.deviceId)
      if (existing && Date.parse(existing.timestamp) >= Date.parse(fix.timestamp)) {
        return
      }

      const device = devicesById.get(fix.deviceId)
      const assignment = assignmentsByDevice.get(fix.deviceId)
      const worker = assignment ? workersById.get(assignment.workerId) : undefined

      byDevice.set(
        fix.deviceId,
        buildEntry(
          {
            deviceId: fix.deviceId,
            workerId: worker?.id ?? null,
            fullName: worker?.fullName ?? `Perangkat ${fix.deviceId}`,
            roleTitle: worker?.roleTitle ?? null,
            company: worker?.company ?? null,
            shiftStart: assignment?.shiftStart ?? null,
            shiftEnd: assignment?.shiftEnd ?? null,
            battery: device?.battery ?? null,
            lastSeen: device?.lastSeen ?? fix.timestamp,
            zonesVersionSynced: device?.zonesVersionSynced ?? null,
            deviceState: device?.state ?? null,
            timestamp: fix.timestamp,
            geometry: fix.geometry,
            accuracy: fix.accuracy,
          },
          Boolean(worker),
        ),
      )
    })

    return Array.from(byDevice.values()).sort((left, right) => {
      const severityWeight = (level: ZoneAlertLevel, inZone: boolean) => {
        if (!inZone) return 0
        if (level === 'DANGER') return 3
        if (level === 'WARNING') return 2
        return 1
      }
      const weightDiff =
        severityWeight(right.alertLevel, right.matchedZones.length > 0) -
        severityWeight(left.alertLevel, left.matchedZones.length > 0)
      if (weightDiff !== 0) return weightDiff
      return Date.parse(right.timestamp) - Date.parse(left.timestamp)
    })
  }, [assignments, devices, latestFixes, positions, workers, zones])

  const visiblePositions = useMemo(() => {
    if (positionScope === 'RECENT_15M') {
      return trackedPositions.filter((position) => position.isFresh)
    }
    return trackedPositions
  }, [positionScope, trackedPositions])

  const positionsInsideAnyPolygon = useMemo(
    () => visiblePositions.filter((position) => position.matchedZones.length > 0),
    [visiblePositions],
  )

  const countByZoneId = useMemo(() => {
    const counts = new Map<string, number>()
    visiblePositions.forEach((position) => {
      position.matchedZones.forEach((zone) => {
        counts.set(zone.id, (counts.get(zone.id) ?? 0) + 1)
      })
    })
    return counts
  }, [visiblePositions])

  const activeFilter =
    zoneFilter === 'INSIDE_ANY' ||
    zoneFilter === 'ALL_POSITIONS' ||
    zones.some((zone) => zone.id === zoneFilter)
      ? zoneFilter
      : 'INSIDE_ANY'

  const filteredTablePositions = useMemo(() => {
    if (activeFilter === 'ALL_POSITIONS') return visiblePositions
    if (activeFilter === 'INSIDE_ANY') return positionsInsideAnyPolygon
    return visiblePositions.filter((position) =>
      position.matchedZones.some((zone) => zone.id === activeFilter),
    )
  }, [activeFilter, positionsInsideAnyPolygon, visiblePositions])

  const handleSelectZoneFilter = (nextFilter: ZoneFilter) => {
    setZoneFilter(nextFilter)
    if (nextFilter !== 'INSIDE_ANY' && nextFilter !== 'ALL_POSITIONS') {
      setFocusZone((current) => ({
        id: nextFilter,
        request: (current?.request ?? 0) + 1,
      }))
    }
  }

  const handleFocusPosition = (position: TrackedWorkerPosition) => {
    const [longitude, latitude] = position.geometry.coordinates
    setFocusPosition((current) => ({
      latitude,
      longitude,
      request: (current?.request ?? 0) + 1,
    }))
  }

  return (
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="grid min-w-0 gap-4">
        <Card className="gap-0 overflow-hidden">
          <CardHeader className="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:p-5">
            <div className="grid gap-1">
              <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                <MapIcon size={18} className="text-muted-foreground" aria-hidden="true" />
                Peta situasional
                {/* <span className="rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-sm font-medium tracking-[0.07em] text-muted-foreground">
                  OPENSTREETMAP
                </span> */}
              </CardTitle>
              <CardDescription className="text-sm">
                Zona aktif, posisi simulasi & perangkat terbaru, serta evaluasi personel di dalam polygon
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-md border border-border bg-muted/30 p-0.5 text-xs"
                role="group"
                aria-label="Filter rentang waktu posisi"
              >
                <button
                  type="button"
                  onClick={() => setPositionScope('ALL_LATEST')}
                  className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
                    positionScope === 'ALL_LATEST'
                      ? 'bg-secondary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Semua terakhir ({trackedPositions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPositionScope('RECENT_15M')}
                  className={`rounded-sm px-2.5 py-1 font-medium transition-colors ${
                    positionScope === 'RECENT_15M'
                      ? 'bg-secondary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  ≤ 15 menit ({trackedPositions.filter((p) => p.isFresh).length})
                </button>
              </div>
              {/* <Button variant="outline" size="sm" onClick={() => onNavigate('devices')}>
                <MapPin size={14} /> Simulasi
              </Button>
              <Button variant="outline" size="sm" onClick={() => onNavigate('zones')}>
                Kelola zona <ArrowRight />
              </Button> */}
            </div>
          </CardHeader>
          <div className="map-canvas map-canvas-full">
            <LeafletGeofenceMap
              zones={zones}
              positions={visiblePositions}
              events={events}
              focusZone={focusZone}
              focusPosition={focusPosition}
              onZoneClick={(zoneId) => setZoneFilter(zoneId)}
            />
          </div>
        </Card>

        <Card className="gap-0 overflow-hidden">
          <CardHeader className="flex flex-col gap-3 border-b border-border p-4 sm:p-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users size={18} className="text-muted-foreground" aria-hidden="true" />
                  Personel di dalam polygon
                </CardTitle>
                <CardDescription className="text-sm">
                  {dataStatus === 'loaded'
                    ? `${positionsInsideAnyPolygon.length} dari ${visiblePositions.length} posisi terdeteksi berada di dalam polygon zona aktif`
                    : 'Memuat posisi personel terhadap polygon zona...'}
                </CardDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSelectZoneFilter('INSIDE_ANY')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeFilter === 'INSIDE_ANY'
                    ? 'border-primary bg-primary/15 text-foreground'
                    : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground'
                }`}
              >
                Di dalam polygon
                <span className="font-mono text-[11px] opacity-80">
                  {positionsInsideAnyPolygon.length}
                </span>
              </button>

              {zones.map((zone) => {
                const count = countByZoneId.get(zone.id) ?? 0
                const isSelected = activeFilter === zone.id
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => handleSelectZoneFilter(zone.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/15 text-foreground'
                        : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span>{zone.id}</span>
                    <span
                      className={`rounded px-1 font-mono text-[11px] ${
                        count > 0
                          ? alertBadgeClasses(getZoneAlertLevel(zone))
                          : 'bg-muted/40 text-muted-foreground'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => handleSelectZoneFilter('ALL_POSITIONS')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeFilter === 'ALL_POSITIONS'
                    ? 'border-primary bg-primary/15 text-foreground'
                    : 'border-border bg-muted/20 text-muted-foreground hover:text-foreground'
                }`}
              >
                Semua posisi
                <span className="font-mono text-[11px] opacity-80">
                  {visiblePositions.length}
                </span>
              </button>
            </div>
          </CardHeader>

          {filteredTablePositions.length > 0 ? (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-180 border-collapse text-left text-sm">
                <thead className="bg-muted/30">
                  <tr className="border-b border-border text-muted-foreground">
                    <th className="px-4 py-3 font-medium">Personel</th>
                    <th className="px-4 py-3 font-medium">Perangkat</th>
                    <th className="px-4 py-3 font-medium">Polygon zona</th>
                    <th className="px-4 py-3 font-medium">Koordinat & pembaruan</th>
                    <th className="px-4 py-3 text-right font-medium">Peta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredTablePositions.map((position) => {
                    const [longitude, latitude] = position.geometry.coordinates
                    return (
                      <tr
                        key={position.deviceId}
                        className="cursor-pointer transition-colors hover:bg-muted/30"
                        onClick={() => handleFocusPosition(position)}
                      >
                        <td className="px-4 py-3">
                          <strong className="block font-medium text-foreground">
                            {position.fullName}
                          </strong>
                          <span className="text-xs text-muted-foreground">
                            {position.isAssigned
                              ? [position.roleTitle, position.company]
                                  .filter(Boolean)
                                  .join(' · ') || 'Shift aktif'
                              : 'Perangkat belum ditugaskan ke personel'}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <span className="block font-mono text-xs font-medium text-foreground">
                            {position.deviceId}
                          </span>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <Battery size={13} aria-hidden="true" />
                            {position.battery === null ? '—' : `${position.battery}%`}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          {position.matchedZones.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {position.matchedZones.map((zone) => (
                                <span
                                  key={zone.id}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${alertBadgeClasses(
                                    getZoneAlertLevel(zone),
                                  )}`}
                                >
                                  {zone.id}
                                  {zone.severity ? ` · ${zone.severity}` : ''}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              Di luar polygon aktif
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <span className="block font-mono text-xs text-foreground">
                            {latitude.toFixed(5)}, {longitude.toFixed(5)}
                          </span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <span>{formatTime(position.timestamp)}</span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                position.isFresh
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:bg-[#48d5a3]/15 dark:text-[#48d5a3]'
                                  : 'bg-muted/50 text-muted-foreground'
                              }`}
                            >
                              {position.isFresh ? 'Aktif' : 'Terakhir'}
                            </span>
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation()
                              handleFocusPosition(position)
                            }}
                          >
                            <LocateFixed size={14} />
                            Fokus
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <CardContent className="grid min-h-32 place-content-center justify-items-center gap-1.5 p-6 text-center">
              <Users size={20} className="text-muted-foreground" aria-hidden="true" />
              <strong className="text-sm font-medium text-foreground">
                {dataStatus === 'loading'
                  ? 'Memuat posisi personel...'
                  : activeFilter === 'INSIDE_ANY'
                    ? 'Tidak ada personel di dalam polygon saat ini'
                    : activeFilter === 'ALL_POSITIONS'
                      ? 'Belum ada posisi perangkat yang tercatat'
                      : `Tidak ada personel di dalam polygon ${activeFilter}`}
              </strong>
              <p className="max-w-md text-xs text-muted-foreground">
                {visiblePositions.length > 0 && activeFilter !== 'ALL_POSITIONS'
                  ? 'Pilih "Semua posisi" untuk melihat perangkat yang berada di luar polygon, atau jalankan simulasi perangkat untuk memindahkan lokasi.'
                  : 'Jalankan simulasi pada menu Perangkat untuk menempatkan posisi virtual pekerja pada peta.'}
              </p>
            </CardContent>
          )}
        </Card>
      </div>

      <aside className="grid content-start gap-4">
        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers3 size={18} className="text-muted-foreground" aria-hidden="true" />
              Ringkasan langsung
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            {[
              ['Zona aktif', String(zones.length)],
              ['Batas area SITE', String(siteBoundaries.length)],
              ['Posisi ditampilkan', String(visiblePositions.length)],
              ['Di dalam polygon', String(positionsInsideAnyPolygon.length)],
              ['Event keselamatan 24 jam', String(safetyEvents.length)],
            ].map(([label, value]) => (
              <div
                className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm"
                key={label}
              >
                <span className="text-muted-foreground">{label}</span>
                <strong className="font-mono text-base font-medium text-foreground">
                  {dataStatus === 'loaded' ? value : '—'}
                </strong>
              </div>
            ))}
            {dataStatus === 'loaded' && visiblePositions.length === 0 && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                {positionScope === 'RECENT_15M'
                  ? 'Tidak ada posisi dengan pembaruan dalam 15 menit terakhir.'
                  : 'Belum ada data posisi pada public.fix_log.'}
              </p>
            )}
            {dataStatus === 'loading' && (
              <p className="text-sm text-muted-foreground">Memuat sumber data peta...</p>
            )}
            {dataStatus === 'error' && (
              <p className="text-sm text-muted-foreground">
                Sebagian sumber data peta tidak tersedia; periksa peringatan akses di halaman.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield size={18} className="text-muted-foreground" aria-hidden="true" />
              Legenda
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#ff8580]" aria-hidden="true" />
              Personel di zona Bahaya
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#ffb84f]" aria-hidden="true" />
              Personel di zona Waspada
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#48d5a3]" aria-hidden="true" />
              Personel aman / di luar bahaya
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Layers3 size={16} aria-hidden="true" />
              Polygon zona (klik untuk filter)
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Users size={16} aria-hidden="true" />
              Posisi perangkat & simulasi terakhir
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 border-border bg-muted/30">
          <CardContent className="flex items-start gap-3 p-4 text-sm leading-relaxed text-muted-foreground sm:p-5">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Mode &ldquo;Semua terakhir&rdquo; menampilkan titik simulasi dan fix terakhir tiap
              perangkat. Beralih ke &ldquo;≤ 15 menit&rdquo; untuk memfilter hanya pembaruan
              terkini.
            </p>
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="text-lg">Event geofence terbaru</CardTitle>
            <CardDescription className="text-sm">
              Sumber: public.event, 24 jam terakhir
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            {safetyEvents.slice(0, 5).map((event) => (
              <article className="grid gap-1 border-t border-border pt-3" key={event.eventId}>
                <strong className="text-sm font-medium text-foreground">
                  {event.type.replaceAll('_', ' ')}
                </strong>
                <span className="text-sm text-muted-foreground">
                  {event.zoneId ?? event.deviceId}
                  {event.zoneVersion ? ` · v${event.zoneVersion}` : ''}
                </span>
                <time className="text-sm text-muted-foreground" dateTime={event.timestamp}>
                  {formatTime(event.timestamp)}
                </time>
              </article>
            ))}
            {!safetyEvents.length && (
              <p className="text-sm text-muted-foreground">
                {dataStatus === 'loading'
                  ? 'Memuat event...'
                  : dataStatus === 'error'
                    ? 'Event tidak tersedia.'
                    : 'Belum ada event geofence terbaru.'}
              </p>
            )}
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}
