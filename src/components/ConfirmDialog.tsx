
import { AlertCircle } from 'lucide-react'
import { Button } from './ui/button'

type ConfirmDialogProps = {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  loading?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Hapus',
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onCancel}
        disabled={loading}
        aria-label="Tutup dialog"
      />

      <div className="relative w-full max-w-md rounded-xl border border-border bg-panel p-5 shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="mb-4 flex items-center gap-3">
          <AlertCircle
            size={24}
            className="text-destructive"
            aria-hidden="true"
          />
          <h3 className="font-semibold text-foreground">{title}</h3>
        </div>

        <p className="mb-5 text-sm text-muted-foreground">
          {description}
        </p>

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onCancel}
            disabled={loading}
            className="text-black dark:text-secondary-foreground!"
          >
            Batal
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="lg"
            onClick={onConfirm}
            disabled={loading}
            className="text-black dark:text-red-400!"
          >
            {loading ? 'Menghapus…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
