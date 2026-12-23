import {
  Apple,
  Flame,
  Moon,
  Mountain,
  Shield,
  Swords,
  type LucideIcon,
} from 'lucide-react'
import type { EchoTone, RelicCategory, Relic } from '../../../types'

export const RELIC_CATEGORY_ICONS: Record<RelicCategory, LucideIcon> = {
  strength: Swords,
  consistency: Flame,
  volume: Mountain,
  recovery: Moon,
  nutrition: Apple,
  colossus: Shield,
}

export const RELIC_TIER_CLASSES: Record<Relic['tier'], string> = {
  bronze: 'border-amber-600/45 bg-amber-700/15 text-amber-200',
  silver: 'border-bone-300/40 bg-bone-300/10 text-bone-100',
  gold: 'border-gold-400/45 bg-gold-400/12 text-gold-200',
}

export const ECHO_TONE_CLASSES: Record<EchoTone, string> = {
  pr: 'border-ember-400/35 bg-ember-500/[0.08] text-ember-200',
  milestone: 'border-gold-400/30 bg-gold-400/[0.07] text-gold-200',
  recovery: 'border-tide-400/30 bg-tide-400/[0.07] text-tide-300',
  nutrition: 'border-tide-400/30 bg-tide-400/[0.07] text-tide-300',
  colossus: 'border-hex-400/35 bg-hex-500/[0.12] text-hex-300',
  oath: 'border-white/12 bg-white/[0.03] text-bone-200',
  warning: 'border-crimson-500/35 bg-crimson-500/[0.08] text-crimson-300',
}
