import { useMemo } from 'react'
import type { SpriteConfig, SpritePreset } from '../../types'
import { DEFAULT_SPRITE_PRESET_ID, getSpritePreset } from '../../data/sprites'

interface SpriteProps {
  sprite: SpriteConfig
  size?: number
  className?: string
  alt?: string
}

interface PixelRun {
  x: number
  y: number
  width: number
  fill: string
}

interface PresetGeometry {
  width: number
  height: number
  runs: PixelRun[]
}

function buildGeometry(preset: SpritePreset): PresetGeometry {
  const height = preset.map.length
  const width = preset.map.reduce((max, row) => Math.max(max, row.length), 0)
  const runs: PixelRun[] = []

  preset.map.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const symbol = row[x]
      if (!symbol || symbol === '.') {
        x += 1
        continue
      }

      let runLength = 1
      while (x + runLength < row.length && row[x + runLength] === symbol) {
        runLength += 1
      }

      const fill = preset.palette[symbol]
      if (fill) {
        runs.push({ x, y, width: runLength, fill })
      }
      x += runLength
    }
  })

  return { width, height, runs }
}

export function Sprite({
  sprite,
  size = 96,
  className = '',
  alt = 'Character sprite',
}: SpriteProps) {
  const preset =
    sprite.kind === 'preset'
      ? (getSpritePreset(sprite.presetId) ??
        getSpritePreset(DEFAULT_SPRITE_PRESET_ID))
      : undefined

  const geometry = useMemo(() => (preset ? buildGeometry(preset) : null), [preset])

  if (sprite.kind === 'custom') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
        style={{ width: size, height: size }}
      >
        <img
          src={sprite.dataUrl}
          alt={alt}
          draggable={false}
          className="pixelated h-full w-full object-contain select-none"
          style={{ imageRendering: 'pixelated' }}
        />
      </span>
    )
  }

  if (!geometry) return null

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        role="img"
        aria-label={alt}
        shapeRendering="crispEdges"
        className="pixelated h-full w-full select-none"
        style={{ imageRendering: 'pixelated' }}
      >
        <title>{alt}</title>
        {geometry.runs.map((run, index) => (
          <rect
            key={index}
            x={run.x}
            y={run.y}
            width={run.width}
            height={1}
            fill={run.fill}
          />
        ))}
      </svg>
    </span>
  )
}
