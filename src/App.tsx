import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  AlertTriangle,
  ArrowRight,
  Clock3,
  LogOut,
  Menu,
  Shield,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Toaster } from './components/ui/sonner'
import type { Session } from '@supabase/supabase-js'
import { AppSidebar } from './components/AppSidebar'
import { supabase } from './lib/supabaseClient'
import { AuditPage } from './pages/AuditPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { ClearancePage } from './pages/ClearancePage'
import { DevicesPage } from './pages/DevicesPage'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { MusterPage } from './pages/MusterPage'
import { OverviewPage } from './pages/OverviewPage'
import { PresencePage } from './pages/PresencePage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkerDashboardPage } from './pages/WorkerDashboardPage'
import { ZonesPage } from './pages/ZonesPage'
import type { WorkerPortalState } from './data/workerPortal'
import {
  useThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from './lib/theme'
import {
  archiveZone,
  deleteZone,
  fetchOperationalSnapshot,
  isCurrentZone,
  isDeviceRecentlySeen,
  publishZone,
} from './data/operational'
import {
  findZonesContainingPoint,
  getHighestAlertLevel,
} from './lib/geofence'
import {
  createWorker,
  deleteWorker,
  fetchWorkers,
  updateWorker,
} from './data/workers'
import { fetchDevices } from './data/devices'
import type { WorkerStatusFilter } from './pages/PresencePage'
import type {
  Device,
  OperationalSnapshot,
  PageKey,
  Worker,
} from './types'

const titleByPage: Record<PageKey, { title: string; subtitle: string }> = {
  overview: {
    title: 'Overview operasional',
    subtitle: 'Status personel, perangkat, zona, dan event dari Supabase',
  },
  map: {
    title: 'Peta situasional',
    subtitle: 'Zona aktif, posisi terbaru, dan event keselamatan dari Supabase',
  },
  zones: {
    title: 'Zona geofence',
    subtitle: 'Kelola geometri zona yang tersimpan di Supabase',
  },
  presence: {
    title: 'Daftar personel',
    subtitle: 'Data worker, assignment shift, dan perangkat aktif',
  },
  devices: {
    title: 'Perangkat',
    subtitle: 'Status komunikasi, baterai, assignment, dan versi zona tersinkron',
  },
  clearance: {
    title: 'Pemeriksaan clearance',
    subtitle: 'Status berdasarkan event keselamatan terbaru per perangkat',
  },
  muster: {
    title: 'Roll-call darurat',
    subtitle: 'Status check-in berdasarkan event perangkat',
  },
  analytics: {
    title: 'Analitik spasial',
    subtitle: 'Ringkasan event aktual · tidak menghitung inferensi spasial',
  },
  audit: {
    title: 'Audit & privasi',
    subtitle: 'Catatan dari public.audit_log dan prinsip akses data',
  },
  settings: {
    title: 'Pengaturan',
    subtitle: 'Preferensi tampilan dan konfigurasi antarmuka aplikasi',
  },
}

type WorkerLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; workers: Worker[] }
  | { status: 'error'; message: string }

type DeviceLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; devices: Device[] }
  | { status: 'error'; message: string }

type OperationalLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; snapshot: OperationalSnapshot }
  | { status: 'error'; message: string }

const emptyOperationalSnapshot: OperationalSnapshot = {
  zones: [],
  assignments: [],
  devices: [],
  positions: [],
  latestFixes: [],
  events: [],
  resourceErrors: {},
  errors: [],
}

function escapeCsvCell(value: string) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

const WORKER_DEVICE_STORAGE_KEY = 'safezone-worker-device'

function readInitialWorkerDevice(): string | null {
  try {
    const params = new URLSearchParams(window.location.search)
    const fromQuery = params.get('device')?.trim()
    if (fromQuery) {
      window.sessionStorage.setItem(WORKER_DEVICE_STORAGE_KEY, fromQuery)
      return fromQuery
    }
    return window.sessionStorage.getItem(WORKER_DEVICE_STORAGE_KEY)
  } catch {
    return null
  }
}

function isWorkerPortalQuery(): boolean {
  try {
    const params = new URLSearchParams(window.location.search)
    return params.get('portal') === 'worker' || window.location.hash === '#worker'
  } catch {
    return false
  }
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [workerDeviceId, setWorkerDeviceId] = useState<string | null>(() =>
    readInitialWorkerDevice(),
  )
  const [workerInitialState, setWorkerInitialState] =
    useState<WorkerPortalState | null>(null)
  const { theme, resolvedTheme, systemTheme, setTheme } = useThemePreference()

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()

      if (error) {
        console.error('Gagal mengakhiri sesi Supabase.', error)
        toast.error(`Gagal keluar: ${error.message}`)
      }
    } catch (error) {
      console.error('Gagal mengakhiri sesi Supabase.', error)
      toast.error(
        error instanceof Error
          ? `Gagal keluar: ${error.message}`
          : 'Gagal keluar dari akun.',
      )
    }
  }

  const handleWorkerLogin = (deviceId: string, state: WorkerPortalState) => {
    try {
      window.sessionStorage.setItem(WORKER_DEVICE_STORAGE_KEY, deviceId)
    } catch {
      // Ignore storage error
    }
    setWorkerInitialState(state)
    setWorkerDeviceId(deviceId)
  }

  const handleWorkerSignOut = () => {
    try {
      window.sessionStorage.removeItem(WORKER_DEVICE_STORAGE_KEY)
    } catch {
      // Ignore storage error
    }
    setWorkerInitialState(null)
    setWorkerDeviceId(null)
  }

  if (workerDeviceId) {
    return (
      <>
        <Toaster
          theme={resolvedTheme}
          position="top-right"
          duration={4000}
          closeButton
        />
        <WorkerDashboardPage
          deviceId={workerDeviceId}
          initialState={workerInitialState}
          resolvedTheme={resolvedTheme}
          onThemeChange={setTheme}
          onSignOut={handleWorkerSignOut}
        />
      </>
    )
  }

  if (authLoading) {
    return (
      <main
        className={`${resolvedTheme === 'dark' ? 'dark ' : ''}grid min-h-screen place-items-center bg-background text-sm text-muted-foreground`}
        role="status"
      >
        Memeriksa sesi akun…
      </main>
    )
  }

  if (!session) {
    return (
      <LoginPage
        initialMode={isWorkerPortalQuery() ? 'worker' : 'admin'}
        resolvedTheme={resolvedTheme}
        onWorkerLogin={handleWorkerLogin}
      />
    )
  }

  return (
    <Dashboard
      session={session}
      onSignOut={signOut}
      theme={theme}
      resolvedTheme={resolvedTheme}
      systemTheme={systemTheme}
      onThemeChange={setTheme}
    />
  )
}

function Dashboard({
  session,
  onSignOut,
  theme,
  resolvedTheme,
  systemTheme,
  onThemeChange,
}: {
  session: Session
  onSignOut: () => Promise<void>
  theme: ThemePreference
  resolvedTheme: ResolvedTheme
  systemTheme: ResolvedTheme
  onThemeChange: (theme: ThemePreference) => void
}) {
  const [activePage, setActivePage] = useState<PageKey>('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  const [workerLoad, setWorkerLoad] = useState<WorkerLoadState>({
    status: 'loading',
  })
  const [workerReloadKey, setWorkerReloadKey] = useState(0)

  const [deviceLoad, setDeviceLoad] = useState<DeviceLoadState>({
    status: 'loading',
  })
  const [deviceReloadKey, setDeviceReloadKey] = useState(0)

  const [operationalLoad, setOperationalLoad] =
    useState<OperationalLoadState>({ status: 'loading' })
  const [operationalReloadKey, setOperationalReloadKey] = useState(0)

  const [realtimeStatus, setRealtimeStatus] = useState<
    'connecting' | 'connected' | 'error'
  >('connecting')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] =
    useState<WorkerStatusFilter>('SEMUA')

  const userEmail = session.user.email ?? 'Pengguna'
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Fetch workers
  useEffect(() => {
    let active = true

    void fetchWorkers()
      .then((loadedWorkers) => {
        if (active) {
          setWorkerLoad({
            status: 'loaded',
            workers: loadedWorkers,
          })
        }
      })
      .catch((error: unknown) => {
        if (!active) return

        console.error(
          'Gagal memuat personel dari tabel public.worker.',
          error,
        )

        const message =
          'Data personel gagal dimuat dari public.worker. Periksa koneksi Supabase dan kebijakan SELECT/RLS.'

        setWorkerLoad({ status: 'error', message })
        toast.error(message)
      })

    return () => {
      active = false
    }
  }, [workerReloadKey])

  // Fetch devices secara terpisah dari operationalSnapshot
  useEffect(() => {
    let active = true

    void fetchDevices()
      .then((loadedDevices) => {
        if (!active) return

        setDeviceLoad({
          status: 'loaded',
          devices: loadedDevices,
        })
      })
      .catch((error: unknown) => {
        if (!active) return

        console.error('Gagal memuat perangkat dari public.device.', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Gagal memuat data perangkat dari public.device.'

        setDeviceLoad({
          status: 'error',
          message,
        })
      })

    return () => {
      active = false
    }
  }, [deviceReloadKey])

  // Refresh devices dan tunggu sampai data terbaru diterima
  const refreshDevices = async (): Promise<void> => {
    setDeviceLoad((current) => ({
      status: 'loading',
      ...(current.status === 'loaded'
        ? { previousDevices: current.devices }
        : {}),
    }) as DeviceLoadState)

    try {
      const loadedDevices = await fetchDevices()

      setDeviceLoad({
        status: 'loaded',
        devices: loadedDevices,
      })
    } catch (error) {
      console.error('Gagal memperbarui daftar perangkat.', error)

      const message =
        error instanceof Error
          ? error.message
          : 'Gagal memperbarui daftar perangkat.'

      setDeviceLoad({
        status: 'error',
        message,
      })

      throw error
    }
  }

  // Fetch operational snapshot untuk data selain daftar perangkat di DevicesPage
  useEffect(() => {
    let active = true

    void fetchOperationalSnapshot()
      .then((snapshot) => {
        if (!active) return

        if (snapshot.errors.length) {
          console.error(
            'Beberapa sumber data operasional gagal dimuat.',
            snapshot.errors,
          )

          toast.error(
            'Sebagian data tidak tersedia: ' + snapshot.errors.join(' · '),
          )
        }

        setOperationalLoad({
          status: 'loaded',
          snapshot,
        })
      })
      .catch((error: unknown) => {
        if (!active) return

        console.error('Gagal memuat data operasional Supabase.', error)

        const message =
          error instanceof Error
            ? error.message
            : 'Gagal memuat data operasional Supabase.'

        setOperationalLoad({
          status: 'error',
          message,
        })

        toast.error(message)
      })

    return () => {
      active = false
    }
  }, [operationalReloadKey])

  // Supabase Realtime
  useEffect(() => {
    const scheduleRefresh = (
      refreshWorkers: boolean,
      refreshDeviceList = false,
    ) => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }

      refreshTimerRef.current = setTimeout(() => {
        setOperationalReloadKey((key) => key + 1)

        if (refreshWorkers) {
          setWorkerReloadKey((key) => key + 1)
        }

        if (refreshDeviceList) {
          setDeviceReloadKey((key) => key + 1)
        }
      }, 750)
    }

    const channel = supabase
      .channel('safezone-operational-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'event' },
        () => scheduleRefresh(false),
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'fix_log' },
        () => scheduleRefresh(false),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'assignment' },
        () => scheduleRefresh(false),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'device' },
        () => scheduleRefresh(false, true),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'zone' },
        () => scheduleRefresh(false),
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'worker' },
        () => scheduleRefresh(true),
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected')
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT'
        ) {
          setRealtimeStatus('error')
          console.error(`Realtime Supabase tidak tersedia: ${status}.`)
        }
      })

    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current)
      }

      void supabase.removeChannel(channel)
    }
  }, [])

  const operationalSnapshot =
    operationalLoad.status === 'loaded'
      ? operationalLoad.snapshot
      : emptyOperationalSnapshot

  const operationalDataStatus =
    operationalLoad.status === 'loading'
      ? 'loading'
      : operationalLoad.status === 'error' ||
          operationalSnapshot.errors.length > 0
        ? 'error'
        : 'loaded'

  const connectionStatus =
    operationalDataStatus !== 'loaded'
      ? operationalDataStatus
      : realtimeStatus === 'error'
        ? 'error'
        : realtimeStatus === 'connecting'
          ? 'loading'
          : 'loaded'

  const getResourceStatus = (
    resource: keyof OperationalSnapshot['resourceErrors'],
  ): 'loading' | 'loaded' | 'error' =>
    operationalLoad.status === 'loading'
      ? 'loading'
      : operationalLoad.status === 'error' ||
          operationalSnapshot.resourceErrors[resource]
        ? 'error'
        : 'loaded'

  const zoneDataStatus = getResourceStatus('zones')
  const positionDataStatus = getResourceStatus('positions')
  const latestFixDataStatus = getResourceStatus('latestFixes')
  const eventDataStatus = getResourceStatus('events')
  const assignmentDataStatus = getResourceStatus('assignments')

  const mapDataStatus =
    zoneDataStatus === 'loading' ||
    positionDataStatus === 'loading' ||
    latestFixDataStatus === 'loading' ||
    eventDataStatus === 'loading'
      ? 'loading'
      : zoneDataStatus === 'error' ||
          positionDataStatus === 'error' ||
          latestFixDataStatus === 'error' ||
          eventDataStatus === 'error'
        ? 'error'
        : 'loaded'

  const safetyDataStatus =
    workerLoad.status === 'loading' || eventDataStatus === 'loading'
      ? 'loading'
      : workerLoad.status === 'error' || eventDataStatus === 'error'
        ? 'error'
        : 'loaded'

  const baseWorkers =
    workerLoad.status === 'loaded' ? workerLoad.workers : []

  const devices =
    deviceLoad.status === 'loaded' ? deviceLoad.devices : []

  const assignmentsByWorker = new Map<
    string,
    OperationalSnapshot['assignments'][number]
  >()

  operationalSnapshot.assignments.forEach((assignment) => {
    if (!assignmentsByWorker.has(assignment.workerId)) {
      assignmentsByWorker.set(assignment.workerId, assignment)
    }
  })

  const devicesById = new Map(
    operationalSnapshot.devices.map((device) => [device.id, device]),
  )

  const workers = baseWorkers.map((worker) => {
    const assignment = assignmentsByWorker.get(worker.id)
    const device = assignment
      ? devicesById.get(assignment.deviceId)
      : undefined

    return {
      ...worker,
      deviceId: assignment?.deviceId ?? null,
      deviceBattery: device?.battery ?? null,
      deviceState: device?.state ?? null,
      deviceLastSeen: device?.lastSeen ?? null,
      shiftStart: assignment?.shiftStart ?? null,
      shiftEnd: assignment?.shiftEnd ?? null,
    }
  })

  const zones = operationalSnapshot.zones
  const activeZones = useMemo(
    () => zones.filter((zone) => isCurrentZone(zone)),
    [zones],
  )

  const zoneAlertSummary = useMemo(() => {
    const latestCoordByDevice = new Map<
      string,
      { timestamp: string; coordinates: [number, number] }
    >()

    operationalSnapshot.positions.forEach((position) => {
      latestCoordByDevice.set(position.deviceId, {
        timestamp: position.timestamp,
        coordinates: position.geometry.coordinates,
      })
    })

    operationalSnapshot.latestFixes.forEach((fix) => {
      const existing = latestCoordByDevice.get(fix.deviceId)
      if (existing && Date.parse(existing.timestamp) >= Date.parse(fix.timestamp)) {
        return
      }
      latestCoordByDevice.set(fix.deviceId, {
        timestamp: fix.timestamp,
        coordinates: fix.geometry.coordinates,
      })
    })

    let dangerCount = 0
    let warningCount = 0

    latestCoordByDevice.forEach(({ coordinates }) => {
      const matchedZones = findZonesContainingPoint(coordinates, activeZones)
      if (matchedZones.length === 0) return
      const level = getHighestAlertLevel(matchedZones)
      if (level === 'DANGER') dangerCount += 1
      else if (level === 'WARNING') warningCount += 1
    })

    return { dangerCount, warningCount }
  }, [activeZones, operationalSnapshot.latestFixes, operationalSnapshot.positions])

  const assignedWorkerCount = new Set(
    workers
      .filter((worker) => worker.active && worker.deviceId)
      .map((worker) => worker.id),
  ).size

  const activeDeviceCount = operationalSnapshot.devices.filter((device) =>
    isDeviceRecentlySeen(device.lastSeen),
  ).length

  const filteredWorkers = useMemo(() => {
    const query = search.trim().toLowerCase()

    return workers.filter((worker) => {
      const matchesQuery =
        !query ||
        [worker.fullName, worker.roleTitle, worker.company, worker.deviceId]
          .join(' ')
          .toLowerCase()
          .includes(query)

      const matchesStatus =
        statusFilter === 'SEMUA' ||
        (statusFilter === 'AKTIF' ? worker.active : !worker.active)

      return matchesQuery && matchesStatus
    })
  }, [search, statusFilter, workers])

  const workerTotals = useMemo(() => {
    const active = workers.filter((worker) => worker.active).length

    return {
      total: workers.length,
      active,
      inactive: workers.length - active,
    }
  }, [workers])

  const notify = (message: string) => toast(message)

  const retryWorkerLoad = () => {
    setWorkerLoad({ status: 'loading' })
    setWorkerReloadKey((key) => key + 1)
  }

  const refreshOperationalData = () => {
    setOperationalLoad({ status: 'loading' })
    setOperationalReloadKey((key) => key + 1)
  }

  const saveZone = async (zone: Parameters<typeof publishZone>[0]) => {
    await publishZone(zone)
    refreshOperationalData()
    notify(`Zona ${zone.id} berhasil dipublikasikan ke Supabase.`)
  }

  const archiveSavedZone = async (zoneId: string) => {
    await archiveZone(zoneId)
    refreshOperationalData()
    notify(`Zona ${zoneId} berhasil diarsipkan.`)
  }

  const deleteSavedZone = async (zoneId: string) => {
    await deleteZone(zoneId)
    refreshOperationalData()
    notify(`Zona ${zoneId} berhasil dihapus.`)
  }

  const handleCreateWorker = async (worker: Omit<Worker, 'id'>) => {
    await createWorker(worker)
    setWorkerReloadKey((key) => key + 1)
    notify('Personel berhasil ditambahkan.')
  }

  const handleUpdateWorker = async (
    id: string,
    updates: Partial<Omit<Worker, 'id'>>,
  ) => {
    await updateWorker(id, updates)
    setWorkerReloadKey((key) => key + 1)
    notify('Data personel berhasil diperbarui.')
  }

  const handleDeleteWorker = async (id: string) => {
    await deleteWorker(id)
    setWorkerReloadKey((key) => key + 1)
    notify('Personel berhasil dihapus.')
  }

  const exportWorkers = (
    workersToExport: Worker[] = filteredWorkers,
  ) => {
    if (workerLoad.status !== 'loaded') {
      notify('Data personel belum tersedia untuk diekspor.')
      return
    }

    const rows = [
      [
        'ID',
        'Nama',
        'Jabatan',
        'Perusahaan',
        'Status',
        'Perangkat aktif',
        'Mulai shift',
        'Akhir shift',
        'Baterai (%)',
      ],
      ...workersToExport.map((worker) => [
        worker.id,
        worker.fullName,
        worker.roleTitle ?? '',
        worker.company ?? '',
        worker.active ? 'AKTIF' : 'NONAKTIF',
        worker.deviceId ?? '',
        worker.shiftStart ?? '',
        worker.shiftEnd ?? '',
        worker.deviceBattery === null ||
        worker.deviceBattery === undefined
          ? ''
          : String(worker.deviceBattery),
      ]),
    ]

    const csv = rows
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n')

    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )

    const link = document.createElement('a')
    link.href = url
    link.download = 'personel-worker.csv'
    link.click()

    URL.revokeObjectURL(url)
    notify('CSV personel dari public.worker berhasil diunduh.')
  }

  const pageInfo = titleByPage[activePage]

  return (
    <div
      className={`control-room ${resolvedTheme === 'dark' ? 'dark' : ''} ${
        sidebarCollapsed ? 'sidebar-collapsed' : ''
      }`}
    >
      <Toaster theme={resolvedTheme} position="top-right" duration={3000} closeButton />

      <AppSidebar
        activePage={activePage}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        workerCount={workers.length}
        onNavigate={(page) => {
          setActivePage(page)
        }}
        onToggleCollapsed={() =>
          setSidebarCollapsed((collapsed) => !collapsed)
        }
        onCloseMobile={() => setMobileNavOpen(false)}
        onSettings={() => setActivePage('settings')}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              aria-label="Menu"
              aria-expanded={mobileNavOpen}
            >
              <Menu size={19} />
            </button>

            <button
              type="button"
              className={`site-select transition-colors ${
                zoneAlertSummary.dangerCount > 0
                  ? 'border-red-500/45! bg-red-500/10! hover:bg-red-500/15! dark:border-[#ff8580]/55! dark:bg-[#ff8580]/12! dark:hover:bg-[#ff8580]/18!'
                  : zoneAlertSummary.warningCount > 0
                    ? 'border-amber-500/45! bg-amber-500/10! hover:bg-amber-500/15! dark:border-[#ffb84f]/45! dark:bg-[#ffb84f]/10! dark:hover:bg-[#ffb84f]/16!'
                    : 'border-emerald-500/35! hover:border-emerald-500/55! dark:border-[#48d5a3]/30! dark:hover:border-[#48d5a3]/50!'
              }`}
              onClick={() => setActivePage('map')}
              title="Buka Peta situasional"
            >
              <span
                className={`site-icon ${
                  zoneAlertSummary.dangerCount > 0
                    ? 'bg-red-500/15! text-red-600! dark:bg-[#ff8580]/20! dark:text-[#ff8580]!'
                    : zoneAlertSummary.warningCount > 0
                      ? 'bg-amber-500/15! text-amber-600! dark:bg-[#ffb84f]/20! dark:text-[#ffb84f]!'
                      : 'bg-emerald-500/15! text-emerald-600! dark:bg-[#48d5a3]/15! dark:text-[#48d5a3]!'
                }`}
              >
                {zoneAlertSummary.dangerCount > 0 ? (
                  <ShieldAlert size={16} />
                ) : zoneAlertSummary.warningCount > 0 ? (
                  <AlertTriangle size={16} />
                ) : (
                  <ShieldCheck size={16} />
                )}
              </span>
              <span>
                <strong
                  className={
                    zoneAlertSummary.dangerCount > 0
                      ? 'text-red-700! dark:text-[#ff8580]!'
                      : zoneAlertSummary.warningCount > 0
                        ? 'text-amber-700! dark:text-[#ffb84f]!'
                        : undefined
                  }
                >
                  {operationalDataStatus === 'loading'
                    ? 'Memeriksa status bahaya…'
                    : `${zoneAlertSummary.dangerCount} personel dalam bahaya`}
                </strong>
                {/* <small>
                  {operationalDataStatus === 'loading'
                    ? 'Evaluasi polygon zona aktif'
                    : zoneAlertSummary.dangerCount > 0
                      ? `${zoneAlertSummary.warningCount > 0 ? `${zoneAlertSummary.warningCount} waspada · ` : ''}Klik untuk pantau di peta`
                      : zoneAlertSummary.warningCount > 0
                        ? `${zoneAlertSummary.warningCount} personel di zona waspada · Buka peta`
                        : 'Semua personel di area aman'}
                </small> */}
              </span>
              <ArrowRight size={14} className="text-destructive!" />
            </button>
            

            <div className="topbar-time">
              <Clock3 size={14} />
              <span>SHIFT</span>
              <strong>Assignment aktif dari database</strong>
            </div>
          </div>

          <div className="topbar-right">
            <span className={`connection-badge worker-db-${connectionStatus}`}>
              <span />
              {operationalLoad.status === 'loading'
                ? 'MEMUAT DATA OPERASIONAL'
                : operationalLoad.status === 'error' ||
                    operationalSnapshot.errors.length > 0
                  ? 'DATA OPERASIONAL PARSIAL'
                  : realtimeStatus === 'connected'
                    ? 'SUPABASE TERHUBUNG'
                    : realtimeStatus === 'error'
                      ? 'REALTIME TIDAK TERSEDIA'
                      : 'REALTIME MENYAMBUNG'}
            </span>

            <button
              className="profile-button"
              onClick={() => void onSignOut()}
              title="Keluar dari akun"
              aria-label={`Keluar dari akun ${userEmail}`}
            >
              <span className="profile-avatar">
                {userEmail.slice(0, 2).toUpperCase()}
              </span>
              <span>
                <strong>{userEmail}</strong>
                <small>Akun terautentikasi</small>
              </span>
              <LogOut size={14} />
            </button>
          </div>
        </header>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <h1>{pageInfo.title}</h1>
              {/* <p>{pageInfo.subtitle}</p> */}
            </div>

            <div className="heading-tools">
              <span className="data-disclaimer">
                <Shield size={14} />
                {operationalLoad.status === 'loading'
                  ? 'Memuat data'
                  : operationalSnapshot.errors.length
                    ? 'Sebagian data tidak tersedia'
                    : 'Data operasional'}
              </span>

              {/* <button
                className="icon-button"
                aria-label="Bantuan"
                onClick={() =>
                  notify(
                    'Proof of concept berbasis GPS permukaan; validasi operasional dan prosedur K3 tetap diperlukan.',
                  )
                }
              >
                <CircleHelp size={17} />
              </button> */}
            </div>
          </div>

          {activePage === 'overview' && (
            <OverviewPage
              workers={workers}
              dataStatus={workerLoad.status}
              operationalStatus={operationalDataStatus}
              activeWorkerCount={workerTotals.active}
              assignedWorkerCount={assignedWorkerCount}
              activeDeviceCount={activeDeviceCount}
              zones={activeZones}
              positions={operationalSnapshot.positions}
              latestFixes={operationalSnapshot.latestFixes}
              assignments={operationalSnapshot.assignments}
              events={operationalSnapshot.events}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'map' && (
            <MapPage
              zones={activeZones}
              positions={operationalSnapshot.positions}
              latestFixes={operationalSnapshot.latestFixes}
              devices={devices}
              assignments={operationalSnapshot.assignments}
              workers={workers}
              events={operationalSnapshot.events}
              dataStatus={mapDataStatus}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'presence' && (
            <PresencePage
              workers={filteredWorkers}
              workerTotals={workerTotals}
              dataStatus={workerLoad.status}
              search={search}
              setSearch={setSearch}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              onExport={() => exportWorkers(filteredWorkers)}
              onReload={retryWorkerLoad}
              onNotify={notify}
              onCreateWorker={handleCreateWorker}
              onUpdateWorker={handleUpdateWorker}
              onDeleteWorker={handleDeleteWorker}
            />
          )}

          {activePage === 'devices' && (
            <DevicesPage
              devices={devices}
              assignments={operationalSnapshot.assignments}
              workers={workers}
              zones={activeZones}
              latestFixes={operationalSnapshot.latestFixes}
              onRefresh={async () => {
                refreshOperationalData()
                await refreshDevices()
              }}
              dataStatus={
                workerLoad.status === 'loading' ||
                deviceLoad.status === 'loading' ||
                assignmentDataStatus === 'loading'
                  ? 'loading'
                  : workerLoad.status === 'error' ||
                      deviceLoad.status === 'error' ||
                      assignmentDataStatus === 'error'
                    ? 'error'
                    : 'loaded'
              }
            />
          )}

          {activePage === 'zones' && (
            <ZonesPage
              zones={zones}
              dataStatus={zoneDataStatus}
              onPublishZone={saveZone}
              onArchiveZone={archiveSavedZone}
              onDeleteZone={deleteSavedZone}
              onRefresh={refreshOperationalData}
              onNotify={notify}
            />
          )}

          {activePage === 'clearance' && (
            <ClearancePage
              workers={workers}
              events={operationalSnapshot.events}
              loading={safetyDataStatus === 'loading'}
              dataStatus={safetyDataStatus}
            />
          )}

          {activePage === 'muster' && (
            <MusterPage
              workers={workers}
              events={operationalSnapshot.events}
              loading={safetyDataStatus === 'loading'}
              dataStatus={safetyDataStatus}
            />
          )}

          {activePage === 'analytics' && (
            <AnalyticsPage
              events={operationalSnapshot.events}
              loading={eventDataStatus === 'loading'}
              dataStatus={eventDataStatus}
            />
          )}

          {activePage === 'audit' && <AuditPage />}

          {activePage === 'settings' && (
            <SettingsPage
              theme={theme}
              resolvedTheme={resolvedTheme}
              systemTheme={systemTheme}
              onThemeChange={(nextTheme) => {
                onThemeChange(nextTheme)
                notify(
                  `Tema diubah ke ${
                    nextTheme === 'light'
                      ? 'Light'
                      : nextTheme === 'dark'
                        ? 'Dark'
                        : 'System'
                  }.`,
                )
              }}
            />
          )}

          <footer className="app-footer">
            <span>
              <Shield size={13} /> Prototipe pembelajaran · bukan sistem
              keselamatan operasional
            </span>
            <span>
              Data operasional dari Supabase <i /> Posisi hanya ditampilkan
              jika pembaruan ≤ 15 menit
            </span>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App