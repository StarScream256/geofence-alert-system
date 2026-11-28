import { AlertTriangle, CheckCircle2, CircleHelp, ClipboardCheck, FileText, Radio, Settings, Shield, ShieldAlert, Users } from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import type { Worker, Zone } from '../types'
import { statusClass } from '../components/statusConstants'

type Props = {
  zones: Zone[]
  workers: Worker[]
  selectedZone: string
  setSelectedZone: (id: string) => void
  result: 'NOT_CHECKED' | 'NOT_CLEAR' | 'UNCERTAIN' | 'CLEAR'
  onRun: () => void
  onNotify: (message: string) => void
}

export function ClearancePage({
  zones,
  workers,
  selectedZone,
  setSelectedZone,
  result,
  onRun,
  onNotify,
}: Props) {
  const hazardWorkers = workers.filter((worker) => worker.status === 'BAHAYA')
  const bufferWorkers = workers.filter((worker) => worker.status === 'PERINGATAN')
  const staleWorkers = workers.filter((worker) => worker.status === 'OFFLINE' || worker.status === 'PERLU DICEK')
  const resultLabel =
    result === 'NOT_CHECKED'
      ? 'BELUM DIPERIKSA'
      : result === 'NOT_CLEAR'
        ? 'BELUM BERSIH'
        : result === 'UNCERTAIN'
          ? 'TIDAK PASTI'
          : 'BERSIH'

  return (
    <>
      <div className="clearance-banner">
        <div className="clearance-banner-icon"><ShieldAlert size={21} /></div>
        <div>
          <span>DEMO CLEARANCE · BUKAN OTORISASI PELEDAKAN</span>
          <h2>Pemeriksaan pembersihan area peledakan</h2>
          <p>Hasil hanya simulasi lokal dari roster contoh. Ikuti prosedur K3 dan otorisasi lapangan.</p>
        </div>
        <span className="sop-tag"><Shield size={14} /> SIMULASI</span>
      </div>
      <div className="clearance-layout">
        <aside className="panel clearance-config">
          <div className="panel-heading"><div className="heading-title"><Settings size={17} /><h2>Konfigurasi pemeriksaan</h2></div></div>
          <label className="form-label">ZONA PELEDAKAN
            <select value={selectedZone} onChange={(event) => setSelectedZone(event.target.value)}>
              <option value="">Pilih zona</option>
              {zones.filter((zone) => zone.kind === 'BLAST').map((zone) => (
                <option key={zone.id} value={zone.id}>{zone.id} · {zone.name}</option>
              ))}
            </select>
          </label>
          <div className="config-line"><span>Buffer peringatan</span><strong>30 meter</strong></div>
          <div className="config-line"><span>Batas usia data</span><strong>30 detik</strong></div>
          <div className="config-line"><span>Roster simulasi</span><strong>{workers.length} perangkat</strong></div>
          <button className="primary-button full-width" onClick={onRun}>
            <ClipboardCheck size={16} /> Jalankan pemeriksaan demo
          </button>
          <p className="form-hint">Pemeriksaan ini tidak dapat digunakan untuk keputusan operasional.</p>
        </aside>
        <div className="clearance-main">
          <section className={`clearance-result result-${result.toLowerCase()}`}>
            <div className="result-symbol">
              {result === 'NOT_CLEAR'
                ? <AlertTriangle size={27} />
                : result === 'UNCERTAIN' || result === 'NOT_CHECKED'
                  ? <CircleHelp size={27} />
                  : <CheckCircle2 size={27} />}
            </div>
            <div className="result-copy">
              <span>HASIL PEMERIKSAAN SINTETIS</span>
              <h2>{resultLabel}</h2>
              <p>
                {result === 'NOT_CHECKED'
                  ? 'Jalankan pemeriksaan untuk merangkum personel di dalam zona, buffer, atau dengan data tidak segar.'
                  : result === 'NOT_CLEAR'
                    ? 'Masih ada perangkat sintetis berstatus bahaya di dalam zona.'
                    : result === 'UNCERTAIN'
                      ? 'Ada personel dengan data yang tidak cukup segar untuk memastikan statusnya.'
                      : 'Roster sintetis tidak menunjukkan personel bahaya atau data kedaluwarsa.'}
              </p>
            </div>
            <span className="result-time">DATA DEMO<br />LOKAL</span>
          </section>
          <div className="clearance-counters">
            <div><span>DI DALAM ZONA</span><strong className="text-danger">{hazardWorkers.length}</strong><small>Bahaya sintetis</small></div>
            <div><span>DI BUFFER</span><strong className="text-warn">{bufferWorkers.length}</strong><small>Peringatan sintetis</small></div>
            <div><span>DATA TIDAK PASTI</span><strong>{staleWorkers.length}</strong><small>Perlu verifikasi</small></div>
          </div>
          <section className="panel clearance-people">
            <div className="panel-heading">
              <div>
                <div className="heading-title"><Users size={17} /><h2>Perangkat yang perlu ditinjau</h2></div>
                <p>Identitas sintetis · posisi presisi tidak ditampilkan</p>
              </div>
              <button className="secondary-button" onClick={() => onNotify('Catatan clearance disimpan hanya di sesi demo ini.')}>
                <FileText size={14} /> Simpan catatan demo
              </button>
            </div>
            {[...hazardWorkers, ...bufferWorkers, ...staleWorkers].map((worker) => (
              <div className="clearance-person" key={worker.id}>
                <span className={`person-avatar ${statusClass[worker.status]}`}>
                  {worker.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                </span>
                <div className="clearance-person-info">
                  <strong>{worker.name} <code>{worker.device}</code></strong>
                  <span>{worker.role} · {worker.area}</span>
                </div>
                <StatusBadge status={worker.status} />
                <button className="secondary-button" onClick={() => onNotify(`Instruksi verifikasi ${worker.device} hanya dicatat sebagai interaksi demo.`)}>
                  <Radio size={14} /> Catat tindak lanjut
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>
    </>
  )
}
