import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  Clock3,
  FileText,
  Gauge,
  Layers3,
  LogOut,
  Map,
  MapPin,
  Menu,
  Settings,
  Shield,
  Siren,
  Users,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabaseClient'
import { AuditPage } from './pages/AuditPage'
import { AnalyticsPage } from './pages/AnalyticsPage'
import { ClearancePage } from './pages/ClearancePage'
import { LoginPage } from './pages/LoginPage'
import { MapPage } from './pages/MapPage'
import { MusterPage } from './pages/MusterPage'
import { OverviewPage } from './pages/OverviewPage'
import { PresencePage } from './pages/PresencePage'
import { ZonesPage } from './pages/ZonesPage'
import { initialWorkers, readZones, ZONES_STORAGE_KEY } from './data/demoData'
import type { PageKey, Zone } from './types'

const navItems: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: 'overview', label: 'Ikhtisar', icon: Activity },
  { key: 'map', label: 'Peta situasional', icon: Map },
  { key: 'zones', label: 'Zona geofence', icon: Layers3 },
  { key: 'presence', label: 'Personel', icon: Users },
  { key: 'clearance', label: 'Clearance', icon: ClipboardCheck },
  { key: 'muster', label: 'Roll-call', icon: Siren },
  { key: 'analytics', label: 'Analitik', icon: Gauge },
  { key: 'audit', label: 'Audit & privasi', icon: FileText },
]

const titleByPage: Record<PageKey, { title: string; subtitle: string }> = {
  overview: {
    title: 'Ikhtisar operasional',
    subtitle: 'Visibilitas keselamatan area uji · data personel sintetis',
  },
  map: {
    title: 'Peta situasional',
    subtitle: 'Peta dasar OpenStreetMap · geometri lokal tersimpan di browser ini',
  },
  zones: {
    title: 'Zona geofence',
    subtitle: 'Gambar dan edit polygon di atas peta OpenStreetMap',
  },
  presence: {
    title: 'Daftar kehadiran personel',
    subtitle: 'Roster perangkat dan status lapangan · identitas sintetis',
  },
  clearance: {
    title: 'Pemeriksaan clearance',
    subtitle: 'Pemeriksaan keselamatan pra-peledakan berdasarkan data simulasi',
  },
  muster: {
    title: 'Roll-call darurat',
    subtitle: 'Pantau konfirmasi di titik kumpul dan personel yang belum terverifikasi',
  },
  analytics: {
    title: 'Analitik spasial',
    subtitle: 'Eksplorasi GEOINT · keluaran demonstrasi sintetis, bukan hasil statistik',
  },
  audit: {
    title: 'Audit & privasi',
    subtitle: 'Jejak aktivitas demonstrasi dan prinsip akses data',
  },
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
    return <main className="auth-loading" role="status">Memeriksa sesi akun…</main>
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
  const [workers] = useState(initialWorkers)
  const [zoneLoadResult] = useState(readZones)
  const [zones, setZones] = useState<Zone[]>(zoneLoadResult.zones)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('SEMUA STATUS')
  const [notice, setNotice] = useState(zoneLoadResult.error ?? '')
  const [musterActive, setMusterActive] = useState(false)
  const [musteredIds, setMusteredIds] = useState<string[]>(['W-004', 'W-006'])
  const [clearanceResult, setClearanceResult] = useState<
    'NOT_CHECKED' | 'NOT_CLEAR' | 'UNCERTAIN' | 'CLEAR'
  >('NOT_CHECKED')
  const [selectedZone, setSelectedZone] = useState('ZN-BLAST-04')
  const [privacyMode, setPrivacyMode] = useState<'ZONE_LEVEL' | 'FULL'>('ZONE_LEVEL')
  const [cellSize, setCellSize] = useState('50 m')
  const userEmail = session.user.email ?? 'Pengguna'

  const filteredWorkers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return workers.filter((worker) => {
      const matchesQuery =
        !query ||
        [worker.name, worker.role, worker.company, worker.device, worker.area]
          .join(' ')
          .toLowerCase()
          .includes(query)
      const matchesStatus = statusFilter === 'SEMUA STATUS' || worker.status === statusFilter
      return matchesQuery && matchesStatus
    })
  }, [search, statusFilter, workers])

  const counts = useMemo(
    () => ({
      safe: workers.filter((worker) => worker.status === 'AMAN').length,
      warn: workers.filter((worker) => worker.status === 'PERINGATAN').length,
      danger: workers.filter((worker) => worker.status === 'BAHAYA').length,
      check: workers.filter((worker) => worker.status === 'PERLU DICEK').length,
      offline: workers.filter((worker) => worker.status === 'OFFLINE').length,
    }),
    [workers],
  )

  const notify = (message: string) => setNotice(message)

  const saveZones = (nextZones: Zone[]) => {
    try {
      localStorage.setItem(ZONES_STORAGE_KEY, JSON.stringify(nextZones))
      setZones(nextZones)
      return true
    } catch (error) {
      console.error('Gagal menyimpan geofence ke browser.', error)
      notify('Geofence gagal disimpan. Periksa ruang dan izin penyimpanan browser.')
      return false
    }
  }

  const runClearance = () => {
    const hasHazard = workers.some((worker) => worker.status === 'BAHAYA')
    const hasStale = workers.some(
      (worker) => worker.status === 'OFFLINE' || worker.status === 'PERLU DICEK',
    )
    setClearanceResult(hasHazard ? 'NOT_CLEAR' : hasStale ? 'UNCERTAIN' : 'CLEAR')
    notify('Pemeriksaan dihitung dari roster sintetis yang tersedia pada layar.')
  }

  const toggleMuster = (workerId: string) => {
    setMusteredIds((current) =>
      current.includes(workerId)
        ? current.filter((id) => id !== workerId)
        : [...current, workerId],
    )
  }

  const exportWorkers = () => {
    const rows = [
      ['ID', 'Nama sintetis', 'Peran', 'Perusahaan sintetis', 'Device ID', 'Status', 'Area simulasi'],
      ...filteredWorkers.map((worker) => [
        worker.id,
        worker.name,
        worker.role,
        worker.company,
        worker.device,
        worker.status,
        worker.area,
      ]),
    ]
    const csv = rows
      .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(','))
      .join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'roster-simulasi.csv'
    link.click()
    URL.revokeObjectURL(url)
    notify('CSV roster sintetis berhasil diunduh.')
  }

  const pageInfo = titleByPage[activePage]

  return (
    <div className="control-room">
      {mobileNavOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Tutup navigasi"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside className={`sidebar ${mobileNavOpen ? 'sidebar-open' : ''}`}>
        <a
          href="#overview"
          className="brand"
          aria-label="SafeZone Control, kembali ke ikhtisar"
          onClick={(event) => {
            event.preventDefault()
            setActivePage('overview')
            setMobileNavOpen(false)
          }}
        >
          <span className="brand-mark"><Shield size={20} /></span>
          <span className="brand-copy">SafeZone<span>Control</span></span>
        </a>
        <div className="sidebar-version">POC <span>v0.1</span></div>
        <nav className="side-nav" aria-label="Navigasi utama">
          {navItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${activePage === key ? 'active' : ''}`}
              onClick={() => {
                setActivePage(key)
                setMobileNavOpen(false)
                setNotice('')
              }}
              title={label}
              aria-current={activePage === key ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {key === 'presence' && <span className="nav-count">{workers.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="synthetic-note"><span /> DATA SINTETIS</div>
          <button className="nav-item" onClick={() => notify('Pengaturan demo belum terhubung ke konfigurasi backend.')}>
            <Settings size={18} /><span>Pengaturan</span>
          </button>
        </div>
      </aside>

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
            <button className="site-select" onClick={() => notify('Peta awal menampilkan Indonesia; belum ada lokasi operasional yang dikonfigurasi.')}>
              <span className="site-icon"><MapPin size={16} /></span>
              <span><strong>Area Uji Simulasi</strong><small>Lokasi peta dapat digeser dan diperbesar</small></span>
              <ChevronDown size={15} />
            </button>
            <div className="topbar-time"><Clock3 size={14} /><span>SHIFT SIANG</span><strong>07:00 — 19:00 WITA</strong></div>
          </div>
          <div className="topbar-right">
            <span className="connection-badge"><span /> SIMULASI AKTIF</span>
            <div className="top-alert alert-danger"><AlertTriangle size={14} /> {counts.danger} Bahaya</div>
            <div className="top-alert alert-warn"><AlertTriangle size={14} /> {counts.warn + counts.check} Perlu tindak</div>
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
              <div className="eyebrow"><span className="eyebrow-dot" /> SAFEZONE CONTROL <span className="eyebrow-divider">/</span> DEMO</div>
              <h1>{pageInfo.title}</h1>
              <p>{pageInfo.subtitle}</p>
            </div>
            <div className="heading-tools">
              <span className="data-disclaimer"><Shield size={14} /> Semua data personel sintetis</span>
              <button
                className="icon-button"
                aria-label="Bantuan"
                onClick={() => notify('Prototipe antarmuka. Fitur operasional memerlukan backend dan validasi.')}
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

          {activePage === 'overview' && (
            <OverviewPage
              workers={workers}
              zones={zones}
              counts={counts}
              onNavigate={setActivePage}
              onNotify={notify}
              onExport={exportWorkers}
            />
          )}
          {activePage === 'map' && <MapPage zones={zones} onNavigate={setActivePage} />}
          {activePage === 'presence' && (
            <PresencePage
              workers={filteredWorkers}
              search={search}
              setSearch={setSearch}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              onExport={exportWorkers}
              onNotify={notify}
            />
          )}
          {activePage === 'zones' && (
            <ZonesPage zones={zones} onSaveZones={saveZones} onNotify={notify} />
          )}
          {activePage === 'clearance' && (
            <ClearancePage
              zones={zones}
              workers={workers}
              selectedZone={selectedZone}
              setSelectedZone={setSelectedZone}
              result={clearanceResult}
              onRun={runClearance}
              onNotify={notify}
            />
          )}
          {activePage === 'muster' && (
            <MusterPage
              workers={workers}
              active={musterActive}
              checkedIds={musteredIds}
              onStart={() => {
                setMusterActive(true)
                notify('Latihan roll-call dimulai. Semua identitas pada daftar adalah sintetis.')
              }}
              onEnd={() => {
                setMusterActive(false)
                notify('Latihan roll-call diakhiri secara lokal.')
              }}
              onToggle={toggleMuster}
              onNotify={notify}
            />
          )}
          {activePage === 'analytics' && (
            <AnalyticsPage cellSize={cellSize} setCellSize={setCellSize} onNotify={notify} />
          )}
          {activePage === 'audit' && (
            <AuditPage privacyMode={privacyMode} setPrivacyMode={setPrivacyMode} onNotify={notify} />
          )}

          <footer className="app-footer">
            <span><Shield size={13} /> Prototipe pembelajaran · bukan sistem keselamatan operasional</span>
            <span>Zona tersimpan secara lokal <i /> Tidak terhubung ke perangkat lapangan</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default App
