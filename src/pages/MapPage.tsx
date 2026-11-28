import { AlertTriangle, Layers3, Map, Shield, Users } from 'lucide-react'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import { MetricPanel } from '../components/MetricPanel'
import type { PageKey, Zone } from '../types'

export function MapPage({ zones, onNavigate }: { zones: Zone[]; onNavigate: (page: PageKey) => void }) {
  const mappedZones = zones.filter((zone) => zone.geometry)

  return (
    <div className="map-page-layout">
      <section className="panel map-panel">
        <div className="panel-heading map-heading">
          <div>
            <div className="heading-title">
              <Map size={17} />
              <h2>Peta geofence</h2>
              <span className="live-tag"><span /> OPENSTREETMAP</span>
            </div>
            <p>Peta dasar OpenStreetMap · polygon yang sudah disimpan lokal</p>
          </div>
        </div>
        <div className="map-canvas map-canvas-full">
          <LeafletGeofenceMap zones={zones} />
        </div>
      </section>
      <div className="map-page-side">
        <MetricPanel title="Ringkasan geometri">
          <div className="mini-metric"><span>Polygon tersimpan</span><strong>{String(mappedZones.length).padStart(2, '0')}</strong></div>
          <div className="mini-metric"><span>Zona tanpa geometri</span><strong>{zones.length - mappedZones.length}</strong></div>
          <div className="mini-metric"><span>Penyimpanan</span><strong className="text-warn">Browser ini</strong></div>
        </MetricPanel>
        <MetricPanel title="Legenda zona">
          <div className="legend-row"><span className="legend-dot dot-danger" /><span>Bahaya</span></div>
          <div className="legend-row"><span className="legend-dot dot-warn" /><span>Waspada</span></div>
          <div className="legend-row"><span className="legend-dot dot-safe" /><span>Aman / muster</span></div>
          <div className="legend-row"><Layers3 size={14} /><span>Polygon hasil gambar</span></div>
          <div className="legend-row"><Users size={14} /><span>Marker personel tidak tersedia</span></div>
        </MetricPanel>
        <div className="disclaimer-card">
          <Shield size={17} />
          <p>
            Peta memakai tile OpenStreetMap. Polygon tersimpan hanya di browser ini; belum ada
            server, sinkronisasi, atau data posisi personel.
          </p>
        </div>
        <button className="secondary-button map-open-editor" onClick={() => onNavigate('zones')}>
          <AlertTriangle size={14} /> Buka editor zona
        </button>
      </div>
    </div>
  )
}
