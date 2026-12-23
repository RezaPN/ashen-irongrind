import { useEffect, useRef } from 'react'
import { RotateCcw, TriangleAlert, X } from 'lucide-react'
import { useWorldStore } from '../../store/worldStore'

interface ResetDemoModalProps {
  open: boolean
  onClose: () => void
  theme?: 'dark' | 'light'
}

export function ResetDemoModal({
  open,
  onClose,
  theme = 'dark',
}: ResetDemoModalProps) {
  const resetDemoData = useWorldStore((state) => state.resetDemoData)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const light = theme === 'light'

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

  const handleConfirm = () => {
    resetDemoData()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`absolute inset-0 backdrop-blur-sm ${
          light ? 'bg-slate-900/35' : 'bg-ash-950/80'
        }`}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-demo-title"
        aria-describedby="reset-demo-description"
        className={`animate-rise-in relative w-full max-w-md overflow-hidden rounded-2xl border shadow-2xl ${
          light
            ? 'border-slate-200 bg-white shadow-slate-900/20'
            : 'border-ember-500/25 bg-ash-850 shadow-black/60'
        }`}
      >
        {!light ? (
          <div className="pointer-events-none absolute -top-24 right-0 h-48 w-48 rounded-full bg-ember-500/15 blur-3xl" />
        ) : null}
        <div className="relative p-6">
          <div className="flex items-start justify-between gap-4">
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                light
                  ? 'border-rose-200 bg-rose-50 text-rose-600'
                  : 'border-ember-500/30 bg-ember-500/10 text-ember-300'
              }`}
            >
              <TriangleAlert className="h-5 w-5" aria-hidden="true" />
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reset dialog"
              className={`rounded-lg border p-2 transition ${
                light
                  ? 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-800'
                  : 'border-white/10 text-bone-400 hover:border-white/20 hover:text-bone-100'
              }`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h2
            id="reset-demo-title"
            className={`mt-4 text-xl font-bold ${
              light
                ? 'tracking-tight text-slate-900'
                : 'font-display tracking-wide text-bone-50'
            }`}
          >
            Reset Demo Data?
          </h2>
          <p
            id="reset-demo-description"
            className={`mt-2 text-sm leading-relaxed ${
              light ? 'text-slate-600' : 'text-bone-300'
            }`}
          >
            The Ashen Codex will return to its original seeded state: three demo
            souls, their programs, form checks, recovery logs, and Soul
            transactions.
          </p>
          <p
            className={`mt-3 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
              light
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-crimson-500/25 bg-crimson-500/10 text-crimson-300'
            }`}
          >
            Any characters you created, reviews you approved, programs you built,
            or rewards you changed in this browser will be erased. This cannot be
            undone.
          </p>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              ref={cancelRef}
              type="button"
              onClick={onClose}
              className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition ${
                light
                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                  : 'border-white/10 bg-white/[0.03] text-bone-200 hover:border-white/20 hover:bg-white/[0.06] hover:text-bone-50'
              }`}
            >
              Keep My Data
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-crimson-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-crimson-600/25 transition hover:bg-crimson-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
