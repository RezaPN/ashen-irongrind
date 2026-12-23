import {
  CheckCircle2,
  CircleAlert,
  Flame,
  Info,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useToastStore, type ToastTone } from '../../store/toastStore'

const DARK_TONES: Record<ToastTone, { container: string; iconClass: string; title: string; message: string }> = {
  success: {
    container: 'border-tide-400/35 bg-ash-850/95',
    iconClass: 'text-tide-300',
    title: 'text-bone-50',
    message: 'text-bone-400',
  },
  info: {
    container: 'border-white/15 bg-ash-850/95',
    iconClass: 'text-bone-200',
    title: 'text-bone-50',
    message: 'text-bone-400',
  },
  warning: {
    container: 'border-gold-400/35 bg-ash-850/95',
    iconClass: 'text-gold-300',
    title: 'text-bone-50',
    message: 'text-bone-400',
  },
  error: {
    container: 'border-crimson-500/40 bg-ash-850/95',
    iconClass: 'text-crimson-300',
    title: 'text-bone-50',
    message: 'text-bone-400',
  },
  pr: {
    container: 'border-ember-400/50 bg-ash-850/95 shadow-[0_0_36px_-10px_rgba(242,101,34,0.7)]',
    iconClass: 'text-ember-300',
    title: 'text-bone-50',
    message: 'text-bone-400',
  },
}

const LIGHT_TONES: Record<ToastTone, { container: string; iconClass: string; title: string; message: string }> = {
  success: {
    container: 'border-teal-200 bg-white',
    iconClass: 'text-teal-600',
    title: 'text-slate-900',
    message: 'text-slate-500',
  },
  info: {
    container: 'border-slate-200 bg-white',
    iconClass: 'text-slate-500',
    title: 'text-slate-900',
    message: 'text-slate-500',
  },
  warning: {
    container: 'border-amber-200 bg-white',
    iconClass: 'text-amber-600',
    title: 'text-slate-900',
    message: 'text-slate-500',
  },
  error: {
    container: 'border-rose-200 bg-white',
    iconClass: 'text-rose-600',
    title: 'text-slate-900',
    message: 'text-slate-500',
  },
  pr: {
    container: 'border-amber-300 bg-white',
    iconClass: 'text-amber-600',
    title: 'text-slate-900',
    message: 'text-slate-500',
  },
}

const TONE_ICONS: Record<ToastTone, LucideIcon> = {
  success: CheckCircle2,
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
  pr: Flame,
}

interface ToastHostProps {
  theme?: 'dark' | 'light'
}

export function ToastHost({ theme = 'dark' }: ToastHostProps) {
  const toasts = useToastStore((state) => state.toasts)
  const dismissToast = useToastStore((state) => state.dismissToast)

  if (toasts.length === 0) return null

  const light = theme === 'light'
  const tones = light ? LIGHT_TONES : DARK_TONES

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[380px]"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const meta = tones[toast.tone]
        const Icon = TONE_ICONS[toast.tone]
        return (
          <div
            key={toast.id}
            role="status"
            className={`animate-rise-in pointer-events-auto flex w-full items-start gap-3 rounded-xl border px-4 py-3 shadow-xl shadow-slate-900/10 backdrop-blur ${meta.container}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${meta.iconClass}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${meta.title}`}>{toast.title}</p>
              {toast.message ? (
                <p className={`mt-0.5 text-xs leading-relaxed ${meta.message}`}>
                  {toast.message}
                </p>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className={`rounded-md p-1 transition ${
                light
                  ? 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                  : 'text-bone-500 hover:bg-white/[0.06] hover:text-bone-100'
              }`}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
