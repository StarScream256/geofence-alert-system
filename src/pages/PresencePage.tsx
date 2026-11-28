import { Activity, ArrowDownToLine, ChevronDown, Filter, Search, Shield } from 'lucide-react'
import { initialWorkers } from '../data/demoData'
import type { PersonStatus, Worker } from '../types'
import { statusClass } from '../components/statusConstants'
import { WorkerTable } from '../components/WorkerTable'

const statuses: PersonStatus[] = ['AMAN', 'PERINGATAN', 'BAHAYA', 'PERLU DICEK', 'OFFLINE']

type Props = {
  workers: Worker[]
  search: string
  setSearch: (value: string) => void
  statusFilter: string
  setStatusFilter: (value: string) => void
  onExport: () => void
  onNotify: (message: string) => void
}

export function PresencePage({
  workers,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  onExport,
  onNotify,
}: Props) {
  return (
    <>
      <div className="metric-strip">
        {statuses.map((status) => (
          <button
            key={status}
            className={`metric-chip ${statusClass[status]} ${statusFilter === status ? 'metric-chip-active' : ''}`}
            onClick={() => setStatusFilter(statusFilter === status ? 'SEMUA STATUS' : status)}
          >
            <span className="metric-chip-label">{status}</span>
            <strong>{initialWorkers.filter((worker) => worker.status === status).length}</strong>
          </button>
        ))}
      </div>
      <section className="panel full-panel">
        <div className="filter-toolbar">
          <label className="search-field">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, device, area..." />
            <kbd>⌘ K</kbd>
          </label>
          <label className="select-field">
            <Filter size={15} />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option>SEMUA STATUS</option>
              {statuses.map((status) => <option key={status}>{status}</option>)}
            </select>
            <ChevronDown size={14} />
          </label>
          <button className="secondary-button" onClick={onExport}><ArrowDownToLine size={14} /> Ekspor CSV</button>
          <button className="secondary-button" onClick={() => onNotify('Data roster demo tidak menerima pembaruan server.')}>
            <Activity size={14} /> Simulasi lokal
          </button>
        </div>
        <div className="privacy-strip">
          <Shield size={14} /> Mode privasi: identitas contoh dipisah dari telemetri. Data tidak berasal dari pekerja sungguhan.
          <button onClick={() => onNotify('Mode akses terbatas adalah contoh antarmuka; kontrol RBAC belum disambungkan.')}>Tentang privasi</button>
        </div>
        <WorkerTable workers={workers} onNotify={onNotify} />
        {!workers.length && (
          <div className="empty-state">
            <Search size={22} />
            <strong>Tidak ada personel yang cocok</strong>
            <span>Ubah kata kunci atau filter status.</span>
          </div>
        )}
        <div className="table-summary">
          Menampilkan <strong>{workers.length}</strong> personel sintetis <span>·</span> Lokasi presisi tidak tersedia dalam prototipe ini
        </div>
      </section>
    </>
  )
}
