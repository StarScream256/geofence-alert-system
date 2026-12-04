import {
  Activity,
  Layers3,
  Map,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { PageKey } from '../types'

const navItems: { key: PageKey; label: string; icon: LucideIcon }[] = [
  { key: 'overview', label: 'Overview', icon: Activity },
  { key: 'map', label: 'Peta situasional', icon: Map },
  { key: 'zones', label: 'Zona geofence', icon: Layers3 },
  { key: 'presence', label: 'Personel', icon: Users },
  { key: 'devices', label: 'Perangkat', icon: Radio },
  // { key: 'clearance', label: 'Clearance', icon: ClipboardCheck },
  // { key: 'muster', label: 'Roll-call', icon: Siren },
  // { key: 'analytics', label: 'Analitik', icon: Gauge },
  // { key: 'audit', label: 'Audit & privasi', icon: FileText },
]

interface AppSidebarProps {
  activePage: PageKey
  collapsed: boolean
  mobileOpen: boolean
  workerCount: number
  onNavigate: (page: PageKey) => void
  onToggleCollapsed: () => void
  onCloseMobile: () => void
  onSettings: () => void
}

export function AppSidebar({
  activePage,
  collapsed,
  mobileOpen,
  workerCount,
  onNavigate,
  onToggleCollapsed,
  onCloseMobile,
  onSettings,
}: AppSidebarProps) {
  const navigate = (page: PageKey) => {
    onNavigate(page)
    onCloseMobile()
  }

  return (
    <>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Tutup navigasi"
          onClick={onCloseMobile}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-header">
          <a
            href="#overview"
            className="brand"
            aria-label="SafeZone Control, kembali ke ikhtisar"
            onClick={(event) => {
              event.preventDefault()
              navigate('overview')
            }}
          >
            <span className="brand-mark"><Shield size={20} /></span>
            <span className="brand-copy">SafeZone<span>Control</span></span>
          </a>
          <button
            type="button"
            className="sidebar-collapse-toggle"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            aria-controls="app-primary-navigation"
            aria-expanded={!collapsed}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {/* <div className="sidebar-version">
          <span>POC</span>
          <span>v0.1</span>
        </div> */}
        <nav id="app-primary-navigation" className="side-nav" aria-label="Navigasi utama">
          {navItems.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              className={`nav-item ${activePage === key ? 'active' : ''}`}
              onClick={() => navigate(key)}
              title={collapsed ? label : undefined}
              aria-current={activePage === key ? 'page' : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {key === 'presence' && <span className="nav-count">{workerCount}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className={`nav-item ${activePage === 'settings' ? 'active' : ''}`}
            onClick={() => {
              onSettings()
              onCloseMobile()
            }}
            title={collapsed ? 'Pengaturan' : undefined}
            aria-current={activePage === 'settings' ? 'page' : undefined}
          >
            <Settings size={18} /><span>Pengaturan</span>
          </button>
        </div>
      </aside>
    </>
  )
}
