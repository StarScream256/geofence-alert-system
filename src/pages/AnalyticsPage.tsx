import { Activity, CircleHelp } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import type { SafetyEvent } from '../types'

type Props = {
  events: SafetyEvent[]
  loading: boolean
  dataStatus: 'loading' | 'loaded' | 'error'
}

export function AnalyticsPage({ events, loading, dataStatus }: Props) {
  const countsByType = events.reduce<Record<string, number>>((counts, event) => {
    counts[event.type] = (counts[event.type] ?? 0) + 1
    return counts
  }, {})
  const countsByZone = events.reduce<Record<string, number>>((counts, event) => {
    if (event.zoneId) counts[event.zoneId] = (counts[event.zoneId] ?? 0) + 1
    return counts
  }, {})
  const zoneEntries = Object.entries(countsByZone).sort((left, right) => right[1] - left[1])
  const maximumTypeCount = Math.max(1, ...Object.values(countsByType))

  return (
    <div className="grid gap-4">
      <Card className="gap-0 border-border bg-muted/30">
        <CardContent className="flex items-start gap-3 p-4 text-sm leading-relaxed text-muted-foreground sm:p-5">
          <CircleHelp size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Ringkasan ini menghitung record event yang diterima; bukan analisis statistik
            inferensial, penilaian risiko, atau pengganti prosedur keselamatan.
          </p>
        </CardContent>
      </Card>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ['Event dimuat', dataStatus === 'loaded' ? String(events.length) : '—'],
          [
            'Warning',
            dataStatus === 'loaded'
              ? String(events.filter((event) => event.type.includes('WARNING')).length)
              : '—',
          ],
          [
            'Danger',
            dataStatus === 'loaded'
              ? String(events.filter((event) => event.type.includes('DANGER')).length)
              : '—',
          ],
        ].map(([label, value]) => (
          <Card className="gap-2 p-4 sm:p-5" key={label}>
            <span className="text-sm text-muted-foreground">{label}</span>
            <strong className="text-2xl font-semibold text-foreground">{value}</strong>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="gap-0">
          <CardHeader className="border-b border-border p-4 sm:p-5">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity size={18} className="text-muted-foreground" aria-hidden="true" />
              Event menurut jenis
            </CardTitle>
            <CardDescription className="text-sm">
              Maksimal 100 record dari 24 jam terakhir
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 p-4 sm:p-5">
            {Object.entries(countsByType).sort((left, right) => right[1] - left[1]).map(([type, count]) => (
              <div className="grid gap-2" key={type}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">{type.replaceAll('_', ' ')}</span>
                  <strong className="font-mono font-medium text-foreground">{count}</strong>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${(count / maximumTypeCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
            {!Object.keys(countsByType).length && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {loading
                  ? 'Memuat event...'
                  : dataStatus === 'error'
                    ? 'Data event tidak tersedia.'
                    : 'Belum ada event dalam periode yang dimuat.'}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="gap-0">
          <CardHeader className="border-b border-border p-4 sm:p-5">
            <CardTitle className="text-lg">Event menurut zona</CardTitle>
            <CardDescription className="text-sm">
              Hanya event yang memiliki zone_id
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-0 px-4 sm:px-5">
            {zoneEntries.map(([zoneId, count]) => (
              <div
                className="flex items-center justify-between gap-3 border-b border-border py-3 last:border-b-0"
                key={zoneId}
              >
                <span className="font-mono text-sm text-muted-foreground">{zoneId}</span>
                <strong className="text-sm font-medium text-foreground">{count}</strong>
              </div>
            ))}
            {!zoneEntries.length && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {dataStatus === 'error'
                  ? 'Data event tidak tersedia.'
                  : 'Tidak ada event zona untuk diringkas.'}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
