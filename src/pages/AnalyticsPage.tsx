import { Activity, ArrowDownToLine, Map } from 'lucide-react'
import { MetricPanel } from '../components/MetricPanel'

const heatCells = [
  [3, 5, 'hot'], [4, 5, 'hot'], [5, 5, 'hot'], [6, 5, 'warm'], [3, 6, 'hot'], [4, 6, 'hot'], [5, 6, 'warm'], [6, 6, 'warm'],
  [8, 3, 'warm'], [9, 3, 'hot'], [8, 4, 'warm'], [9, 4, 'warm'], [2, 8, 'cool'], [3, 8, 'cool'], [11, 7, 'cool'], [12, 7, 'cool'],
] as const

export function AnalyticsPage({
  cellSize,
  setCellSize,
  onNotify,
}: {
  cellSize: string
  setCellSize: (size: string) => void
  onNotify: (message: string) => void
}) {
  return (
    <>
      <div className="synthetic-warning">
        <span className="warning-icon"><Activity size={17} /></span>
        <strong>DATA SINTETIS / SIMULASI</strong>
        <span>Visual ini bukan hasil Getis-Ord Gi*, koreksi FDR, atau analisis statistik aktual.</span>
        <button onClick={() => onNotify('Analisis statistik memerlukan backend Python, data sintetis tervalidasi, dan pengujian fase GEOINT.')}>
          Tentang metodologi
        </button>
      </div>
      <div className="analytics-toolbar panel">
        <label>RENTANG DATA <select defaultValue="7 hari terakhir"><option>7 hari terakhir</option><option>30 hari terakhir</option></select></label>
        <label>UKURAN SEL
          <select value={cellSize} onChange={(event) => setCellSize(event.target.value)}>
            <option>50 m</option><option>100 m</option><option>200 m</option>
          </select>
        </label>
        <div className="method-toggle">
          <button className="selected">Gi* · Demo</button>
          <button onClick={() => onNotify('KDE belum dihitung; mode ini hanya placeholder antarmuka.')}>KDE · Placeholder</button>
        </div>
        <button className="secondary-button" onClick={() => onNotify('Laporan analitik tidak tersedia sebelum analisis statistik diimplementasikan.')}>
          <ArrowDownToLine size={14} /> Ekspor laporan
        </button>
      </div>
      <div className="analytics-layout">
        <section className="panel analytics-map">
          <div className="panel-heading">
            <div>
              <div className="heading-title"><Map size={17} /><h2>Distribusi event simulasi</h2></div>
              <p>Pit Barat · grid visual {cellSize} · bukan output inferensial</p>
            </div>
            <span className="status-badge status-muted">PREVIEW</span>
          </div>
          <div className="heatmap">
            <div className="heat-grid">
              {heatCells.map(([col, row, type], index) => (
                <span key={index} className={`heat-cell heat-${type}`} style={{ gridColumn: col, gridRow: row }} />
              ))}
              <span className="heat-road road-one" /><span className="heat-road road-two" />
              <span className="heat-label label-ramp">RAMP BARAT</span>
              <span className="heat-label label-bench">BENCH 4</span>
              <span className="heat-label label-sump">SUMP PIT</span>
            </div>
            <div className="heat-legend"><span>Rendah</span><i /><i /><i /><i /><span>Tinggi · visual saja</span></div>
          </div>
          <div className="analytics-footnote">
            <span>Jumlah sel tampilan: 16</span><span>p-value: tidak dihitung</span><span>FDR: tidak diterapkan</span>
          </div>
        </section>
        <aside className="analytics-aside">
          <MetricPanel title="Ringkasan demonstrasi">
            <div className="demo-stat"><span>Event contoh</span><strong>128</strong></div>
            <div className="demo-stat"><span>Sel dengan marker</span><strong>16</strong></div>
            <div className="demo-stat"><span>Signifikansi</span><strong className="text-muted">Belum dihitung</strong></div>
            <p className="analysis-blurb">Jangan gunakan pola ini untuk menetapkan risiko nyata. Diperlukan event simulasi tervalidasi, reproyeksi UTM, statistik spasial, dan koreksi FDR.</p>
          </MetricPanel>
          <MetricPanel title="Sensitivitas ukuran sel">
            <div className="sensitivity-row"><strong>50 m</strong><span>16 sel ilustrasi</span><span>—</span></div>
            <div className="sensitivity-row"><strong>100 m</strong><span>9 sel ilustrasi</span><span>—</span></div>
            <div className="sensitivity-row"><strong>200 m</strong><span>4 sel ilustrasi</span><span>—</span></div>
            <p className="analysis-blurb">Angka sel hanya dibuat untuk memperlihatkan kontrol MAUP; bukan hasil perhitungan geografis.</p>
          </MetricPanel>
          <div className="assessment-card">
            <span>BATASAN INTERPRETASI</span>
            <p>Visualisasi masih ilustrasi sintetis, bukan hasil analisis spasial atau lokasi tambang nyata.</p>
          </div>
        </aside>
      </div>
    </>
  )
}
