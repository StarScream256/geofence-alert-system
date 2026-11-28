import type { ReactNode } from 'react'
import { Activity } from 'lucide-react'

export function MetricPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="panel metric-panel">
      <div className="panel-heading">
        <div className="heading-title">
          <Activity size={16} />
          <h2>{title}</h2>
        </div>
      </div>
      {children}
    </section>
  )
}
