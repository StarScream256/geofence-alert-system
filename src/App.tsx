import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  LogOut,
  MapPin,
  Menu,
  Shield,
  X,
} from 'lucide-react'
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
import { ZonesPage } from './pages/ZonesPage'
import {
  archiveZone,
  fetchOperationalSnapshot,
  getCurrentSafetyStates,
  isCurrentZone,
  isDeviceRecentlySeen,
  publishZone,
} from './data/operational'
import { fetchWorkers } from './data/workers'
import type { WorkerStatusFilter } from './pages/PresencePage'
import type { OperationalSnapshot, PageKey, Worker } from './types'

const titleByPage: Record<PageKey, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ikhtisar operasional',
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
}

type WorkerLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; workers: Worker[] }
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
  events: [],
  resourceErrors: {},
  errors: [],
}

function escapeCsvCell(value: string) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
      setAuthError('')
    })

    return () => subscription.unsubscribe()
  }, [])

  const signOut = async () => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) {
        console.error('Gagal mengakhiri sesi Supabase.', error)
        setAuthError(`Gagal keluar: ${error.message}`)
      }
    } catch (error) {
      console.error('Gagal mengakhiri sesi Supabase.', error)
      setAuthError(error instanceof Error ? `Gagal keluar: ${error.message}` : 'Gagal keluar dari akun.')
    }
  }

  if (authLoading) {
    return (
      <main
        className="dark grid min-h-screen place-items-center bg-background text-sm text-muted-foreground"
        role="status"
      >
        Memeriksa sesi akun…
      </main>
    )
  }

  if (!session) return <LoginPage initialError={authError} />

  return (
    <Dashboard
      session={session}
      authError={authError}
      onClearAuthError={() => setAuthError('')}
      onSignOut={signOut}
    />
  )
}

function Dashboard({
  session,
  authError,
  onClearAuthError,
  onSignOut,
}: {
  session: Session
  authError: string
  onClearAuthError: () => void
  onSignOut: () => Promise<void>
}) {
  const [activePage, setActivePage] = useState<PageKey>('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [workerLoad, setWorkerLoad] = useState<WorkerLoadState>({ status: 'loading' })
  const [workerReloadKey, setWorkerReloadKey] = useState(0)
  const [operationalLoad, setOperationalLoad] = useState<OperationalLoadState>({ status: 'loading' })
  const [operationalReloadKey, setOperationalReloadKey] = useState(0)
  const [realtimeStatus, setRealtimeStatus] = useState<'connecting' | 'connected' | 'error'>('connecting')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<WorkerStatusFilter>('SEMUA')
  const [notice, setNotice] = useState('')
  const userEmail = session.user.email ?? 'Pengguna'
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    let active = true

    void fetchWorkers()
      .then((loadedWorkers) => {
        if (active) setWorkerLoad({ status: 'loaded', workers: loadedWorkers })
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Gagal memuat personel dari tabel public.worker.', error)
        setWorkerLoad({
          status: 'error',
          message: 'Data personel gagal dimuat dari public.worker. Periksa koneksi Supabase dan kebijakan SELECT/RLS.',
        })
      })

    return () => {
      active = false
    }
  }, [workerReloadKey])

  useEffect(() => {
    let active = true

    void fetchOperationalSnapshot()
      .then((snapshot) => {
        if (!active) return
        if (snapshot.errors.length) {
          console.error('Beberapa sumber data operasional gagal dimuat.', snapshot.errors)
        }
        setOperationalLoad({ status: 'loaded', snapshot })
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Gagal memuat data operasional Supabase.', error)
        setOperationalLoad({
          status: 'error',
          message: error instanceof Error ? error.message : 'Gagal memuat data operasional Supabase.',
        })
      })

    return () => {
      active = false
    }
  }, [operationalReloadKey])

  useEffect(() => {
    const scheduleRefresh = (refreshWorkers: boolean) => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      refreshTimerRef.current = setTimeout(() => {
        setOperationalReloadKey((key) => key + 1)
        if (refreshWorkers) setWorkerReloadKey((key) => key + 1)
      }, 750)
    }

    const channel = supabase
      .channel('safezone-operational-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'event' }, () => scheduleRefresh(false))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fix_log' }, () => scheduleRefresh(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assignment' }, () => scheduleRefresh(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'device' }, () => scheduleRefresh(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'zone' }, () => scheduleRefresh(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'worker' }, () => scheduleRefresh(true))
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('connected')
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeStatus('error')
          console.error(`Realtime Supabase tidak tersedia: ${status}.`)
        }
      })

    return () => {
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
      void supabase.removeChannel(channel)
    }
  }, [])

  const operationalSnapshot =
    operationalLoad.status === 'loaded' ? operationalLoad.snapshot : emptyOperationalSnapshot
  const operationalDataStatus =
    operationalLoad.status === 'loading'
      ? 'loading'
      : operationalLoad.status === 'error' || operationalSnapshot.errors.length > 0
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
      : operationalLoad.status === 'error' || operationalSnapshot.resourceErrors[resource]
        ? 'error'
        : 'loaded'
  const zoneDataStatus = getResourceStatus('zones')
  const positionDataStatus = getResourceStatus('positions')
  const eventDataStatus = getResourceStatus('events')
  const deviceDataStatus = getResourceStatus('devices')
  const assignmentDataStatus = getResourceStatus('assignments')
  const mapDataStatus =
    zoneDataStatus === 'loading' || positionDataStatus === 'loading' || eventDataStatus === 'loading'
      ? 'loading'
      : zoneDataStatus === 'error' || positionDataStatus === 'error' || eventDataStatus === 'error'
        ? 'error'
        : 'loaded'
  const safetyDataStatus =
    workerLoad.status === 'loading' || eventDataStatus === 'loading'
      ? 'loading'
      : workerLoad.status === 'error' || eventDataStatus === 'error'
        ? 'error'
        : 'loaded'
  const baseWorkers = workerLoad.status === 'loaded' ? workerLoad.workers : []
  const assignmentsByWorker = new Map<string, OperationalSnapshot['assignments'][number]>()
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
    const device = assignment ? devicesById.get(assignment.deviceId) : undefined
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
  const activeZones = zones.filter((zone) => isCurrentZone(zone))
  const safetyStates = getCurrentSafetyStates(operationalSnapshot.events)
  const workersInWarningOrDanger = workers.filter(
    (worker) =>
      worker.deviceId &&
      ['WARNING', 'DANGER'].includes(safetyStates.get(worker.deviceId) ?? ''),
  ).length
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
    return { total: workers.length, active, inactive: workers.length - active }
  }, [workers])

  const notify = (message: string) => setNotice(message)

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

  const exportWorkers = (workersToExport: Worker[] = filteredWorkers) => {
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
        worker.deviceBattery === null || worker.deviceBattery === undefined
          ? ''
          : String(worker.deviceBattery),
      ]),
    ]
    const csv = rows
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'personel-worker.csv'
    link.click()
    URL.revokeObjectURL(url)
    notify('CSV personel dari public.worker berhasil diunduh.')
  }

  const pageInfo = titleByPage[activePage]

  return (
    <div className={`control-room dark ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <AppSidebar
        activePage={activePage}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileNavOpen}
        workerCount={workers.length}
        onNavigate={(page) => {
          setActivePage(page)
          setNotice('')
        }}
        onToggleCollapsed={() => setSidebarCollapsed((collapsed) => !collapsed)}
        onCloseMobile={() => setMobileNavOpen(false)}
        onSettings={() => notify('Pengaturan akun dan sistem belum tersedia di aplikasi.')}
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
            <button className="site-select" onClick={() => setActivePage('map')}>
              <span className="site-icon"><MapPin size={16} /></span>
              <span><strong>Area operasional</strong><small>Zona SITE dibaca dari Supabase</small></span>
              <ChevronDown size={15} />
            </button>
            <div className="topbar-time"><Clock3 size={14} /><span>SHIFT</span><strong>Assignment aktif dari database</strong></div>
          </div>
          <div className="topbar-right">
            <span className={`connection-badge worker-db-${connectionStatus}`}>
              <span />
              {operationalLoad.status === 'loading'
                ? 'MEMUAT DATA OPERASIONAL'
                : operationalLoad.status === 'error' || operationalSnapshot.errors.length > 0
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
              <span className="profile-avatar">{userEmail.slice(0, 2).toUpperCase()}</span>
              <span><strong>{userEmail}</strong><small>Akun terautentikasi</small></span>
              <LogOut size={14} />
            </button>
          </div>
        </header>

        <main className="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> SAFEZONE CONTROL <span className="eyebrow-divider">/</span> POC</div>
              <h1>{pageInfo.title}</h1>
              <p>{pageInfo.subtitle}</p>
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
              <button
                className="icon-button"
                aria-label="Bantuan"
                onClick={() => notify('Proof of concept berbasis GPS permukaan; validasi operasional dan prosedur K3 tetap diperlukan.')}
              >
                <CircleHelp size={17} />
              </button>
            </div>
          </div>

          {notice && (
            <div className="notice-banner" role="status">
              <CheckCircle2 size={16} />
              <span>{notice}</span>
              <button aria-label="Tutup notifikasi" onClick={() => setNotice('')}><X size={15} /></button>
            </div>
          )}
          {authError && (
            <div className="notice-banner auth-session-error" role="alert">
              <AlertTriangle size={16} />
              <span>{authError}</span>
              <button aria-label="Tutup pesan autentikasi" onClick={onClearAuthError}><X size={15} /></button>
            </div>
          )}
          {workerLoad.status === 'error' && (
            <div className="notice-banner worker-load-error" role="alert">
              <AlertTriangle size={16} />
              <span>{workerLoad.message}</span>
              <button className="notice-retry" onClick={retryWorkerLoad}>Coba lagi</button>
            </div>
          )}
          {operationalLoad.status === 'error' && (
            <div className="notice-banner worker-load-error" role="alert">
              <AlertTriangle size={16} />
              <span>Data operasional Supabase gagal dimuat: {operationalLoad.message}</span>
              <button className="notice-retry" onClick={refreshOperationalData}>Coba lagi</button>
            </div>
          )}
          {operationalLoad.status === 'loaded' && operationalSnapshot.errors.length > 0 && (
            <div className="notice-banner worker-load-error" role="alert">
              <AlertTriangle size={16} />
              <span>
                Sebagian data tidak tersedia: {operationalSnapshot.errors.join(' · ')}
              </span>
              <button className="notice-retry" onClick={refreshOperationalData}>Coba lagi</button>
            </div>
          )}

          {activePage === 'overview' && (
            <OverviewPage
              workers={workers}
              dataStatus={workerLoad.status}
              operationalStatus={operationalDataStatus}
              activeWorkerCount={workerTotals.active}
              assignedWorkerCount={assignedWorkerCount}
              activeDeviceCount={activeDeviceCount}
              workersInWarningOrDanger={workersInWarningOrDanger}
              zones={activeZones}
              positions={operationalSnapshot.positions}
              events={operationalSnapshot.events}
              onNavigate={setActivePage}
              onExport={() => exportWorkers(workers)}
            />
          )}
          {activePage === 'map' && (
            <MapPage
              zones={activeZones}
              positions={operationalSnapshot.positions}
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
            />
          )}
          {activePage === 'devices' && (
            <DevicesPage
              devices={operationalSnapshot.devices}
              assignments={operationalSnapshot.assignments}
              workers={workers}
              dataStatus={
                workerLoad.status === 'loading' || deviceDataStatus === 'loading' || assignmentDataStatus === 'loading'
                  ? 'loading'
                  : workerLoad.status === 'error' || deviceDataStatus === 'error' || assignmentDataStatus === 'error'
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

          <footer className="app-footer">
            <span><Shield size={13} /> Prototipe pembelajaran · bukan sistem keselamatan operasional</span>
            <span>Data operasional dari Supabase <i /> Posisi hanya ditampilkan jika pembaruan ≤ 15 menit</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App
