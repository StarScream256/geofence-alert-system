import { ArrowDownToLine, AlertTriangle, CheckCircle2, ChevronRight, FileText, Shield } from 'lucide-react'

const entries = [
  ['14:28:12', 'SYSTEM DEMO', 'Pembaruan tampilan status', 'D-7F3A', 'Simulasi status bahaya geofence'],
  ['14:26:50', 'Hadi Kurnia', 'Melihat roster sintetis', 'Roster shift siang', 'Akses mode demonstrasi'],
  ['14:15:04', 'Hadi Kurnia', 'Membuka detail zona', 'ZN-BLAST-04', 'Memeriksa versi dan ack demo'],
  ['13:52:40', 'Hadi Kurnia', 'Menjalankan roll-call demo', 'Titik Kumpul Alpha', 'Latihan evakuasi sintetis'],
  ['13:20:11', 'SYSTEM DEMO', 'Pemeriksaan clearance demo', 'ZN-BLAST-04', 'Tidak digunakan sebagai otorisasi'],
]

export function AuditPage({
  privacyMode,
  setPrivacyMode,
  onNotify,
}: {
  privacyMode: 'ZONE_LEVEL' | 'FULL'
  setPrivacyMode: (mode: 'ZONE_LEVEL' | 'FULL') => void
  onNotify: (message: string) => void
}) {
  return (
    <>
      <div className="privacy-banner">
        <Shield size={19} />
        <div>
          <strong>Tujuan pemrosesan dalam rancangan</strong>
          <p>Keselamatan kerja dan akuntabilitas darurat. Data lokasi tidak untuk penilaian kinerja individu.</p>
        </div>
        <span>DEMO PRIVASI</span>
      </div>
      <div className="audit-summary">
        <section className="panel audit-stat"><span>EVENT AUDIT DEMO</span><strong>05</strong><small>Contoh visual lokal</small></section>
        <section className="panel audit-stat"><span>BREAK-GLASS</span><strong>00</strong><small>Tidak ada akses lokasi presisi</small></section>
        <section className="panel audit-stat"><span>RETENSI LOKASI</span><strong>24 jam</strong><small>Nilai rancangan, belum dikonfigurasi</small></section>
      </div>
      <div className="audit-layout">
        <section className="panel full-panel audit-table-panel">
          <div className="panel-heading">
            <div>
              <div className="heading-title"><FileText size={17} /><h2>Jejak audit demonstrasi</h2></div>
              <p>Contoh data untuk menunjukkan struktur log, bukan audit log persisten</p>
            </div>
            <button className="secondary-button" onClick={() => onNotify('Ekspor audit akan tersedia setelah API audit dan penyimpanan persisten dibuat.')}>
              <ArrowDownToLine size={14} /> Ekspor
            </button>
          </div>
          <div className="table-scroll">
            <table className="data-table audit-table">
              <thead><tr><th>WAKTU</th><th>AKTOR</th><th>AKSI</th><th>TARGET</th><th>ALASAN / DETAIL</th><th /></tr></thead>
              <tbody>
                {entries.map(([time, actor, action, target, detail]) => (
                  <tr key={time}>
                    <td><code>{time}</code></td><td>{actor}</td><td><span className="audit-action">{action}</span></td>
                    <td>{target}</td><td className="table-secondary">{detail}</td>
                    <td>
                      <button className="row-action" onClick={() => onNotify(`Detail audit ${time} hanya contoh lokal.`)} aria-label="Detail audit">
                        <ChevronRight size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <aside className="panel privacy-controls">
          <div className="heading-title"><Shield size={17} /><h2>Mode privasi demo</h2></div>
          <p>Mode ini hanya mengubah tampilan kontrol, belum menyaring respons API.</p>
          <button className={`privacy-option ${privacyMode === 'ZONE_LEVEL' ? 'selected' : ''}`} onClick={() => setPrivacyMode('ZONE_LEVEL')}>
            <span><strong>ZONE_LEVEL</strong><small>Lokasi presisi dibatasi saat tidak ada kondisi keselamatan aktif.</small></span>
            {privacyMode === 'ZONE_LEVEL' && <CheckCircle2 size={16} />}
          </button>
          <button className={`privacy-option ${privacyMode === 'FULL' ? 'selected' : ''}`} onClick={() => setPrivacyMode('FULL')}>
            <span><strong>FULL · DEMO SAJA</strong><small>Contoh konseptual untuk data sintetis, jangan gunakan pada orang nyata.</small></span>
            {privacyMode === 'FULL' && <CheckCircle2 size={16} />}
          </button>
          <div className="callout-note"><AlertTriangle size={15} /><span>Mode FULL tidak memberikan akses data tambahan pada prototipe ini.</span></div>
        </aside>
      </div>
      <section className="panel privacy-principles">
        <div className="panel-heading"><div className="heading-title"><Shield size={17} /><h2>Prinsip yang harus dipenuhi sebelum penggunaan nyata</h2></div></div>
        <div className="principle-grid">
          <div><CheckCircle2 size={16} /><span><strong>Pemisahan identitas</strong><small>Device ID pseudonim; nama hanya dibuka lewat lapisan akses berperan.</small></span></div>
          <div><CheckCircle2 size={16} /><span><strong>Akses berbasis peran</strong><small>Pengawas dibatasi area; analis hanya mengakses agregat.</small></span></div>
          <div><CheckCircle2 size={16} /><span><strong>Break-glass tercatat</strong><small>Akses lokasi presisi mensyaratkan alasan dan audit trail.</small></span></div>
          <div><CheckCircle2 size={16} /><span><strong>Retensi terbatas</strong><small>Fix mentah memiliki masa simpan yang dapat dikonfigurasi.</small></span></div>
        </div>
      </section>
    </>
  )
}
