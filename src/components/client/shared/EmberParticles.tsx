import type { CSSProperties } from 'react'

interface EmberParticlesProps {
  count?: number
  accent?: string
  className?: string
}

export function EmberParticles({
  count = 10,
  accent,
  className = '',
}: EmberParticlesProps) {
  const styles: CSSProperties[] = Array.from({ length: count }, (_, index) => {
    const size = 2 + (index % 3)
    return {
      left: `${(index * 37 + 11) % 100}%`,
      bottom: `${4 + ((index * 23) % 38)}%`,
      width: size,
      height: size,
      ...(accent
        ? {
            background: `radial-gradient(circle, ${accent} 0%, ${accent}aa 42%, transparent 74%)`,
          }
        : {}),
      '--ember-delay': `-${((index * 13) % 70) / 10}s`,
      '--ember-duration': `${4.5 + (index % 5)}s`,
      '--ember-drift': `${((index % 5) - 2) * 18}px`,
      '--ember-rise': `${90 + ((index * 29) % 130)}px`,
    } as CSSProperties
  })

  return (
    <span
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {styles.map((style, index) => (
        <span key={index} className="ember-particle" style={style} />
      ))}
    </span>
  )
}
