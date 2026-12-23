import { Minus, Plus } from 'lucide-react'

interface NumberStepperProps {
  label: string
  value: number
  onChange: (value: number) => void
  step?: number
  min?: number
  max?: number
  suffix?: string
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  formatValue?: (value: number) => string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function NumberStepper({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
  max = 9999,
  suffix = '',
  size = 'md',
  disabled = false,
  formatValue,
}: NumberStepperProps) {
  const update = (direction: number) => {
    const next = clamp(Math.round((value + direction * step) * 100) / 100, min, max)
    onChange(next)
  }

  const buttonSize =
    size === 'lg'
      ? 'h-11 w-11 rounded-xl'
      : size === 'sm'
        ? 'h-7 w-7 rounded-md'
        : 'h-9 w-9 rounded-lg'
  const iconSize = size === 'lg' ? 'h-5 w-5' : size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'
  const valueSize =
    size === 'lg'
      ? 'min-w-[72px] text-base'
      : size === 'sm'
        ? 'min-w-[38px] text-xs'
        : 'min-w-[52px] text-sm'
  const display = formatValue ? formatValue(value) : `${value}${suffix}`

  return (
    <div className="inline-flex items-center gap-1" role="group" aria-label={label}>
      <button
        type="button"
        disabled={disabled || value <= min}
        onClick={() => update(-1)}
        aria-label={`Decrease ${label}`}
        className={`${buttonSize} inline-flex items-center justify-center border border-white/12 bg-white/[0.04] text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-35`}
      >
        <Minus className={iconSize} aria-hidden="true" />
      </button>
      <span
        className={`${valueSize} text-center font-mono font-semibold text-bone-50 tabular-nums`}
      >
        {display}
      </span>
      <button
        type="button"
        disabled={disabled || value >= max}
        onClick={() => update(1)}
        aria-label={`Increase ${label}`}
        className={`${buttonSize} inline-flex items-center justify-center border border-white/12 bg-white/[0.04] text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.08] disabled:cursor-not-allowed disabled:opacity-35`}
      >
        <Plus className={iconSize} aria-hidden="true" />
      </button>
    </div>
  )
}
