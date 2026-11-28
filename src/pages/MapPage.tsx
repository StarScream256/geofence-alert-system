import { AlertTriangle, ArrowRight, Layers3, Map, Shield, Users } from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import type { CurrentPosition, PageKey, SafetyEvent, Zone } from '../types'

type Props = {
  zones: Zone[]
  positions: CurrentPosition[]
  events: SafetyEvent[]
  dataStatus: 'loading' | 'loaded' | 'error'
  onNavigate: (page: PageKey) => void
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function MapPage({ zones, positions, events, dataStatus, onNavigate }: Props) {
  const siteBoundaries = zones.filter((zone) => zone.kind === 'SITE')
  const safetyEvents = events.filter((event) =>
    ['ENTER_WARNING', 'ENTER_DANGER', 'EXIT_WARNING', 'EXIT_DANGER'].includes(event.type),
  )

  return (
    <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <Card className="gap-0 overflow-hidden">
        <CardHeader className="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:p-5">
          <div className="grid gap-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Map size={18} className="text-muted-foreground" aria-hidden="true" />
              Peta situasional
              <span className="rounded-md border border-border bg-muted/50 px-2 py-1 font-mono text-sm font-medium tracking-[0.07em] text-muted-foreground">
                OPENSTREETMAP
              </span>
            </CardTitle>
            <CardDescription className="text-sm">
              Zona aktif, posisi perangkat terbaru, dan event keselamatan
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigate('zones')}>
            Kelola zona <ArrowRight />
          </Button>
        </CardHeader>
        <div className="map-canvas map-canvas-full">
          <LeafletGeofenceMap zones={zones} positions={positions} events={events} />
        </div>
      </Card>

      <aside className="grid content-start gap-4">
        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers3 size={18} className="text-muted-foreground" aria-hidden="true" />
              Ringkasan langsung
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            {[
              ['Zona aktif', String(zones.length)],
              ['Batas area SITE', String(siteBoundaries.length)],
              ['Posisi terkini', String(positions.length)],
              ['Event keselamatan 24 jam', String(safetyEvents.length)],
            ].map(([label, value]) => (
              <div
                className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm"
                key={label}
              >
                <span className="text-muted-foreground">{label}</span>
                <strong className="font-mono text-base font-medium text-foreground">
                  {dataStatus === 'loaded' ? value : '—'}
                </strong>
              </div>
            ))}
            {dataStatus === 'loaded' && positions.length === 0 && (
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tidak ada posisi dengan pembaruan dalam 15 menit terakhir.
              </p>
            )}
            {dataStatus === 'loading' && (
              <p className="text-sm text-muted-foreground">Memuat sumber data peta...</p>
            )}
            {dataStatus === 'error' && (
              <p className="text-sm text-muted-foreground">
                Sebagian sumber data peta tidak tersedia; periksa peringatan akses di halaman.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield size={18} className="text-muted-foreground" aria-hidden="true" />
              Legenda
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-blue-300" aria-hidden="true" />
              Bahaya
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-[#7898bc]" aria-hidden="true" />
              Waspada
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span className="size-2.5 rounded-full bg-slate-500" aria-hidden="true" />
              Batas SITE / aman
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Layers3 size={16} aria-hidden="true" />
              Polygon zona
            </div>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Users size={16} aria-hidden="true" />
              Lokasi perangkat dengan assignment aktif
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 border-border bg-muted/30">
          <CardContent className="flex items-start gap-3 p-4 text-sm leading-relaxed text-muted-foreground sm:p-5">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Posisi hanya ditampilkan jika fix berumur maksimal 15 menit dan perangkat memiliki
              assignment shift aktif. GPS biasa tidak menjamin penentuan posisi bawah tanah.
            </p>
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="p-4 sm:p-5">
            <CardTitle className="text-lg">Event geofence terbaru</CardTitle>
            <CardDescription className="text-sm">
              Sumber: public.event, 24 jam terakhir
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 px-4 pb-4 sm:px-5 sm:pb-5">
            {safetyEvents.slice(0, 5).map((event) => (
              <article className="grid gap-1 border-t border-border pt-3" key={event.eventId}>
                <strong className="text-sm font-medium text-foreground">
                  {event.type.replaceAll('_', ' ')}
                </strong>
                <span className="text-sm text-muted-foreground">
                  {event.zoneId ?? event.deviceId}
                  {event.zoneVersion ? ` · v${event.zoneVersion}` : ''}
                </span>
                <time className="text-sm text-muted-foreground" dateTime={event.timestamp}>
                  {formatTime(event.timestamp)}
                </time>
              </article>
            ))}
            {!safetyEvents.length && (
              <p className="text-sm text-muted-foreground">
                {dataStatus === 'loading'
                  ? 'Memuat event...'
                  : dataStatus === 'error'
                    ? 'Event tidak tersedia.'
                    : 'Belum ada event geofence terbaru.'}
              </p>
            )}
          </CardContent>
        </Card>
      </aside>
    </div>
  )
}
