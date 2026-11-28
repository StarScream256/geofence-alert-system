import type { ReactNode } from 'react'
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  Battery,
  ChevronRight,
  ClipboardCheck,
  Layers3,
  Map,
  ShieldAlert,
  Siren,
  Users,
  Wifi,
} from 'lucide-react'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import { StatusBadge } from '../components/StatusBadge'
import { statusClass } from '../components/statusConstants'
import { WorkerTable } from '../components/WorkerTable'
import type { PageKey, Worker, Zone } from '../types'

type Props = {
  workers: Worker[]
  zones: Zone[]
  counts: { safe: number; warn: number; danger: number; check: number; offline: number }
  onNavigate: (page: PageKey) => void
  onNotify: (message: string) => void
  onExport: () => void
}

export function OverviewPage({
  workers,
  zones,
  counts,
  onNavigate,
  onNotify,
  onExport,
}: Props) {
  const incidentWorkers = workers.filter((worker) =>
    ['BAHAYA', 'PERINGATAN', 'PERLU DICEK', 'OFFLINE'].includes(worker.status),
  )

  return (
    <>
      <section className="summary-grid" aria-label="Ringkasan keselamatan">
        <SummaryCard
          icon={<ShieldAlert size={18} />}
          label="STATUS KESELAMATAN"
          value={counts.danger ? 'SIAGA' : 'NORMAL'}
          detail={`${counts.danger} bahaya · ${counts.warn} peringatan`}
          tone={counts.danger ? 'danger' : 'safe'}
          meta="SIMULASI"
        />
        <SummaryCard
          icon={<Users size={18} />}
          label="PERSONEL DALAM ROSTER"
          value={String(workers.length)}
          unit="Perangkat"
          detail={`${counts.safe} aman · ${counts.check} perlu dicek`}
          tone="blue"
          meta="DATA DEMO"
        />
        <SummaryCard
          icon={<Layers3 size={18} />}
          label="ZONA TERSIMPAN"
          value={String(zones.filter((zone) => zone.geometry).length).padStart(2, '0')}
          unit="Polygon"
          detail="Geometri lokal di browser ini"
          tone="warn"
          meta="LOKAL"
        />
        <SummaryCard
          icon={<Wifi size={18} />}
          label="KONEKTIVITAS DEMO"
          value={`${workers.length - counts.offline}/${workers.length}`}
          unit="Perangkat"
          detail={`${counts.offline} tanpa heartbeat simulasi`}
          tone="neutral"
          meta="LOKAL"
        />
      </section>

      <div className="overview-layout">
        <div className="overview-main">
          <section className="panel map-panel">
            <div className="panel-heading map-heading">
              <div>
                <div className="heading-title">
                  <Map size={17} />
                  <h2>Peta geofence tersimpan</h2>
                  <span className="live-tag"><span /> OPENSTREETMAP</span>
                </div>
                <p>Peta dasar OpenStreetMap · polygon yang tersimpan di browser ini</p>
              </div>
              <button className="text-button" onClick={() => onNavigate('map')}>
                Buka peta <ArrowRight size={14} />
              </button>
            </div>
            <div className="map-canvas map-canvas-overview">
              <LeafletGeofenceMap zones={zones} />
            </div>
          </section>

          <section className="panel incident-panel">
            <div className="panel-heading">
              <div>
                <div className="heading-title"><Activity size={17} /><h2>Peristiwa & tindak lanjut</h2></div>
                <p>Contoh kejadian sintetis · bukan aliran data langsung</p>
              </div>
              <button className="text-button" onClick={() => onNavigate('presence')}>
                Buka roster <ArrowRight size={14} />
              </button>
            </div>
            <div className="incident-list">
              {incidentWorkers.slice(0, 4).map((worker, index) => (
                <div className="incident-row" key={worker.id}>
                  <span className={`incident-marker ${statusClass[worker.status]}`} />
                  <span className="incident-time">{['14:28:12', '14:26:50', '14:24:08', '14:20:41'][index]}</span>
                  <div className="incident-description">
                    <strong>
                      {worker.status === 'BAHAYA'
                        ? 'Masuk zona bahaya'
                        : worker.status === 'PERINGATAN'
                          ? 'Mendekati buffer geofence'
                          : worker.status === 'OFFLINE'
                            ? 'Heartbeat tidak diterima'
                            : 'Status perlu dikonfirmasi'}
                    </strong>
                    <span>{worker.device} · {worker.area}</span>
                  </div>
                  <StatusBadge status={worker.status} />
                  <button
                    className="row-action"
                    onClick={() => onNotify(`Peristiwa ${worker.device} dibuka dalam mode demo.`)}
                    aria-label={`Buka peristiwa ${worker.device}`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              ))}
            </div>
            <div className="panel-footnote">
              <span><span className="connection-dot" /> DATA SIMULASI</span>
              <button onClick={() => onNotify('Riwayat peristiwa tersedia setelah backend fase ingest dibuat.')}>
                Lihat seluruh peristiwa <ArrowRight size={13} />
              </button>
            </div>
          </section>
        </div>

        <aside className="overview-side">
          <section className="panel response-panel">
            <div className="panel-heading">
              <div>
                <div className="heading-title"><Siren size={17} /><h2>Perlu perhatian</h2></div>
                <p>Urutan berdasarkan prioritas status</p>
              </div>
              <span className="count-pill">{incidentWorkers.length}</span>
            </div>
            <div className="attention-list">
              {incidentWorkers.slice(0, 4).map((worker) => (
                <article className={`attention-card ${statusClass[worker.status]}`} key={worker.id}>
                  <div className="attention-top">
                    <StatusBadge status={worker.status} />
                    <span>{worker.lastSeen}</span>
                  </div>
                  <strong>{worker.name} <small>({worker.device})</small></strong>
                  <p>{worker.role} · {worker.area}</p>
                  <div className="attention-bottom">
                    <span><Battery size={13} /> {worker.battery}%</span>
                    <button onClick={() => onNotify(`Tindak lanjut ${worker.device} dicatat di demo lokal.`)}>
                      Tandai ditangani
                    </button>
                  </div>
                </article>
              ))}
            </div>
            <button className="wide-secondary" onClick={() => onNavigate('presence')}>
              Lihat semua personel <ArrowRight size={14} />
            </button>
          </section>

          <section className="panel quick-panel">
            <div className="panel-heading">
              <div><div className="heading-title"><ClipboardCheck size={17} /><h2>Akses cepat</h2></div></div>
            </div>
            <button className="quick-action" onClick={() => onNavigate('clearance')}>
              <span className="quick-icon quick-danger"><ShieldAlert size={17} /></span>
              <span><strong>Periksa clearance</strong><small>Verifikasi area BLAST</small></span>
              <ChevronRight size={15} />
            </button>
            <button className="quick-action" onClick={() => onNavigate('muster')}>
              <span className="quick-icon quick-blue"><Users size={17} /></span>
              <span><strong>Mulai roll-call</strong><small>Latihan titik kumpul</small></span>
              <ChevronRight size={15} />
            </button>
            <button className="quick-action" onClick={() => onNavigate('zones')}>
              <span className="quick-icon quick-neutral"><Layers3 size={17} /></span>
              <span><strong>Kelola zona</strong><small>Edit dan simpan polygon</small></span>
              <ChevronRight size={15} />
            </button>
          </section>
        </aside>
      </div>

      <section className="panel roster-preview">
        <div className="panel-heading">
          <div>
            <div className="heading-title"><Users size={17} /><h2>Personel terbaru</h2></div>
            <p>Identitas, perusahaan, dan lokasi berikut hanyalah data sintetis</p>
          </div>
          <div className="heading-buttons">
            <button className="secondary-button" onClick={onExport}><ArrowDownToLine size={14} /> Ekspor CSV</button>
            <button className="text-button" onClick={() => onNavigate('presence')}>
              Buka roster <ArrowRight size={14} />
            </button>
          </div>
        </div>
        <WorkerTable workers={workers.slice(0, 5)} onNotify={onNotify} />
      </section>
    </>
  )
}

function SummaryCard({
  icon,
  label,
  value,
  unit,
  detail,
  tone,
  meta,
}: {
  icon: ReactNode
  label: string
  value: string
  unit?: string
  detail: string
  tone: string
  meta: string
}) {
  return (
    <article className={`summary-card tone-${tone}`}>
      <div className="summary-top">
        <span className="summary-icon">{icon}</span><span>{label}</span><span className="summary-meta">{meta}</span>
      </div>
      <div className="summary-value">{value}<small>{unit}</small></div>
      <div className="summary-detail">{detail}</div>
    </article>
  )
}
