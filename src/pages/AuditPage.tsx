import { useEffect, useState } from 'react'
import { ArrowDownToLine, FileText, Shield } from 'lucide-react'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { fetchAuditEntries } from '../data/operational'
import type { AuditEntry } from '../types'

type AuditLoadState =
  | { status: 'loading' }
  | { status: 'loaded'; entries: AuditEntry[] }
  | { status: 'error'; message: string }

function escapeCsvCell(value: string) {
  const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value
  return `"${safeValue.replaceAll('"', '""')}"`
}

function describeDetail(detail: unknown) {
  if (detail === null || detail === undefined) return '—'
  if (typeof detail === 'string') return detail
  try {
    return JSON.stringify(detail)
  } catch (error) {
    console.error('Gagal merender detail audit.', error)
    return 'Detail tidak dapat ditampilkan.'
  }
}

export function AuditPage() {
  const [loadState, setLoadState] = useState<AuditLoadState>({ status: 'loading' })

  useEffect(() => {
    let active = true
    void fetchAuditEntries()
      .then((entries) => {
        if (active) setLoadState({ status: 'loaded', entries })
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('Gagal memuat public.audit_log.', error)
        setLoadState({
          status: 'error',
          message: error instanceof Error ? error.message : 'Gagal memuat audit log.',
        })
      })

    return () => {
      active = false
    }
  }, [])

  const entries = loadState.status === 'loaded' ? loadState.entries : []

  const exportEntries = () => {
    if (loadState.status !== 'loaded') return
    const rows = [
      ['ID', 'Waktu', 'Actor ID', 'Action', 'Target', 'Reason', 'Detail'],
      ...entries.map((entry) => [
        String(entry.id),
        entry.timestamp,
        entry.actorId ?? '',
        entry.action,
        entry.target ?? '',
        entry.reason ?? '',
        describeDetail(entry.detail),
      ]),
    ]
    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'audit-log.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="grid gap-4">
      <Card className="gap-0">
        <CardHeader className="flex flex-col justify-between gap-3 border-b border-border p-4 sm:flex-row sm:items-start sm:p-5">
          <div className="grid gap-1">
            <CardTitle className="flex items-center gap-2 text-lg">
              <FileText size={18} className="text-muted-foreground" aria-hidden="true" />
              Audit log tersimpan
            </CardTitle>
            <CardDescription className="text-sm">
              Maksimal 100 record terbaru dari public.audit_log; actor ditampilkan sebagai UUID.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={exportEntries}
            disabled={loadState.status !== 'loaded' || entries.length === 0}
          >
            <ArrowDownToLine /> Ekspor CSV
          </Button>
        </CardHeader>
        {loadState.status === 'loading' ? (
          <CardContent className="p-5 text-sm text-muted-foreground">
            Memuat audit log...
          </CardContent>
        ) : loadState.status === 'error' ? (
          <CardContent className="p-5 text-sm text-destructive">
            Audit log tidak tersedia: {loadState.message}
          </CardContent>
        ) : entries.length ? (
          <CardContent className="grid gap-0 px-4 sm:px-5">
            {entries.map((entry) => (
              <article
                className="grid gap-2 border-b border-border py-4 last:border-b-0 md:grid-cols-[minmax(0,1.3fr)_minmax(9rem,0.8fr)_minmax(0,1fr)]"
                key={entry.id}
              >
                <div className="grid gap-1">
                  <strong className="text-sm font-medium text-foreground">{entry.action}</strong>
                  <span className="text-sm text-muted-foreground">
                    {entry.target ?? 'Target tidak dicatat'} · {entry.reason ?? 'Alasan tidak dicatat'}
                  </span>
                  <span className="break-all font-mono text-sm text-muted-foreground">
                    {describeDetail(entry.detail)}
                  </span>
                </div>
                <span className="break-all font-mono text-sm text-muted-foreground">
                  {entry.actorId ?? 'Actor tidak tercatat'}
                </span>
                <time className="text-sm text-muted-foreground" dateTime={entry.timestamp}>
                  {new Date(entry.timestamp).toLocaleString('id-ID')}
                </time>
              </article>
            ))}
          </CardContent>
        ) : (
          <CardContent className="grid min-h-36 place-content-center justify-items-center gap-2 p-5 text-center">
            <FileText size={22} className="text-muted-foreground" aria-hidden="true" />
            <strong className="text-sm font-medium text-foreground">Belum ada audit record</strong>
            <span className="text-sm text-muted-foreground">
              Tidak ada catatan pada rentang hasil query.
            </span>
          </CardContent>
        )}
      </Card>

      <Card className="gap-0">
        <CardHeader className="border-b border-border p-4 sm:p-5">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Shield size={18} className="text-muted-foreground" aria-hidden="true" />
            Batasan akses dan privasi
          </CardTitle>
          <CardDescription className="text-sm">
            UI tidak melewati atau mengganti kebijakan Row Level Security Supabase.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 p-4 text-sm leading-relaxed text-muted-foreground sm:p-5">
          <p>Data lokasi presisi hanya ditampilkan jika kebijakan RLS mengizinkan akun ini.</p>
          <p>
            Skema belum menentukan retensi lokasi, audit otomatis untuk setiap aksi, atau
            pemetaan actor ke username; dashboard tidak mengarang informasi tersebut.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
