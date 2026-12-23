import { useState } from 'react'
import { ArrowLeftRight, Flame, RotateCcw } from 'lucide-react'
import { useWorldStore } from '../../store/worldStore'
import { ResetDemoModal } from './ResetDemoModal'

export function TopBar() {
  const role = useWorldStore((state) => state.role)
  const switchRole = useWorldStore((state) => state.switchRole)
  const goToGate = useWorldStore((state) => state.goToGate)
  const [resetOpen, setResetOpen] = useState(false)

  const light = role === 'coach'

  const headerClassName = light
    ? 'sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 text-slate-900 backdrop-blur-xl'
    : 'sticky top-0 z-40 border-b border-white/[0.06] bg-ash-950/80 text-bone-100 backdrop-blur-xl'

  const brandButtonClassName = light
    ? 'group flex items-center gap-3 rounded-xl px-1 py-1 text-left transition hover:opacity-80'
    : 'group flex items-center gap-3 rounded-xl px-1 py-1 text-left transition hover:opacity-90'

  const switchButtonClassName = light
    ? 'inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-950'
    : 'inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-bone-200 transition hover:border-ember-400/40 hover:bg-white/[0.07] hover:text-bone-50'

  const resetButtonClassName = light
    ? 'inline-flex items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-xs font-semibold text-slate-500 transition hover:border-slate-200 hover:bg-slate-50 hover:text-slate-800'
    : 'inline-flex items-center gap-2 rounded-lg border border-transparent px-2.5 py-2 text-xs font-semibold text-bone-400 transition hover:border-white/10 hover:bg-white/[0.04] hover:text-bone-100'

  return (
    <>
      <header className={headerClassName}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6">
          <button
            type="button"
            className={brandButtonClassName}
            onClick={() => {
              if (role === 'coach') {
                switchRole()
              } else {
                goToGate()
              }
            }}
            aria-label={
              role === 'coach'
                ? 'ASHEN — return to client portal'
                : 'ASHEN — return to Bonfire Gate'
            }
          >
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                light
                  ? 'border-amber-200 bg-amber-50 text-amber-600'
                  : 'border-ember-500/30 bg-ember-500/10 text-ember-400 shadow-[0_0_24px_-6px_rgba(242,101,34,0.6)]'
              }`}
            >
              <Flame className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span
                className={`font-bold ${
                  light
                    ? 'font-sans text-base tracking-[0.2em] text-slate-900'
                    : 'font-display text-lg tracking-[0.26em] text-bone-50'
                }`}
              >
                ASHEN
              </span>
              <span
                className={`mt-1 hidden text-[9px] font-semibold tracking-[0.28em] uppercase sm:inline ${
                  light ? 'text-slate-500' : 'text-bone-500'
                }`}
              >
                {role === 'coach' ? 'Coach Console' : 'The Ashen Realm'}
              </span>
            </span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className={resetButtonClassName}
              aria-label="Reset Demo Data"
              title="Reset Demo Data"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">Reset Demo Data</span>
            </button>

            <button
              type="button"
              onClick={switchRole}
              className={switchButtonClassName}
              aria-label={
                role === 'coach' ? 'Switch to Client View' : 'Switch to Coach Console'
              }
            >
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">
                {role === 'coach' ? 'Switch to Client View' : 'Switch to Coach Console'}
              </span>
              <span className="sm:hidden">
                {role === 'coach' ? 'Client View' : 'Coach Console'}
              </span>
            </button>
          </div>
        </div>
      </header>
      <ResetDemoModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        theme={light ? 'light' : 'dark'}
      />
    </>
  )
}
