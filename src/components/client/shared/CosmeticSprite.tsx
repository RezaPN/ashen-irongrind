import { Crown, Flame, Shield, Swords, type LucideIcon } from 'lucide-react'
import type { Character, CosmeticItem } from '../../../types'
import { getEquippedCosmetic } from '../../../store/rewards'
import { Sprite } from '../../shared/Sprite'
import { EmberParticles } from './EmberParticles'

const GEAR_ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  blade: Swords,
  pauldrons: Shield,
  lantern: Flame,
}

interface CosmeticSpriteProps {
  character: Pick<Character, 'sprite' | 'equippedCosmetics'>
  cosmeticItems: readonly CosmeticItem[]
  size?: number
  alt?: string
  className?: string
  showParticles?: boolean
}

export function CosmeticSprite({
  character,
  cosmeticItems,
  size = 96,
  alt = 'Character sprite',
  className = '',
  showParticles = false,
}: CosmeticSpriteProps) {
  const robe = getEquippedCosmetic(character, 'robe', cosmeticItems)
  const gear = getEquippedCosmetic(character, 'gear', cosmeticItems)
  const effect = getEquippedCosmetic(character, 'effect', cosmeticItems)
  const accent = robe?.accent ?? effect?.accent ?? '#f26522'
  const GearIcon = gear ? GEAR_ICONS[gear.visualKey] ?? null : null
  const withParticles = showParticles || Boolean(effect)

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      {effect || robe ? (
        <span
          className="animate-ember-pulse pointer-events-none absolute -inset-2 rounded-full blur-xl"
          style={{
            background: `radial-gradient(circle, ${accent}55, transparent 68%)`,
          }}
          aria-hidden="true"
        />
      ) : null}

      <Sprite sprite={character.sprite} size={size} alt={alt} />

      {robe ? (
        <span
          className="pointer-events-none absolute -inset-1 rounded-2xl"
          style={{
            border: `1px solid ${robe.accent}77`,
            boxShadow: `inset 0 0 24px ${robe.accent}26, 0 0 26px -10px ${robe.accent}`,
          }}
          aria-hidden="true"
        />
      ) : null}

      {withParticles ? (
        <EmberParticles
          count={8}
          accent={effect?.accent ?? accent}
          className="-inset-2 z-10"
        />
      ) : null}

      {GearIcon && gear ? (
        <span
          className="absolute -right-1 -bottom-1 flex h-6 w-6 items-center justify-center rounded-lg border bg-ash-950 shadow-lg"
          style={{ borderColor: `${gear.accent}88`, color: gear.accent }}
          aria-hidden="true"
        >
          <GearIcon className="h-3.5 w-3.5" />
        </span>
      ) : null}
    </span>
  )
}
