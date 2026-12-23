import { create } from 'zustand'
import { createId } from '../utils/id'

export type ToastTone = 'success' | 'info' | 'warning' | 'error' | 'pr'

export interface ToastItem {
  id: string
  tone: ToastTone
  title: string
  message?: string
  duration: number
}

interface ToastState {
  toasts: ToastItem[]
  pushToast: (toast: {
    tone: ToastTone
    title: string
    message?: string
    duration?: number
  }) => string
  dismissToast: (id: string) => void
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  pushToast: (toast) => {
    const id = createId('TOAST')
    const duration = toast.duration ?? (toast.tone === 'pr' ? 6500 : 4500)
    set((state) => ({
      toasts: [...state.toasts.slice(-3), { id, duration, ...toast }],
    }))
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        get().dismissToast(id)
      }, duration)
    }
    return id
  },
  dismissToast: (id) => {
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }))
  },
}))

export function pushToast(toast: {
  tone: ToastTone
  title: string
  message?: string
  duration?: number
}): string {
  return useToastStore.getState().pushToast(toast)
}
