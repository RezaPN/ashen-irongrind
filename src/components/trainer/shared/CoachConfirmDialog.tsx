import { useEffect, useRef } from 'react'
import { CircleAlert, X } from 'lucide-react'

interface CoachConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  tone?: 'teal' | 'rose'
  details?: string[]
  onConfirm: () => void
  onClose: () => void
}

export function CoachConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'teal',
  details,
  onConfirm,
  onClose,
}: CoachConfirmDialogProps) {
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="absolute inset-0 bg-slate-900/35 backdrop-blur-[2px]" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="coach-confirm-title"
        aria-describedby="coach-confirm-description"
        className="animate-rise-in relative w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                tone === 'rose'
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-teal-200 bg-teal-50 text-teal-700'
              }`}
            >
              <CircleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <h2
            id="coach-confirm-title"
            className="mt-4 text-lg font-semibold tracking-tight text-slate-900"
          >
            {title}
          </h2>
          <p id="coach-confirm-description" className="mt-1.5 text-sm leading-relaxed text-slate-600">
            {description}
          </p>
          {details && details.length > 0 ? (
            <ul className="mt-3 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              {details.map((detail) => (
                <li key={detail} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" aria-hidden="true" />
                  {detail}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelRef}
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 hover:text-slate-900"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm()
                onClose()
              }}
              className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition ${
                tone === 'rose'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-teal-700 hover:bg-teal-800'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
