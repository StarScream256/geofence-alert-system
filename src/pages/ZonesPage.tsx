import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Layers3, Save, Shield, Trash2, Wifi } from 'lucide-react'
import { LeafletGeofenceMap } from '../components/LeafletGeofenceMap'
import type { GeofenceGeometry, Zone } from '../types'

type Props = {
  zones: Zone[]
  onSaveZones: (zones: Zone[]) => boolean
  onNotify: (message: string) => void
}

export function ZonesPage({ zones, onSaveZones, onNotify }: Props) {
  const [workingZones, setWorkingZones] = useState(zones)
  const [draftGeometry, setDraftGeometry] = useState<GeofenceGeometry | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftKind, setDraftKind] = useState('RESTRICTED')
  const [draftSeverity, setDraftSeverity] = useState<Zone['severity']>('WASPADA')

  useEffect(() => {
    setWorkingZones(zones)
  }, [zones])

  const hasUnsavedChanges = JSON.stringify(workingZones) !== JSON.stringify(zones)
  const mappedCount = workingZones.filter((zone) => zone.geometry).length

  const updateGeometry = (zoneId: string, geometry: GeofenceGeometry) => {
    setWorkingZones((current) =>
      current.map((zone) => zone.id === zoneId ? { ...zone, geometry } : zone),
    )
  }

  const saveDraftPolygon = () => {
    if (!draftGeometry) return
    const name = draftName.trim()
    if (!name) {
      onNotify('Isi nama zona sebelum menyimpan polygon.')
      return
    }

    const newZone: Zone = {
      id: `ZN-LOCAL-${Date.now()}`,
      name,
      kind: draftKind,
      severity: draftSeverity,
      status: 'DRAFT',
      version: 1,
      people: 0,
      geometry: draftGeometry,
    }
    const nextZones = [newZone, ...workingZones]
    if (!onSaveZones(nextZones)) return

    setWorkingZones(nextZones)
    setDraftGeometry(null)
    setDraftName('')
    onNotify('Polygon zona disimpan ke penyimpanan lokal browser ini.')
  }

  const saveChanges = () => {
    if (onSaveZones(workingZones)) onNotify('Perubahan geometri disimpan di browser ini.')
  }

  const publishLocally = (zoneId: string) => {
    const nextZones = workingZones.map((zone) =>
      zone.id === zoneId
        ? { ...zone, status: 'ACTIVE' as const, version: zone.version + 1 }
        : zone,
    )
    if (onSaveZones(nextZones)) {
      setWorkingZones(nextZones)
      onNotify('Status zona diperbarui lokal; tidak ada perangkat yang menerima polygon.')
    }
  }

  const removeZone = (zoneId: string) => {
    setWorkingZones((current) => current.filter((zone) => zone.id !== zoneId))
  }

  return (
    <>
      <div className="zone-toolbar">
        <div className="segmented-control">
          <button className="selected">Semua zona <strong>{workingZones.length}</strong></button>
          <button>Memiliki polygon <strong>{mappedCount}</strong></button>
          <button>Draf <strong>{workingZones.filter((zone) => zone.status === 'DRAFT').length}</strong></button>
        </div>
        <button className="secondary-button" disabled={!hasUnsavedChanges} onClick={saveChanges}>
          <Save size={14} /> Simpan perubahan peta
        </button>
      </div>

      <section className="panel geofence-editor">
        <div className="panel-heading">
          <div>
            <div className="heading-title"><Layers3 size={17} /><h2>Editor polygon geofence</h2></div>
            <p>Gunakan kontrol polygon di kiri peta. Klik titik-titik batas lalu klik titik pertama untuk menutup.</p>
          </div>
          <span className="status-badge status-muted">OPENSTREETMAP</span>
        </div>
        <div className="geofence-editor-map">
          <LeafletGeofenceMap
            zones={workingZones}
            editable
            onDraw={setDraftGeometry}
            onGeometryChange={updateGeometry}
          />
        </div>

        <div className="geofence-editor-footer">
          <div className="geofence-form">
            <label>
              Nama zona
              <input value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder="Contoh: Area terbatas utara" />
            </label>
            <label>
              Jenis
              <select value={draftKind} onChange={(event) => setDraftKind(event.target.value)}>
                <option value="RESTRICTED">RESTRICTED</option>
                <option value="BLAST">BLAST</option>
                <option value="GEOTECH">GEOTECH</option>
                <option value="MUSTER">MUSTER</option>
                <option value="HEAVY_EQUIPMENT">HEAVY_EQUIPMENT</option>
              </select>
            </label>
            <label>
              Tingkat
              <select value={draftSeverity} onChange={(event) => setDraftSeverity(event.target.value as Zone['severity'])}>
                <option value="BAHAYA">BAHAYA</option>
                <option value="WASPADA">WASPADA</option>
                <option value="AMAN">AMAN</option>
              </select>
            </label>
            <button className="primary-button" disabled={!draftGeometry} onClick={saveDraftPolygon}>
              <Save size={14} /> Simpan polygon baru
            </button>
          </div>
          <p className="form-hint">
            Polygon yang digambar masih draf. Edit polygon tersimpan dengan tombol Edit di peta,
            nonaktifkan mode Edit, lalu simpan perubahan. Simpanan hanya ada di browser ini.
          </p>
        </div>
      </section>

      <div className="zone-list zone-list-full">
        {workingZones.map((zone) => (
          <article className={`panel zone-card ${zone.status === 'DRAFT' ? 'zone-draft' : ''}`} key={zone.id}>
            <div className="zone-card-head">
              <span className={`zone-kind-icon severity-${zone.severity.toLowerCase()}`}><Layers3 size={17} /></span>
              <div><h2>{zone.name}</h2><span className="zone-id">{zone.id}</span></div>
              <span className={`zone-state ${zone.status === 'ACTIVE' ? 'state-active' : 'state-draft'}`}>
                {zone.status === 'ACTIVE' ? 'AKTIF' : 'DRAF'}
              </span>
            </div>
            <div className="zone-info-grid">
              <div><span>JENIS</span><strong>{zone.kind}</strong></div>
              <div><span>TINGKAT</span><strong className={`severity-text severity-${zone.severity.toLowerCase()}`}>{zone.severity}</strong></div>
              <div><span>VERSI</span><strong>v{zone.version}</strong></div>
              <div><span>GEOMETRI</span><strong>{zone.geometry ? 'POLYGON TERSIMPAN' : 'BELUM DIGAMBAR'}</strong></div>
            </div>
            <div className="zone-sync">
              <span><Wifi size={14} /> Distribusi perangkat</span>
              <strong>Belum terhubung</strong>
              {zone.status === 'ACTIVE' && <div className="progress-track"><span style={{ width: '0%' }} /></div>}
            </div>
            <div className="zone-card-actions">
              <button className="secondary-button" onClick={() => removeZone(zone.id)}>
                <Trash2 size={14} /> Hapus lokal
              </button>
              {zone.status === 'DRAFT' && (
                <button className="secondary-button" onClick={() => publishLocally(zone.id)}>
                  <Check size={14} /> Aktifkan lokal
                </button>
              )}
            </div>
          </article>
        ))}
        {!workingZones.length && (
          <div className="empty-state">
            <Layers3 size={22} />
            <strong>Belum ada zona</strong>
            <span>Gambar polygon di peta untuk membuat geofence pertama.</span>
          </div>
        )}
      </div>

      <aside className="panel zone-guide">
        <div className="heading-title"><Shield size={17} /><h2>Penyimpanan & batasan</h2></div>
        <div className="callout-note">
          <AlertTriangle size={15} />
          <span>
            Tile OpenStreetMap dimuat melalui internet. Polygon disimpan di localStorage browser
            ini saja, tanpa backup, akun, atau sinkronisasi. Jangan masukkan koordinat operasional
            sensitif ke prototipe ini.
          </span>
        </div>
        <div className="panel-footnote"><span>GEOJSON · WGS84</span><span>Belum tervalidasi untuk operasi</span></div>
      </aside>
    </>
  )
}
