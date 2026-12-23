import { useEffect, useRef } from 'react'
import { TriangleAlert, X } from 'lucide-react'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'default' | 'danger' | 'gold'
  details?: string[]
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  details,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cancelRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, onClose])

  if (!open) return null

  const confirmClass =
    tone === 'danger'
      ? 'bg-crimson-500 text-white hover:bg-crimson-400'
      : tone === 'gold'
        ? 'bg-gradient-to-r from-gold-300 to-gold-400 text-ash-950 hover:from-gold-200 hover:to-gold-300'
        : 'bg-gradient-to-r from-ember-500 to-ember-600 text-ash-950 hover:from-ember-400 hover:to-ember-500'

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="absolute inset-0 bg-ash-950/80 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-description"
        className="animate-rise-in relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-ash-850 shadow-2xl shadow-black/60"
      >
        <div className="pointer-events-none absolute -top-24 right-0 h-48 w-48 rounded-full bg-ember-500/12 blur-3xl" />
        <div className="relative p-6">
          <div className="flex items-start justify-between gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-ember-500/30 bg-ember-500/10 text-ember-300">
              <TriangleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg border border-white/10 p-2 text-bone-400 transition hover:border-white/20 hover:text-bone-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <h2
            id="confirm-dialog-title"
            className="mt-4 font-display text-xl font-bold tracking-wide text-bone-50"
          >
            {title}
          </h2>
          <p id="confirm-dialog-description" className="mt-2 text-sm leading-relaxed text-bone-300">
            {description}
          </p>
          {details && details.length > 0 ? (
            <ul className="mt-3 space-y-1.5 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3.5 py-3 text-xs text-bone-400">
              {details.map((detail) => (
                <li key={detail} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ember-400" aria-hidden="true" />
                  {detail}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelRef}
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-bone-200 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-bone-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm()
                onClose()
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold shadow-lg transition ${confirmClass}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
