import { useMemo, useState } from 'react'
import { Archive, Layers3, Pencil, Save, Shield, Trash2, Wifi, X } from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import type { GeofenceGeometry, Zone } from '../types'

type Props = {
  zones: Zone[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onPublishZone: (zone: Omit<Zone, 'status' | 'version'>) => Promise<void>
  onArchiveZone: (zoneId: string) => Promise<void>
  onDeleteZone: (zoneId: string) => Promise<void>
  onRefresh: () => void
  onNotify: (message: string) => void
}

const severityPresets = ['BAHAYA', 'WASPADA', 'NORMAL']

const zoneKinds = [
  'BLAST',
  'HEAVY_EQUIPMENT',
  'GEOTECH',
  'RESTRICTED',
  'SITE',
  'MUSTER',
  'REST',
  'WORKSHOP',
  'CABIN',
]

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

export function ZonesPage({
  zones,
  dataStatus,
  onPublishZone,
  onArchiveZone,
  onDeleteZone,
  onRefresh,
  onNotify,
}: Props) {
  const [geometryChanges, setGeometryChanges] = useState<Record<string, GeofenceGeometry>>({})
  const [draftGeometry, setDraftGeometry] = useState<GeofenceGeometry | null>(null)
  const [draftId, setDraftId] = useState('')
  const [draftKind, setDraftKind] = useState('RESTRICTED')
  const [draftSeverity, setDraftSeverity] = useState('WASPADA')
  const [warnBufferM, setWarnBufferM] = useState('30')
  const [saving, setSaving] = useState(false)
  const [zoneFocus, setZoneFocus] = useState<{ id: string; request: number } | null>(null)

  const [editingZone, setEditingZone] = useState<Zone | null>(null)
  const [editKind, setEditKind] = useState('RESTRICTED')
  const [editSeverity, setEditSeverity] = useState('WASPADA')
  const [editWarnBufferM, setEditWarnBufferM] = useState('30')

  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const workingZones = useMemo(
    () => zones.map((zone) => ({ ...zone, geometry: geometryChanges[zone.id] ?? zone.geometry })),
    [geometryChanges, zones],
  )
  const mappedCount = workingZones.filter((zone) => zone.geometry).length
  const draftCount = zones.filter((zone) => zone.status === 'DRAFT').length
  const hasGeometryChanges = Object.keys(geometryChanges).length > 0

  const toggleZoneFocus = (zoneId: string) => {
    setZoneFocus((current) =>
      current?.id === zoneId
        ? null
        : { id: zoneId, request: (current?.request ?? 0) + 1 },
    )
  }

  const updateGeometry = (zoneId: string, geometry: GeofenceGeometry) => {
    setGeometryChanges((current) => ({ ...current, [zoneId]: geometry }))
  }

  const saveDraftPolygon = async () => {
    const id = draftId.trim()
    const buffer = Number(warnBufferM)
    if (!draftGeometry) {
      onNotify('Gambar polygon sebelum menyimpan zona.')
      return
    }
    if (!id) {
      onNotify('Masukkan ID zona sebelum menyimpan.')
      return
    }
    if (!Number.isFinite(buffer) || buffer < 0) {
      onNotify('Warning buffer harus berupa angka nol atau lebih.')
      return
    }

    setSaving(true)
    try {
      await onPublishZone({
        id,
        kind: draftKind,
        severity: draftSeverity,
        warnBufferM: buffer,
        validFrom: new Date().toISOString(),
        validTo: null,
        geometry: draftGeometry,
      })
      setDraftGeometry(null)
      setDraftId('')
      setDraftKind('RESTRICTED')
      setDraftSeverity('WASPADA')
    } catch (error) {
      console.error(`Gagal mempublikasikan zona ${id}.`, error)
      onNotify(getErrorMessage(error, 'Zona gagal dipublikasikan.'))
    } finally {
      setSaving(false)
    }
  }

  const saveGeometryChanges = async () => {
    setSaving(true)
    try {
      for (const [zoneId, geometry] of Object.entries(geometryChanges)) {
        const zone = zones.find((record) => record.id === zoneId)
        if (!zone) continue
        await onPublishZone({ ...zone, geometry })
        setGeometryChanges((current) => {
          const next = { ...current }
          delete next[zoneId]
          return next
        })
      }
    } catch (error) {
      console.error('Gagal mempublikasikan perubahan geometri zona.', error)
      onNotify(getErrorMessage(error, 'Perubahan zona gagal dipublikasikan.'))
    } finally {
      setSaving(false)
    }
  }

  const openEditZone = (zone: Zone) => {
    setEditingZone(zone)
    setEditKind(zone.kind)
    setEditSeverity(zone.severity ?? 'WASPADA')
    setEditWarnBufferM(String(zone.warnBufferM))
  }

  const closeEditZone = () => {
    if (saving) return
    setEditingZone(null)
  }

  const saveEditedZone = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!editingZone) return

    const severity = editSeverity.trim()
    const buffer = Number(editWarnBufferM)

    if (!severity) {
      onNotify('Severity zona wajib diisi.')
      return
    }
    if (!Number.isFinite(buffer) || buffer < 0) {
      onNotify('Warning buffer harus berupa angka nol atau lebih.')
      return
    }

    setSaving(true)
    try {
      await onPublishZone({
        id: editingZone.id,
        kind: editKind,
        severity,
        warnBufferM: buffer,
        validFrom: editingZone.validFrom,
        validTo: editingZone.validTo,
        geometry: geometryChanges[editingZone.id] ?? editingZone.geometry,
      })

      setGeometryChanges((current) => {
        if (!current[editingZone.id]) return current
        const next = { ...current }
        delete next[editingZone.id]
        return next
      })
      setEditingZone(null)
    } catch (error) {
      console.error(`Gagal memperbarui zona ${editingZone.id}.`, error)
      onNotify(getErrorMessage(error, 'Zona gagal diperbarui.'))
    } finally {
      setSaving(false)
    }
  }

  const confirmDeleteZone = async () => {
    if (!deleteTargetId) return
    const targetId = deleteTargetId

    setDeleting(true)
    try {
      await onDeleteZone(targetId)
      setGeometryChanges((current) => {
        if (!current[targetId]) return current
        const next = { ...current }
        delete next[targetId]
        return next
      })
      setZoneFocus((current) => (current?.id === targetId ? null : current))
      setDeleteTargetId(null)
    } catch (error) {
      console.error(`Gagal menghapus zona ${targetId}.`, error)
      onNotify(getErrorMessage(error, 'Zona gagal dihapus.'))
    } finally {
      setDeleting(false)
    }
  }

  const archive = async (zoneId: string) => {
    setSaving(true)
    try {
      await onArchiveZone(zoneId)
      setGeometryChanges((current) => {
        const next = { ...current }
        delete next[zoneId]
        return next
      })
    } catch (error) {
      console.error(`Gagal mengarsipkan zona ${zoneId}.`, error)
      onNotify(getErrorMessage(error, 'Zona gagal diarsipkan.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          <span className="rounded-md border border-border bg-card px-3 py-2">
            Zona: <strong className="text-foreground">{zones.length}</strong>
          </span>
          <span className="rounded-md border border-border bg-card px-3 py-2">
            Bergambar: <strong className="text-foreground">{mappedCount}</strong>
          </span>
          <span className="rounded-md border border-border bg-card px-3 py-2">
            Draf: <strong className="text-foreground">{draftCount}</strong>
          </span>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onRefresh} disabled={dataStatus === 'loading' || saving}>
            Perbarui data
          </Button>
          <Button
            variant="outline"
            onClick={() => void saveGeometryChanges()}
            disabled={dataStatus !== 'loaded' || !hasGeometryChanges || saving}
          >
            <Save /> Publikasikan perubahan peta
          </Button>
        </div>
      </div>

      <Card className="gap-0 overflow-hidden">
        <CardHeader className="flex flex-col gap-1 border-b border-border p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Layers3 size={18} className="text-muted-foreground" aria-hidden="true" />
            Editor polygon geofence
          </CardTitle>
          <CardDescription className="text-sm">
            Gambar atau edit geometri, lalu publikasikan ke public.zone. Setiap publikasi
            menyimpan versi pada public.zone_history.
          </CardDescription>
        </CardHeader>
        <div className="geofence-editor-map">
          <LeafletGeofenceMap
            zones={workingZones}
            editable
            focusZone={zoneFocus}
            onDraw={setDraftGeometry}
            onGeometryChange={updateGeometry}
          />
          {dataStatus === 'loaded' && zones.length === 0 && (
            <div className="pointer-events-none absolute inset-0 z-[1000] grid place-items-center p-4">
              <div className="max-w-md rounded-lg border border-border bg-background/95 p-4 text-center shadow-lg">
                <strong className="text-sm font-medium text-foreground">
                  Tidak ada polygon yang dapat ditampilkan
                </strong>
                <p className="mt-1 text-sm text-muted-foreground">
                  Jika zona sudah ada di database, periksa policy SELECT RLS akun ini dan
                  dukungan PostgREST GeoJSON.
                </p>
              </div>
            </div>
          )}
        </div>
        <CardContent className="grid gap-4 border-t border-border p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-5 md:items-end">
            <label className="grid gap-2 text-sm text-muted-foreground">
              ID zona
              <input
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={draftId}
                onChange={(event) => setDraftId(event.target.value)}
                placeholder="Contoh: SITE-NORTH-01"
              />
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              Jenis
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={draftKind}
                onChange={(event) => setDraftKind(event.target.value)}
              >
                {zoneKinds.map((kind) => <option key={kind}>{kind}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              Severity
              <input
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={draftSeverity}
                onChange={(event) => setDraftSeverity(event.target.value)}
                maxLength={40}
              />
            </label>
            <label className="grid gap-2 text-sm text-muted-foreground">
              Buffer (m)
              <input
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                type="number"
                min="0"
                step="1"
                value={warnBufferM}
                onChange={(event) => setWarnBufferM(event.target.value)}
              />
            </label>
            <Button variant="default" className="rounded-md m-0" size="lg" onClick={() => void saveDraftPolygon()} disabled={dataStatus !== 'loaded' || !draftGeometry || saving}>
              <Save />
              <span className="font-semibold">Publikasikan zona</span>
            </Button>
          </div>
          {/* <p className="text-sm leading-relaxed text-muted-foreground">
            Geometri dikirim sebagai MultiPolygon WGS84. Pastikan ID zona sesuai standar lokasi;
            server memvalidasi geometri dan kebijakan akses sebelum menyimpan.
          </p> */}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {workingZones.map((zone) => (
          <Card
            className={`gap-0 cursor-pointer transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              zoneFocus?.id === zone.id
                ? 'ring-2 ring-primary'
                : 'hover:ring-2 hover:ring-ring/40'
            }`}
            key={zone.id}
            role="button"
            tabIndex={0}
            aria-label={`${zoneFocus?.id === zone.id ? 'Lepaskan fokus peta dari' : 'Fokus peta pada'} zona ${zone.id}`}
            aria-pressed={zoneFocus?.id === zone.id}
            onClick={() => toggleZoneFocus(zone.id)}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                toggleZoneFocus(zone.id)
              }
            }}
          >
            <CardHeader className="flex flex-row items-start justify-between gap-3 p-4 sm:p-5">
              <div className="grid gap-1">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Layers3 size={18} className="text-muted-foreground" aria-hidden="true" />
                  {zone.id}
                </CardTitle>
                <CardDescription className="text-sm">
                  {zone.kind} · {zone.status} · v{zone.version}
                </CardDescription>
              </div>
              <span className="rounded-md border border-border bg-muted px-2 py-1 text-sm text-muted-foreground">
                {zone.severity ?? 'Severity tidak diatur'}
              </span>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="grid gap-1">
                  <span className="text-muted-foreground">Warning buffer</span>
                  <strong className="font-medium text-foreground">{zone.warnBufferM} m</strong>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground">Geometri</span>
                  <strong className="font-medium text-foreground">
                    {zone.geometry.type} · SRID 4326
                  </strong>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground">Berlaku mulai</span>
                  <strong className="font-medium text-foreground">
                    {zone.validFrom ? new Date(zone.validFrom).toLocaleString('id-ID') : 'Belum diatur'}
                  </strong>
                </div>
                <div className="grid gap-1">
                  <span className="text-muted-foreground">Berlaku sampai</span>
                  <strong className="font-medium text-foreground">
                    {zone.validTo ? new Date(zone.validTo).toLocaleString('id-ID') : 'Tidak ditentukan'}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                <span className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                  <Wifi size={15} aria-hidden="true" />
                  {geometryChanges[zone.id]
                    ? 'Perubahan geometri belum dipublikasikan'
                    : 'Klik kartu untuk fokus di peta'}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {zone.status !== 'ARCHIVED' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation()
                        openEditZone(zone)
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                      disabled={dataStatus !== 'loaded' || saving || deleting}
                    >
                      <Pencil size={14} /> Edit
                    </Button>
                  )}
                  {zone.status !== 'ARCHIVED' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(event) => {
                        event.stopPropagation()
                        void archive(zone.id)
                      }}
                      onKeyDown={(event) => event.stopPropagation()}
                      disabled={dataStatus !== 'loaded' || saving || deleting}
                    >
                      <Archive size={14} /> Arsipkan
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={(event) => {
                      event.stopPropagation()
                      setDeleteTargetId(zone.id)
                    }}
                    onKeyDown={(event) => event.stopPropagation()}
                    disabled={dataStatus !== 'loaded' || saving || deleting}
                    aria-label={`Hapus zona ${zone.id}`}
                  >
                    <Trash2 size={14} /> Hapus
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
        {dataStatus === 'loading' && (
          <Card className="p-5 text-sm text-muted-foreground">Memuat zona dari Supabase...</Card>
        )}
        {dataStatus === 'error' && (
          <Card className="p-5 text-sm text-muted-foreground">
            Zona tidak tersedia. Periksa akses SELECT/RLS pada public.zone dan dukungan PostgREST GeoJSON.
          </Card>
        )}
        {dataStatus === 'loaded' && zones.length === 0 && (
          <Card className="grid place-items-center gap-2 p-8 text-center">
            <Shield size={22} className="text-muted-foreground" aria-hidden="true" />
            <strong className="text-sm font-medium text-foreground">Belum ada zona tersimpan</strong>
            <span className="text-sm text-muted-foreground">
              Jika zona sudah ada di database, periksa akses SELECT/RLS akun ini.
            </span>
          </Card>
        )}
      </div>

      {editingZone && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit zona ${editingZone.id}`}
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeEditZone}
            aria-hidden="true"
          />

          <div className="relative w-full max-w-md rounded-xl border border-border bg-card p-5 text-card-foreground shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-foreground">Edit Zona Geofence</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Zona: <span className="font-mono text-foreground">{editingZone.id}</span> · v
                  {editingZone.version}
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={closeEditZone}
                disabled={saving}
                aria-label="Tutup dialog edit"
              >
                <X size={16} />
              </Button>
            </div>

            <form onSubmit={(event) => void saveEditedZone(event)} className="space-y-4">
              <label className="grid gap-1.5 text-xs font-medium text-foreground">
                Jenis zona
                <select
                  className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  value={editKind}
                  onChange={(event) => setEditKind(event.target.value)}
                  disabled={saving}
                >
                  {zoneKinds.map((kind) => (
                    <option key={kind} value={kind}>
                      {kind}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid gap-1.5">
                <label
                  htmlFor="edit-zone-severity"
                  className="text-xs font-medium text-foreground"
                >
                  Severity
                </label>
                <input
                  id="edit-zone-severity"
                  className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  value={editSeverity}
                  onChange={(event) => setEditSeverity(event.target.value)}
                  maxLength={40}
                  disabled={saving}
                  required
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {severityPresets.map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant="outline"
                      disabled={saving}
                      onClick={() => setEditSeverity(preset)}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        editSeverity.toUpperCase() === preset
                          ? 'border-primary bg-primary/15 text-foreground!'
                          : 'border-border bg-muted/20 text-muted-foreground! hover:text-foreground'
                      }`}
                    >
                      {preset}
                    </Button>
                  ))}
                </div>
              </div>

              <label className="grid gap-1.5 text-xs font-medium text-foreground">
                Warning buffer (meter)
                <input
                  className="h-9 rounded-md border border-border bg-background px-3 text-sm text-foreground"
                  type="number"
                  min="0"
                  step="1"
                  value={editWarnBufferM}
                  onChange={(event) => setEditWarnBufferM(event.target.value)}
                  disabled={saving}
                  required
                />
              </label>

              <p className="rounded-lg border border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
                {geometryChanges[editingZone.id]
                  ? 'Perubahan bentuk polygon yang Anda edit di peta akan ikut dipublikasikan bersama perubahan ini.'
                  : 'Untuk mengubah bentuk polygon, gunakan ikon Edit Layers di peta lalu klik simpan di sini atau "Publikasikan perubahan peta".'}
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={closeEditZone}
                  disabled={saving}
                >
                  Batal
                </Button>
                <Button type="submit" size="lg" disabled={saving}>
                  {saving ? 'Menyimpan…' : 'Simpan perubahan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteTargetId !== null}
        title="Hapus zona geofence"
        description={
          deleteTargetId
            ? `Apakah Anda yakin ingin menghapus zona ${deleteTargetId} secara permanen? Riwayat versi zona akan ikut dihapus, sementara log event tetap tersimpan.`
            : 'Apakah Anda yakin ingin menghapus zona ini?'
        }
        confirmLabel="Hapus zona"
        loading={deleting}
        onConfirm={() => void confirmDeleteZone()}
        onCancel={() => {
          if (!deleting) setDeleteTargetId(null)
        }}
      />
    </div>
  )
}
