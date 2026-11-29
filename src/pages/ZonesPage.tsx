import { useMemo, useState } from 'react'
import { Archive, Layers3, Save, Shield, Wifi } from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import type { GeofenceGeometry, Zone } from '../types'

type Props = {
  zones: Zone[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onPublishZone: (zone: Omit<Zone, 'status' | 'version'>) => Promise<void>
  onArchiveZone: (zoneId: string) => Promise<void>
  onRefresh: () => void
  onNotify: (message: string) => void
}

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
          <Button variant="outline" className="text-secondary-foreground!" onClick={onRefresh} disabled={dataStatus === 'loading' || saving}>
            Perbarui data
          </Button>
          <Button
            variant="outline"
            className="text-secondary-foreground!"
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
              <Save className="text-secondary" />
              <p className="text-secondary font-semibold">Publikasikan zona</p>
            </Button>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Geometri dikirim sebagai MultiPolygon WGS84. Pastikan ID zona sesuai standar lokasi;
            server memvalidasi geometri dan kebijakan akses sebelum menyimpan.
          </p>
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
              <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Wifi size={16} aria-hidden="true" />
                  Sinkronisasi perangkat: belum dilacak oleh skema
                </span>
                {zone.status !== 'ARCHIVED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                    onClick={(event) => {
                      event.stopPropagation()
                      void archive(zone.id)
                    }}
                    onKeyDown={(event) => event.stopPropagation()}
                    disabled={dataStatus !== 'loaded' || saving}
                  >
                    <Archive /> Arsipkan
                  </Button>
                )}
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
    </div>
  )
}
