import { ChevronRight } from 'lucide-react'
import type { Worker } from '../types'
import { StatusBadge, statusClass } from './StatusBadge'

export function WorkerTable({
  workers,
  onNotify,
}: {
  workers: Worker[]
  onNotify: (message: string) => void
}) {
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>PERSONEL</th>
            <th>PERAN / PERUSAHAAN</th>
            <th>DEVICE ID</th>
            <th>AREA TERAKHIR</th>
            <th>STATUS</th>
            <th>DATA</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {workers.map((worker, index) => (
            <tr key={worker.id}>
              <td>
                <div className="person-cell">
                  <span className={`person-avatar avatar-${index % 4}`}>
                    {worker.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                  </span>
                  <span>
                    <strong>{worker.name}</strong>
                    <small>{worker.id}</small>
                  </span>
                </div>
              </td>
              <td>
                <strong className="table-primary">{worker.role}</strong>
                <small className="table-secondary">{worker.company}</small>
              </td>
              <td><code>{worker.device}</code></td>
              <td>
                <span className="table-primary">{worker.area}</span>
                <small className="table-secondary">Area simulasi</small>
              </td>
              <td><StatusBadge status={worker.status} /></td>
              <td>
                <span className={`freshness ${worker.status === 'OFFLINE' ? 'stale' : ''}`}>
                  <span />{worker.lastSeen}
                </span>
              </td>
              <td>
                <button
                  className="row-action"
                  aria-label={`Detail ${worker.name}`}
                  onClick={() => onNotify(`Detail ${worker.device}: hanya data sintetis pada demo.`)}
                >
                  <ChevronRight size={16} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
