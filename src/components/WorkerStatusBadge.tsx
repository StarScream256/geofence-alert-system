export function WorkerStatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-1 text-[10px] font-medium ${
        active
          ? 'border-foreground/15 bg-secondary text-secondary-foreground'
          : 'border-border bg-muted text-muted-foreground'
      }`}
    >
      {active ? 'AKTIF' : 'NONAKTIF'}
    </span>
  )
}
