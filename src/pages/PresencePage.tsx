
import {
  ArrowDownToLine,
  ChevronDown,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Shield,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { Worker } from '../types'
import { WorkerTable } from '../components/WorkerTable'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { cn } from 'cn'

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
  onCreateWorker: (worker: Omit<Worker, 'id'>) => Promise<void>
  onUpdateWorker: (
    id: string,
    updates: Partial<Omit<Worker, 'id'>>
  ) => Promise<void>
  onDeleteWorker: (id: string) => Promise<void>
}

const filters: {
  value: WorkerStatusFilter
  label: string
  countKey: keyof Props['workerTotals']
}[] = [
  { value: 'SEMUA', label: 'TOTAL PERSONEL', countKey: 'total' },
  { value: 'AKTIF', label: 'AKTIF', countKey: 'active' },
  { value: 'NONAKTIF', label: 'NONAKTIF', countKey: 'inactive' },
]

function isWorkerStatusFilter(
  value: string
): value is WorkerStatusFilter {
  return (
    value === 'SEMUA' ||
    value === 'AKTIF' ||
    value === 'NONAKTIF'
  )
}

function getErrorMessage(error: unknown, fallback: string) {
  if (error instanceof Error) return error.message

  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string'
  ) {
    return error.message
  }

  return fallback
}

type WorkerFormMode = 'create' | 'edit'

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
  onCreateWorker,
  onUpdateWorker,
  onDeleteWorker,
}: Props) {
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const [editWorker, setEditWorker] = useState<Worker | null>(null)
  const [deleteWorkerId, setDeleteWorkerId] = useState<string | null>(null)

  const [formMode, setFormMode] = useState<WorkerFormMode>('create')
  const [formFullName, setFormFullName] = useState('')
  const [formRoleTitle, setFormRoleTitle] = useState('')
  const [formCompany, setFormCompany] = useState('')
  const [formActive, setFormActive] = useState(true)

  const [saving, setSaving] = useState(false)

  const openCreate = () => {
    setFormMode('create')
    setFormFullName('')
    setFormRoleTitle('')
    setFormCompany('')
    setFormActive(true)
    setCreateOpen(true)
  }

  const openEdit = (worker: Worker) => {
    setFormMode('edit')
    setEditWorker(worker)
    setFormFullName(worker.fullName)
    setFormRoleTitle(worker.roleTitle ?? '')
    setFormCompany(worker.company ?? '')
    setFormActive(worker.active)
    setEditOpen(true)
  }

  const handleCreate = async () => {
    if (!formFullName.trim()) {
      onNotify('Nama lengkap harus diisi.')
      return
    }

    setSaving(true)

    try {
      await onCreateWorker({
        fullName: formFullName.trim(),
        roleTitle: formRoleTitle.trim() || null,
        company: formCompany.trim() || null,
        active: formActive,
        deviceId: null,
        deviceBattery: null,
        deviceState: null,
        deviceLastSeen: null,
        shiftStart: null,
        shiftEnd: null,
      })

      setCreateOpen(false)
      onNotify('Personel berhasil ditambahkan.')
    } catch (error) {
      console.error('Gagal membuat personel.', error)
      onNotify(
        getErrorMessage(error, 'Gagal menambahkan personel.')
      )
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async () => {
    if (!editWorker) return

    if (!formFullName.trim()) {
      onNotify('Nama lengkap harus diisi.')
      return
    }

    setSaving(true)

    try {
      await onUpdateWorker(editWorker.id, {
        fullName: formFullName.trim(),
        roleTitle: formRoleTitle.trim() || null,
        company: formCompany.trim() || null,
        active: formActive,
      })

      setEditOpen(false)
      setEditWorker(null)
      onNotify('Data personel berhasil diperbarui.')
    } catch (error) {
      console.error(
        `Gagal memperbarui personel ${editWorker.id}.`,
        error
      )
      onNotify(
        getErrorMessage(error, 'Gagal memperbarui personel.')
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteWorkerId) return

    setSaving(true)

    try {
      await onDeleteWorker(deleteWorkerId)

      setDeleteOpen(false)
      setDeleteWorkerId(null)
      onNotify('Personel berhasil dihapus.')
    } catch (error) {
      console.error(
        `Gagal menghapus personel ${deleteWorkerId}.`,
        error
      )
      onNotify(
        getErrorMessage(error, 'Gagal menghapus personel.')
      )
    } finally {
      setSaving(false)
    }
  }

  const closeDeleteDialog = () => {
    if (saving) return

    setDeleteOpen(false)
    setDeleteWorkerId(null)
  }

  return (
    <>
      <div className="metric-strip">
        {filters.map(({ value, label, countKey }) => (
          <button
            key={value}
            className="metric-chip flex-1 rounded-lg border-border rounded-box p-3 flex flex-col items-center gap-2 whitespace-nowrap"
            onClick={() =>
              setStatusFilter(
                statusFilter === value ? 'SEMUA' : value
              )
            }
            aria-pressed={statusFilter === value}
          >
            <span className="metric-chip-label text-xs font-medium text-muted-foreground uppercase tracking-wider">
              {label}
            </span>

            <strong
              className={cn(
                'text-lg font-bold',
                dataStatus === 'loaded'
                  ? 'text-foreground'
                  : 'opacity-50'
              )}
            >
              {dataStatus === 'loaded'
                ? workerTotals[countKey]
                : '—'}
            </strong>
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
              className="input-sm flex-1"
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

          <Button
            variant="outline"
            size="lg"
            onClick={onReload}
            disabled={dataStatus === 'loading'}
            className="dark:text-secondary-foreground!"
          >
            <RefreshCw size={14} />
            Perbarui
          </Button>

          <Button
            variant="outline"
            size="lg"
            onClick={onExport}
            disabled={dataStatus === 'loading'}
            className="dark:text-secondary-foreground!"
          >
            <ArrowDownToLine size={14} />
            Ekspor CSV
          </Button>

          <Button
            variant="default"
            size="lg"
            onClick={openCreate}
            disabled={dataStatus === 'loading' || saving}
          >
            <Plus size={14} />
            <span>Tambah Personel</span>
          </Button>
        </div>

        <div className="privacy-strip">
          <Shield size={14} />
          Roster berasal dari <code>public.worker</code>; perangkat
          dan shift dari assignment aktif serta{' '}
          <code>public.device</code>. Posisi memerlukan fix terbaru.

          <button
            onClick={() =>
              onNotify(
                'Identitas berasal dari worker; relasi perangkat dibaca melalui assignment yang sedang aktif.'
              )
            }
          >
            Tentang data
          </button>
        </div>

        <WorkerTable
          workers={workers}
          onEdit={openEdit}
          onDelete={(worker) => {
            setDeleteWorkerId(worker.id)
            setDeleteOpen(true)
          }}
        />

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
          Menampilkan{' '}
          <strong>
            {dataStatus === 'loaded' ? workers.length : '—'}
          </strong>
          {dataStatus === 'loaded'
            ? ` dari ${workerTotals.total} personel`
            : ' personel'}
          <span>·</span> Sumber: worker, assignment, device
        </div>
      </section>

      {(createOpen || editOpen) && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-label={
            formMode === 'create'
              ? 'Tambah personel baru'
              : 'Edit personel'
          }
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => {
              if (saving) return

              if (formMode === 'create') {
                setCreateOpen(false)
              } else {
                setEditOpen(false)
              }
            }}
            aria-hidden="true"
          />

          <div className="relative bg-panel border border-border rounded-xl p-5 shadow-2xl w-full max-w-md animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-foreground">
                {formMode === 'create'
                  ? 'Tambah Personel Baru'
                  : 'Edit Personel'}
              </h3>

              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  if (saving) return

                  if (formMode === 'create') {
                    setCreateOpen(false)
                  } else {
                    setEditOpen(false)
                  }
                }}
                disabled={saving}
              >
                <X size={16} />
              </Button>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()

                if (formMode === 'create') {
                  void handleCreate()
                } else {
                  void handleUpdate()
                }
              }}
              className="space-y-3"
            >
              <div className="grid gap-2">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Nama Lengkap
                </label>

                <Input
                  value={formFullName}
                  onChange={(event) =>
                    setFormFullName(event.target.value)
                  }
                  placeholder="Masukkan nama lengkap"
                  required
                  className="text-black dark:text-white"
                />
              </div>

              <div className="grid gap-2">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Jabatan
                </label>

                <Input
                  value={formRoleTitle}
                  onChange={(event) =>
                    setFormRoleTitle(event.target.value)
                  }
                  placeholder="Contoh: Operator, Supervisor, Engineer"
                  className="text-black dark:text-white"
                />
              </div>

              <div className="grid gap-2">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Perusahaan
                </label>

                <Input
                  value={formCompany}
                  onChange={(event) =>
                    setFormCompany(event.target.value)
                  }
                  placeholder="Contoh: PT Tambang Jaya"
                  className="text-black dark:text-white"
                />
              </div>

              <div className="grid items-center gap-2">
                <label className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Status Aktif
                </label>

                <select
                  value={formActive ? 'true' : 'false'}
                  onChange={(event) =>
                    setFormActive(event.target.value === 'true')
                  }
                  className="rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground"
                >
                  <option value="true">AKTIF</option>
                  <option value="false">NONAKTIF</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => {
                    if (formMode === 'create') {
                      setCreateOpen(false)
                    } else {
                      setEditOpen(false)
                    }
                  }}
                  disabled={saving}
                  className="text-black! dark:text-secondary-foreground!"
                >
                  Batal
                </Button>

                <Button
                  variant="default"
                  size="lg"
                  type="submit"
                  disabled={saving}
                >
                  {saving
                    ? 'Menyimpan…'
                    : formMode === 'create'
                      ? 'Simpan Personel'
                      : 'Perbarui Data'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen && deleteWorkerId !== null}
        title="Hapus Personel"
        description="Yakin ingin menghapus personel ini? Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Hapus"
        loading={saving}
        onConfirm={() => void handleDelete()}
        onCancel={closeDeleteDialog}
      />
    </>
  )
}
