import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  Battery,
  Clock3,
  Compass,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  Moon,
  Navigation,
  Radio,
  RefreshCw,
  Satellite,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import {
  LeafletGeofenceMap,
  type EscapeRouteOverlay,
} from '../components/LeafletGeofenceMap'
import {
  fetchWorkerPortalState,
  reportWorkerGps,
  type WorkerPortalState,
} from '../data/workerPortal'
import {
  findNearestEscapeGuidance,
  findZonesContainingPoint,
  getHighestAlertLevel,
  getZoneAlertLevel,
  haversineDistanceMeters,
  type ZoneAlertLevel,
} from '../lib/geofence'
import type { ResolvedTheme, ThemePreference } from '../lib/theme'
import type { CurrentPosition, PointGeometry, Position } from '../types'

type Props = {
  deviceId: string
  initialState: WorkerPortalState | null
  resolvedTheme: ResolvedTheme
  onThemeChange: (theme: ThemePreference) => void
  onSignOut: () => void
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.max(1, Math.round(meters))} m`
  return `${(meters / 1000).toFixed(2)} km`
}

function playDangerBeep(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return

    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx()
    }
    const ctx = audioCtxRef.current
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }

    const now = ctx.currentTime

    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(880, now + i * 0.22)
      gain.gain.setValueAtTime(0.001, now + i * 0.22)
      gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.22 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.22 + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + i * 0.22)
      osc.stop(now + i * 0.22 + 0.19)
    }
  } catch {
    // Browser may block autoplay before user interaction
  }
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

type BatteryManagerLike = {
  level: number
}

type NavigatorWithExtras = Navigator & {
  getBattery?: () => Promise<BatteryManagerLike>
  wakeLock?: {
    request: (type: 'screen') => Promise<{ release: () => Promise<void> }>
  }
}

async function readDeviceBatteryPercent(): Promise<number | null> {
  try {
    const nav = navigator as NavigatorWithExtras
    if (!nav.getBattery) return null
    const manager = await nav.getBattery()
    if (typeof manager.level === 'number' && Number.isFinite(manager.level)) {
      return Math.max(0, Math.min(100, Math.round(manager.level * 100)))
    }
    return null
  } catch {
    return null
  }
}

function formatGpsError(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Izin akses lokasi ditolak. Aktifkan izin lokasi browser untuk menggunakan GPS HP.'
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'Sinyal GPS tidak tersedia saat ini. Pastikan GPS perangkat aktif.'
  }
  if (error.code === error.TIMEOUT) {
    return 'Permintaan lokasi GPS habis waktu. Mencoba ulang…'
  }
  return error.message || 'Gagal membaca lokasi GPS perangkat.'
}

export function WorkerDashboardPage({
  deviceId,
  initialState,
  resolvedTheme,
  onThemeChange,
  onSignOut,
}: Props) {
  const [portalState, setPortalState] = useState<WorkerPortalState | null>(
    initialState,
  )
  const [loading, setLoading] = useState(!initialState)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [focusPosition, setFocusPosition] = useState<{
    latitude: number
    longitude: number
    request: number
  } | null>(null)

  // Live phone GPS tracking state
  const [gpsEnabled, setGpsEnabled] = useState(false)
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'acquiring' | 'tracking' | 'error'
  >('idle')
  const [gpsError, setGpsError] = useState<string | null>(null)
  const [gpsLastSyncedAt, setGpsLastSyncedAt] = useState<string | null>(null)
  const [liveGpsFix, setLiveGpsFix] = useState<{
    timestamp: string
    accuracy: number
    geometry: PointGeometry
  } | null>(null)

  const lastAlertSignatureRef = useRef<string | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const lastUploadedRef = useRef<{ ts: number; coords: Position } | null>(null)
  const didAutoFocusGpsRef = useRef(false)

  useEffect(() => {
    return () => {
      const ctx = audioCtxRef.current
      if (ctx && ctx.state !== 'closed') {
        void ctx.close()
      }
    }
  }, [])

  // Watch real phone GPS when enabled
  useEffect(() => {
    if (!gpsEnabled) return

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      return
    }

    let cancelled = false
    let wakeLockSentinel: { release: () => Promise<void> } | null = null
    didAutoFocusGpsRef.current = false
    lastUploadedRef.current = null

    const nav = navigator as NavigatorWithExtras
    if (nav.wakeLock) {
      void nav.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (cancelled) {
            void sentinel.release()
          } else {
            wakeLockSentinel = sentinel
          }
        })
        .catch(() => {
          // Wake lock is optional
        })
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (cancelled) return
        const { latitude, longitude, accuracy } = position.coords
        const nowMs = Date.now()
        const nowIso = new Date(nowMs).toISOString()
        const coords: Position = [longitude, latitude]

        setGpsStatus('tracking')
        setGpsError(null)
        setLiveGpsFix({
          timestamp: nowIso,
          accuracy: Number.isFinite(accuracy) ? accuracy : 10,
          geometry: { type: 'Point', coordinates: coords },
        })

        if (!didAutoFocusGpsRef.current) {
          didAutoFocusGpsRef.current = true
          setFocusPosition((current) => ({
            latitude,
            longitude,
            request: (current?.request ?? 0) + 1,
          }))
        }

        const prev = lastUploadedRef.current
        const elapsedMs = prev ? nowMs - prev.ts : Number.POSITIVE_INFINITY
        const movedM = prev
          ? haversineDistanceMeters(prev.coords, coords)
          : Number.POSITIVE_INFINITY

        if (elapsedMs >= 4000 || movedM >= 5) {
          lastUploadedRef.current = { ts: nowMs, coords }
          void readDeviceBatteryPercent().then((battery) =>
            reportWorkerGps({
              deviceId,
              latitude,
              longitude,
              accuracy: Number.isFinite(accuracy) ? accuracy : 10,
              battery,
            })
              .then(() => {
                if (!cancelled) setGpsLastSyncedAt(new Date().toISOString())
              })
              .catch((uploadErr: unknown) => {
                if (!cancelled) {
                  setGpsError(
                    uploadErr instanceof Error
                      ? uploadErr.message
                      : 'Gagal menyinkronkan GPS ke server.',
                  )
                }
              }),
          )
        }
      },
      (geoError) => {
        if (cancelled) return
        const message = formatGpsError(geoError)
        setGpsError(message)
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setGpsStatus('error')
          setGpsEnabled(false)
          toast.error('Izin GPS ditolak', { description: message })
        } else {
          setGpsStatus('error')
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      },
    )

    return () => {
      cancelled = true
      navigator.geolocation.clearWatch(watchId)
      if (wakeLockSentinel) {
        void wakeLockSentinel.release()
      }
    }
  }, [deviceId, gpsEnabled])

  const handleToggleGps = () => {
    if (gpsEnabled) {
      setGpsEnabled(false)
      setGpsStatus('idle')
      setGpsError(null)
      setLiveGpsFix(null)
      toast('Pelacakan GPS HP dimatikan.')
      return
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Browser ini tidak mendukung Geolocation GPS.')
      return
    }

    setGpsError(null)
    setGpsStatus('acquiring')
    setGpsEnabled(true)
    toast.success('GPS HP diaktifkan', {
      description: 'Mengambil posisi langsung dari perangkat Anda…',
    })
  }

  const handleManualRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const next = await fetchWorkerPortalState(deviceId)
      setPortalState(next)
      setError(null)
    } catch (caughtError) {
      const message =
        caughtError instanceof Error
          ? caughtError.message
          : 'Gagal memuat status keselamatan.'
      setError(message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [deviceId])

  useEffect(() => {
    let active = true

    const poll = () => {
      void fetchWorkerPortalState(deviceId)
        .then((next) => {
          if (!active) return
          setPortalState(next)
          setError(null)
          setLoading(false)
        })
        .catch((caughtError: unknown) => {
          if (!active) return
          const message =
            caughtError instanceof Error
              ? caughtError.message
              : 'Gagal memuat status keselamatan.'
          setError(message)
          setLoading(false)
        })
    }

    poll()
    const interval = window.setInterval(poll, 3000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [deviceId])

  const activeFix = gpsEnabled && liveGpsFix ? liveGpsFix : (portalState?.latestFix ?? null)

  const evaluation = useMemo(() => {
    if (!portalState || !activeFix) {
      return {
        matchedZones: [],
        alertLevel: 'SAFE' as ZoneAlertLevel,
        escapeGuidance: null,
      }
    }

    const coordinates = activeFix.geometry.coordinates
    const matchedZones = findZonesContainingPoint(coordinates, portalState.zones)
    const alertLevel: ZoneAlertLevel =
      matchedZones.length > 0 ? getHighestAlertLevel(matchedZones) : 'SAFE'
    const escapeGuidance = findNearestEscapeGuidance(coordinates, matchedZones)

    return {
      matchedZones,
      alertLevel,
      escapeGuidance,
    }
  }, [activeFix, portalState])

  // Persistent danger alarm beep while inside a DANGER zone until muted or exited
  const isInDanger = Boolean(activeFix) && evaluation.alertLevel === 'DANGER'

  useEffect(() => {
    if (!isInDanger || !soundEnabled) return

    playDangerBeep(audioCtxRef)
    const interval = window.setInterval(() => {
      playDangerBeep(audioCtxRef)
    }, 1600)

    return () => window.clearInterval(interval)
  }, [isInDanger, soundEnabled])

  // Trigger live notification whenever the worker enters a DANGER or WARNING zone
  useEffect(() => {
    if (!activeFix) return

    const hazardZoneIds = evaluation.matchedZones
      .filter((z) => getZoneAlertLevel(z) !== 'SAFE')
      .map((z) => z.id)
      .sort()
      .join(',')

    const signature = `${evaluation.alertLevel}:${hazardZoneIds}`

    if (lastAlertSignatureRef.current === signature) return
    const previous = lastAlertSignatureRef.current
    lastAlertSignatureRef.current = signature

    if (evaluation.alertLevel === 'DANGER') {
      const guidanceText = evaluation.escapeGuidance
        ? ` Segera keluar ke arah ${evaluation.escapeGuidance.compassDirection} (~${formatDistance(
            evaluation.escapeGuidance.distanceMeters,
          )}).`
        : ''
      toast.error(`PERINGATAN BAHAYA: Anda berada di zona ${hazardZoneIds}!`, {
        description: `Segera tinggalkan area berbahaya.${guidanceText}`,
        duration: 8000,
      })
    } else if (evaluation.alertLevel === 'WARNING') {
      toast.warning(`Waspada: Anda memasuki zona ${hazardZoneIds}`, {
        description: evaluation.escapeGuidance
          ? `Batas keluar terdekat ke arah ${evaluation.escapeGuidance.compassDirection} (~${formatDistance(
              evaluation.escapeGuidance.distanceMeters,
            )}).`
          : 'Tetap perhatikan prosedur keselamatan K3.',
        duration: 6000,
      })
    } else if (previous && !previous.startsWith('SAFE:')) {
      toast.success('Anda sudah berada di area aman.', {
        description: 'Posisi Anda berada di luar zona bahaya dan waspada.',
      })
    }
  }, [activeFix, evaluation])

  const mapPositions = useMemo<CurrentPosition[]>(() => {
    if (!portalState || !activeFix) return []
    return [
      {
        deviceId: portalState.device.id,
        workerId: portalState.worker.id,
        fullName: portalState.worker.fullName,
        roleTitle: portalState.worker.roleTitle,
        company: portalState.worker.company,
        shiftStart: portalState.assignment.shiftStart,
        shiftEnd: portalState.assignment.shiftEnd,
        battery: portalState.device.battery,
        lastSeen: portalState.device.lastSeen,
        zonesVersionSynced: portalState.device.zonesVersionSynced,
        deviceState: portalState.device.state,
        timestamp: activeFix.timestamp,
        geometry: activeFix.geometry,
        accuracy: activeFix.accuracy,
        alertLevel: evaluation.alertLevel,
        zoneLabels: evaluation.matchedZones.map((zone) => zone.id),
      },
    ]
  }, [activeFix, evaluation.alertLevel, evaluation.matchedZones, portalState])

  const escapeRoute = useMemo<EscapeRouteOverlay | null>(() => {
    if (!activeFix || !evaluation.escapeGuidance) return null
    return {
      from: activeFix.geometry.coordinates,
      to: evaluation.escapeGuidance.nearestBorderPoint,
      distanceMeters: evaluation.escapeGuidance.distanceMeters,
      compassDirection: evaluation.escapeGuidance.compassDirection,
      bearingDegrees: evaluation.escapeGuidance.bearingDegrees,
      alertLevel: evaluation.escapeGuidance.alertLevel,
    }
  }, [activeFix, evaluation.escapeGuidance])

  const handleFocusSelf = () => {
    if (!activeFix) return
    const [longitude, latitude] = activeFix.geometry.coordinates
    setFocusPosition((current) => ({
      latitude,
      longitude,
      request: (current?.request ?? 0) + 1,
    }))
  }

  const safetyEvents = (portalState?.events ?? []).filter((event) =>
    ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(
      event.type,
    ),
  )

  return (
    <div
      className={`min-h-screen bg-background text-foreground ${
        resolvedTheme === 'dark' ? 'dark' : ''
      }`}
    >
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-lg border border-border bg-secondary text-secondary-foreground">
              <Shield size={19} />
            </span>
            <div>
              <strong className="block text-sm font-semibold leading-tight text-foreground">
                SafeZone · Portal Pekerja
              </strong>
              <span className="text-xs text-muted-foreground">
                {portalState
                  ? `${portalState.worker.fullName} · ${portalState.device.id}`
                  : `Perangkat ${deviceId}`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={gpsEnabled ? 'default' : 'outline'}
              size="sm"
              onClick={handleToggleGps}
              title={
                gpsEnabled
                  ? 'Matikan GPS HP langsung'
                  : 'Gunakan GPS HP secara langsung'
              }
            >
              <Satellite
                size={14}
                className={gpsEnabled ? 'animate-pulse' : ''}
              />
              <span>{gpsEnabled ? 'GPS HP Aktif' : 'GPS HP'}</span>
            </Button>

            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground md:inline-flex">
              <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
              Live 3 dtk
            </span>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => setSoundEnabled((enabled) => !enabled)}
              title={soundEnabled ? 'Matikan suara peringatan' : 'Aktifkan suara peringatan'}
              aria-label={soundEnabled ? 'Matikan suara peringatan' : 'Aktifkan suara peringatan'}
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() =>
                onThemeChange(resolvedTheme === 'dark' ? 'light' : 'dark')
              }
              title="Ganti tema tampilan"
              aria-label="Ganti tema tampilan"
            >
              {resolvedTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleManualRefresh()}
              disabled={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Perbarui</span>
            </Button>

            <Button type="button" variant="outline" size="sm" onClick={onSignOut}>
              <LogOut size={14} />
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:px-6">
        {loading && !portalState ? (
          <Card className="p-8 text-center text-sm text-muted-foreground">
            Memuat dashboard keselamatan pekerja…
          </Card>
        ) : error && !portalState ? (
          <Card className="grid place-items-center gap-3 p-8 text-center">
            <AlertTriangle size={24} className="text-destructive" />
            <strong className="text-sm font-medium">{error}</strong>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => void handleManualRefresh()}>
                Coba lagi
              </Button>
              <Button variant="default" size="sm" onClick={onSignOut}>
                Kembali ke login
              </Button>
            </div>
          </Card>
        ) : portalState ? (
          <>
            {/* Live Phone GPS Status Strip */}
            {(gpsEnabled || gpsError) && (
              <Card className="border-border bg-card px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Satellite
                      size={15}
                      className={
                        gpsStatus === 'tracking'
                          ? 'text-emerald-600 dark:text-[#48d5a3]'
                          : gpsStatus === 'error'
                            ? 'text-destructive'
                            : 'animate-pulse text-primary'
                      }
                    />
                    <span className="font-medium text-foreground">
                      {gpsStatus === 'tracking'
                        ? 'Pelacakan GPS HP aktif'
                        : gpsStatus === 'acquiring'
                          ? 'Mencari sinyal satelit GPS…'
                          : 'Status GPS HP'}
                    </span>
                    {liveGpsFix && (
                      <span className="font-mono text-muted-foreground">
                        ±{Math.round(liveGpsFix.accuracy)} m ·{' '}
                        {liveGpsFix.geometry.coordinates[1].toFixed(5)},{' '}
                        {liveGpsFix.geometry.coordinates[0].toFixed(5)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    {gpsError ? (
                      <span className="font-medium text-destructive">
                        {gpsError}
                      </span>
                    ) : gpsLastSyncedAt ? (
                      <span>Tersinkron {formatTime(gpsLastSyncedAt)}</span>
                    ) : (
                      <span>Menunggu sinkronisasi…</span>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {/* Primary Safety Alert Banner */}
            {!activeFix ? (
              <Card className="border-border bg-card p-5">
                <div className="flex items-start gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-border bg-muted text-muted-foreground">
                    <Radio size={22} />
                  </span>
                  <div className="grid gap-1">
                    <h1 className="text-lg font-semibold text-foreground">
                      Menunggu sinyal posisi GPS
                    </h1>
                    <p className="text-sm text-muted-foreground">
                      Perangkat <span className="font-mono">{portalState.device.id}</span> belum
                      memiliki titik posisi terbaru. Status keselamatan akan muncul otomatis segera
                      setelah posisi diterima.
                    </p>
                  </div>
                </div>
              </Card>
            ) : evaluation.alertLevel === 'DANGER' ? (
              <Card className="border-red-500/60 bg-red-500/10 p-5 shadow-lg dark:border-[#ff8580]/60 dark:bg-[#ff8580]/12">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="grid size-12 shrink-0 animate-pulse place-items-center rounded-xl border border-red-500/40 bg-red-500/20 text-red-600 dark:border-[#ff8580]/50 dark:bg-[#ff8580]/20 dark:text-[#ff8580]">
                      <ShieldAlert size={24} />
                    </span>
                    <div className="grid gap-1.5">
                      <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">
                        PERINGATAN BAHAYA
                      </span>
                      <h1 className="text-xl font-bold text-red-700 dark:text-[#ff8580]">
                        Anda berada di dalam zona bahaya!
                      </h1>
                      <p className="text-sm text-foreground">
                        Segera tinggalkan area{' '}
                        <strong>
                          {evaluation.matchedZones
                            .filter((z) => getZoneAlertLevel(z) === 'DANGER')
                            .map((z) => z.id)
                            .join(', ')}
                        </strong>
                        {evaluation.escapeGuidance
                          ? ` — batas keluar terdekat ke arah ${evaluation.escapeGuidance.compassDirection} (${Math.round(
                              evaluation.escapeGuidance.bearingDegrees,
                            )}°) sejauh ~${formatDistance(
                              evaluation.escapeGuidance.distanceMeters,
                            )}.`
                          : '.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setSoundEnabled((enabled) => !enabled)}
                    >
                      {soundEnabled ? <VolumeX size={16} /> : <Volume2 size={16} />}
                      {soundEnabled ? 'Bisukan alarm' : 'Aktifkan alarm'}
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="lg"
                      onClick={handleFocusSelf}
                    >
                      <LocateFixed size={16} />
                      Fokus rute keluar
                    </Button>
                  </div>
                </div>
              </Card>
            ) : evaluation.alertLevel === 'WARNING' ? (
              <Card className="border-amber-500/55 bg-amber-500/10 p-5 dark:border-[#ffb84f]/55 dark:bg-[#ffb84f]/12">
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-amber-500/40 bg-amber-500/20 text-amber-700 dark:border-[#ffb84f]/50 dark:bg-[#ffb84f]/20 dark:text-[#ffb84f]">
                      <AlertTriangle size={24} />
                    </span>
                    <div className="grid gap-1.5">
                      <span className="inline-flex w-fit items-center rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-950">
                        STATUS WASPADA
                      </span>
                      <h1 className="text-xl font-bold text-amber-700 dark:text-[#ffb84f]">
                        Anda berada di zona waspada
                      </h1>
                      <p className="text-sm text-foreground">
                        Zona aktif:{' '}
                        <strong>
                          {evaluation.matchedZones.map((z) => z.id).join(', ')}
                        </strong>
                        {evaluation.escapeGuidance
                          ? ` · Arah keluar terdekat: ${evaluation.escapeGuidance.compassDirection} (~${formatDistance(
                              evaluation.escapeGuidance.distanceMeters,
                            )}).`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handleFocusSelf}
                    className="shrink-0"
                  >
                    <LocateFixed size={16} />
                    Lihat posisi saya
                  </Button>
                </div>
              </Card>
            ) : (
              <Card className="border-emerald-500/40 bg-emerald-500/10 p-5 dark:border-[#48d5a3]/40 dark:bg-[#48d5a3]/10">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:border-[#48d5a3]/40 dark:bg-[#48d5a3]/15 dark:text-[#48d5a3]">
                      <ShieldCheck size={24} />
                    </span>
                    <div className="grid gap-1">
                      <span className="inline-flex w-fit items-center rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-[#48d5a3]">
                        STATUS AMAN
                      </span>
                      <h1 className="text-lg font-semibold text-foreground">
                        Anda berada di area aman
                      </h1>
                      <p className="text-sm text-muted-foreground">
                        Posisi Anda saat ini berada di luar seluruh zona bahaya dan waspada.
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={handleFocusSelf}>
                    <LocateFixed size={15} />
                    Fokus ke posisi saya
                  </Button>
                </div>
              </Card>
            )}

            {/* Main Grid: Map + Escape Compass & Worker Info */}
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
              <Card className="gap-0 overflow-hidden">
                <CardHeader className="flex flex-col justify-between gap-2 border-b border-border p-4 sm:flex-row sm:items-center sm:p-5">
                  <div className="grid gap-1">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <MapIcon size={18} className="text-muted-foreground" />
                      Posisi Anda di peta
                    </CardTitle>
                    <CardDescription className="text-sm">
                      {evaluation.escapeGuidance
                        ? `Garis putus-putus menunjukkan jalur terpendek keluar dari zona ${evaluation.escapeGuidance.zone.id}`
                        : 'Lokasi GPS terakhir Anda terhadap zona geofence aktif'}
                    </CardDescription>
                  </div>
                  {activeFix && (
                    <Button variant="outline" size="sm" onClick={handleFocusSelf}>
                      <LocateFixed size={14} />
                      Pusatkan
                    </Button>
                  )}
                </CardHeader>
                <div className="map-canvas map-canvas-full">
                  <LeafletGeofenceMap
                    zones={portalState.zones}
                    positions={mapPositions}
                    escapeRoute={escapeRoute}
                    focusPosition={focusPosition}
                  />
                </div>
              </Card>

              <aside className="grid content-start gap-4">
                {/* Escape Direction Compass Card */}
                {evaluation.escapeGuidance && (
                  <Card
                    className={`gap-0 overflow-hidden ${
                      evaluation.escapeGuidance.alertLevel === 'DANGER'
                        ? 'border-red-500/50 dark:border-[#ff8580]/50'
                        : 'border-amber-500/50 dark:border-[#ffb84f]/50'
                    }`}
                  >
                    <CardHeader className="border-b border-border p-4 sm:p-5">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Compass
                          size={18}
                          className={
                            evaluation.escapeGuidance.alertLevel === 'DANGER'
                              ? 'text-red-600 dark:text-[#ff8580]'
                              : 'text-amber-600 dark:text-[#ffb84f]'
                          }
                        />
                        Arah keluar terdekat
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Menuju batas luar zona {evaluation.escapeGuidance.zone.id}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="grid justify-items-center gap-4 p-5 text-center">
                      {/* Rotating Compass Dial */}
                      <div className="relative grid size-32 place-items-center rounded-full border-2 border-border bg-muted/30">
                        <span className="absolute top-1.5 text-[10px] font-bold text-muted-foreground">
                          U
                        </span>
                        <span className="absolute right-2 text-[10px] font-bold text-muted-foreground">
                          T
                        </span>
                        <span className="absolute bottom-1.5 text-[10px] font-bold text-muted-foreground">
                          S
                        </span>
                        <span className="absolute left-2 text-[10px] font-bold text-muted-foreground">
                          B
                        </span>

                        <div
                          className="grid size-16 place-items-center transition-transform duration-500"
                          style={{
                            transform: `rotate(${Math.round(
                              evaluation.escapeGuidance.bearingDegrees,
                            )}deg)`,
                          }}
                          aria-label={`Arah kompas ${Math.round(
                            evaluation.escapeGuidance.bearingDegrees,
                          )} derajat`}
                        >
                          <Navigation
                            size={40}
                            className={
                              evaluation.escapeGuidance.alertLevel === 'DANGER'
                                ? 'fill-red-500 text-red-600 dark:fill-[#ff8580] dark:text-[#ff8580]'
                                : 'fill-amber-500 text-amber-600 dark:fill-[#ffb84f] dark:text-[#ffb84f]'
                            }
                          />
                        </div>
                      </div>

                      <div className="grid gap-1">
                        <strong className="text-lg font-bold text-foreground">
                          {evaluation.escapeGuidance.compassDirection} (
                          {Math.round(evaluation.escapeGuidance.bearingDegrees)}°)
                        </strong>
                        <span className="text-sm font-medium text-muted-foreground">
                          Jarak ke batas aman:{' '}
                          <strong className="font-mono text-foreground">
                            ~{formatDistance(evaluation.escapeGuidance.distanceMeters)}
                          </strong>
                        </span>
                      </div>

                      <div className="w-full rounded-lg border border-border bg-muted/30 p-3 text-left text-xs text-muted-foreground">
                        <div className="flex items-center justify-between gap-2">
                          <span>Titik batas terdekat</span>
                          <span className="font-mono text-foreground">
                            {evaluation.escapeGuidance.nearestBorderPoint[1].toFixed(5)},{' '}
                            {evaluation.escapeGuidance.nearestBorderPoint[0].toFixed(5)}
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Worker & Device Info */}
                <Card className="gap-0">
                  <CardHeader className="p-4 sm:p-5">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <User size={17} className="text-muted-foreground" />
                      Identitas & perangkat
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-3 px-4 pb-4 text-sm sm:px-5 sm:pb-5">
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-muted-foreground">Nama</span>
                      <strong className="text-right font-medium text-foreground">
                        {portalState.worker.fullName}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-muted-foreground">Jabatan</span>
                      <span className="text-right text-foreground">
                        {portalState.worker.roleTitle ?? '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="text-muted-foreground">Perangkat</span>
                      <strong className="font-mono text-foreground">
                        {portalState.device.id}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Battery size={14} /> Baterai
                      </span>
                      <strong className="font-mono text-foreground">
                        {portalState.device.battery === null
                          ? '—'
                          : `${portalState.device.battery}%`}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Clock3 size={14} /> Update GPS
                      </span>
                      <span className="text-right text-xs text-foreground">
                        {activeFix
                          ? `${formatTime(activeFix.timestamp)}${
                              gpsEnabled && liveGpsFix ? ' (HP)' : ''
                            }`
                          : 'Belum ada fix'}
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Personal Alert History */}
                <Card className="gap-0">
                  <CardHeader className="p-4 sm:p-5">
                    <CardTitle className="text-base">Riwayat peringatan Anda</CardTitle>
                    <CardDescription className="text-xs">
                      Event geofence terbaru untuk {portalState.device.id}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
                    {safetyEvents.slice(0, 5).map((event) => {
                      const level: ZoneAlertLevel = event.type.includes('DANGER')
                        ? 'DANGER'
                        : event.type.includes('WARNING')
                          ? 'WARNING'
                          : 'SAFE'
                      return (
                        <article
                          key={event.eventId}
                          className="grid gap-1 border-t border-border pt-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex rounded border px-1.5 py-0.5 text-[11px] font-medium ${alertBadgeClasses(
                                level,
                              )}`}
                            >
                              {event.type.replaceAll('_', ' ')}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {event.zoneId ?? '—'}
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
                    {safetyEvents.length === 0 && (
                      <p className="text-xs text-muted-foreground">
                        Belum ada riwayat peringatan geofence.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </aside>
            </div>
          </>
        ) : null}
      </main>
    </div>
  )
}
