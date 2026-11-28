import { AlertTriangle, CheckCircle2, MapPin, Siren, Shield } from 'lucide-react'
import { StatusBadge } from '../components/StatusBadge'
import { statusClass } from '../components/statusConstants'
import type { Worker } from '../types'

type Props = {
  workers: Worker[]
  active: boolean
  checkedIds: string[]
  onStart: () => void
  onEnd: () => void
  onToggle: (id: string) => void
  onNotify: (message: string) => void
}

export function MusterPage({
  workers,
  active,
  checkedIds,
  onStart,
  onEnd,
  onToggle,
  onNotify,
}: Props) {
  const confirmed = workers.filter((worker) => checkedIds.includes(worker.id))
  const unconfirmed = workers.filter((worker) => !checkedIds.includes(worker.id))

  return (
    <>
      <section className={`muster-banner ${active ? 'muster-banner-active' : ''}`}>
        <div className="muster-banner-icon"><Siren size={22} /></div>
        <div>
          <span>LATIHAN EVAKUASI · DATA SINTETIS</span>
          <h2>{active ? 'Roll-call sedang berlangsung' : 'Roll-call belum dimulai'}</h2>
          <p>{active ? 'Tandai personel yang sudah dikonfirmasi di titik kumpul.' : 'Mulai latihan lokal untuk mencoba alur konfirmasi personel.'}</p>
        </div>
        {!active
          ? <button className="danger-button" onClick={onStart}><Siren size={15} /> Mulai latihan roll-call</button>
          : <button className="secondary-button" onClick={onEnd}>Akhiri latihan</button>}
      </section>
      <div className="muster-summary">
        <article className="panel muster-stat">
          <span>TERKONFIRMASI</span><strong className="text-safe">{confirmed.length}</strong>
          <small>dari {workers.length} perangkat demo</small>
          <div className="progress-track"><span style={{ width: `${workers.length ? (confirmed.length / workers.length) * 100 : 0}%` }} /></div>
        </article>
        <article className="panel muster-stat">
          <span>BELUM DIKONFIRMASI</span><strong className="text-warn">{unconfirmed.length}</strong>
          <small>perlu verifikasi dalam skenario</small>
          <div className="progress-track progress-warn"><span style={{ width: `${workers.length ? (unconfirmed.length / workers.length) * 100 : 0}%` }} /></div>
        </article>
        <article className="panel muster-stat">
          <span>OFFLINE / TIDAK SEGAR</span>
          <strong>{workers.filter((worker) => worker.status === 'OFFLINE').length}</strong>
          <small>tidak dihitung sebagai aman</small>
          <div className="progress-track progress-muted"><span style={{ width: '14%' }} /></div>
        </article>
      </div>
      <div className="muster-columns">
        <section className="panel muster-list">
          <div className="panel-heading">
            <div><div className="heading-title"><CheckCircle2 size={17} /><h2>Sudah dikonfirmasi</h2></div><p>{confirmed.length} personel sintetis</p></div>
            <span className="status-badge status-safe">TITIK KUMPUL A</span>
          </div>
          {confirmed.map((worker) => (
            <MusterPerson key={worker.id} worker={worker} checked onToggle={onToggle} active={active} />
          ))}
          {!confirmed.length && <div className="empty-state">Belum ada konfirmasi.</div>}
        </section>
        <section className="panel muster-list">
          <div className="panel-heading">
            <div><div className="heading-title"><AlertTriangle size={17} /><h2>Belum dikonfirmasi</h2></div><p>{unconfirmed.length} personel sintetis · bukan bukti keberadaan</p></div>
            <span className="status-badge status-warn">PERLU TINDAK</span>
          </div>
          {unconfirmed.map((worker) => (
            <MusterPerson key={worker.id} worker={worker} checked={false} onToggle={onToggle} active={active} />
          ))}
          {!active && <div className="muster-disabled-note">Mulai latihan roll-call untuk mengaktifkan tombol konfirmasi.</div>}
        </section>
      </div>
      <div className="privacy-strip">
        <Shield size={14} /> Konfirmasi roll-call dalam demo hanya perubahan state lokal. Sistem nyata harus mencatat waktu, aktor, alasan, dan audit trail.
      </div>
      <button className="text-button" onClick={() => onNotify('Tidak ada lokasi presisi atau informasi kontak darurat dalam data demo.')}>
        Tentang batasan data
      </button>
    </>
  )
}

function MusterPerson({
  worker,
  checked,
  onToggle,
  active,
}: {
  worker: Worker
  checked: boolean
  onToggle: (id: string) => void
  active: boolean
}) {
  return (
    <article className="muster-person">
      <span className={`person-avatar ${statusClass[worker.status]}`}>
        {worker.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}
      </span>
      <div className="muster-person-copy">
        <strong>{worker.name}</strong>
        <span>{worker.company} · {worker.device}</span>
        <small><MapPin size={12} /> {worker.area} · {worker.lastSeen}</small>
      </div>
      {checked ? <span className="confirmed-time"><CheckCircle2 size={14} /> Terkonfirmasi</span> : <StatusBadge status={worker.status} />}
      <button
        className={checked ? 'mark-button marked' : 'mark-button'}
        disabled={!active}
        onClick={() => onToggle(worker.id)}
      >
        {checked ? 'Batalkan' : 'Tandai ditemukan'}
      </button>
    </article>
  )
}
