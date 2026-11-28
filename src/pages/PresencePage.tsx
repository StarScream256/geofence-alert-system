import { ArrowDownToLine, ChevronDown, Filter, RefreshCw, Search, Shield } from 'lucide-react'
import type { Worker } from '../types'
import { WorkerTable } from '../components/WorkerTable'

export type WorkerStatusFilter = 'SEMUA' | 'AKTIF' | 'NONAKTIF'

type Props = {
  workers: Worker[]
  workerTotals: { total: number; active: number; inactive: number }
  dataStatus: 'loading' | 'loaded' | 'error'
  search: string
  setSearch: (value: string) => void
  statusFilter: WorkerStatusFilter
  setStatusFilter: (value: WorkerStatusFilter) => void
  onExport: () => void
  onReload: () => void
  onNotify: (message: string) => void
}

const filters: { value: WorkerStatusFilter; label: string; countKey: keyof Props['workerTotals'] }[] = [
  { value: 'SEMUA', label: 'TOTAL PERSONEL', countKey: 'total' },
  { value: 'AKTIF', label: 'AKTIF', countKey: 'active' },
  { value: 'NONAKTIF', label: 'NONAKTIF', countKey: 'inactive' },
]

function isWorkerStatusFilter(value: string): value is WorkerStatusFilter {
  return value === 'SEMUA' || value === 'AKTIF' || value === 'NONAKTIF'
}

export function PresencePage({
  workers,
  workerTotals,
  dataStatus,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  onExport,
  onReload,
  onNotify,
}: Props) {
  return (
    <>
      <div className="metric-strip">
        {filters.map(({ value, label, countKey }) => (
          <button
            key={value}
            className={`metric-chip ${statusFilter === value ? 'metric-chip-active' : ''}`}
            onClick={() => setStatusFilter(statusFilter === value ? 'SEMUA' : value)}
            aria-pressed={statusFilter === value}
          >
            <span className="metric-chip-label">{label}</span>
            <strong>{dataStatus === 'loaded' ? workerTotals[countKey] : '—'}</strong>
          </button>
        ))}
      </div>
      <section className="panel full-panel">
        <div className="filter-toolbar">
          <label className="search-field">
            <Search size={16} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari personel, perusahaan, perangkat..."
            />
          </label>
          <label className="select-field">
            <Filter size={15} />
            <select
              value={statusFilter}
              onChange={(event) => {
                if (isWorkerStatusFilter(event.target.value)) {
                  setStatusFilter(event.target.value)
                }
              }}
            >
              <option value="SEMUA">SEMUA STATUS</option>
              <option value="AKTIF">AKTIF</option>
              <option value="NONAKTIF">NONAKTIF</option>
            </select>
            <ChevronDown size={14} />
          </label>
          <button
            className="secondary-button"
            onClick={onReload}
            disabled={dataStatus === 'loading'}
          >
            <RefreshCw size={14} /> Perbarui
          </button>
          <button
            className="secondary-button"
            onClick={onExport}
            disabled={dataStatus !== 'loaded'}
          >
            <ArrowDownToLine size={14} /> Ekspor CSV
          </button>
        </div>
        <div className="privacy-strip">
          <Shield size={14} />
          Roster berasal dari <code>public.worker</code>; perangkat dan shift dari assignment aktif
          serta <code>public.device</code>. Posisi memerlukan fix terbaru.
          <button onClick={() => onNotify('Identitas berasal dari worker; relasi perangkat dibaca melalui assignment yang sedang aktif.')}>
            Tentang data
          </button>
        </div>
        <WorkerTable workers={workers} />
        {!workers.length && (
          <div className="empty-state">
            <Search size={22} />
            <strong>
              {dataStatus === 'loading'
                ? 'Memuat data personel...'
                : dataStatus === 'error'
                  ? 'Data personel belum tersedia'
                  : workerTotals.total === 0
                    ? 'Belum ada personel di database'
                    : 'Tidak ada personel yang cocok'}
            </strong>
              <span>
                {dataStatus === 'loaded' && workerTotals.total > 0
                  ? 'Coba ubah kata kunci atau filter status.'
                  : dataStatus === 'loaded'
                    ? 'Data worker berhasil dimuat tetapi belum memiliki record.'
                    : 'Periksa koneksi Supabase dan kebijakan akses tabel worker.'}
              </span>
          </div>
        )}
        <div className="table-summary">
          Menampilkan <strong>{dataStatus === 'loaded' ? workers.length : '—'}</strong>
          {dataStatus === 'loaded' ? ` dari ${workerTotals.total} personel` : ' personel'}
          <span>·</span> Sumber: worker, assignment, device
        </div>
      </section>
    </>
  )
}
