import { Anvil, Check, Flame, Sparkles, Wind, type LucideIcon } from 'lucide-react'
import type { CharacterClass, OnboardingDraft } from '../../../types'
import { CLASSES } from '../../../data/catalog'
import { Sprite } from '../../shared/Sprite'

const CLASS_ICONS: Record<CharacterClass['icon'], LucideIcon> = {
  anvil: Anvil,
  flame: Flame,
  wind: Wind,
}

interface StageClassProps {
  draft: OnboardingDraft
  showErrors: boolean
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void
}

export function StageClass({
  draft,
  showErrors,
  updateOnboardingDraft,
}: StageClassProps) {
  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-3">
        {CLASSES.map((characterClass) => {
          const selected = draft.classId === characterClass.id
          const Icon = CLASS_ICONS[characterClass.icon]
          const accent = characterClass.accent
          return (
            <button
              key={characterClass.id}
              type="button"
              aria-pressed={selected}
              onClick={() => updateOnboardingDraft({ classId: characterClass.id })}
              style={
                selected
                  ? {
                      borderColor: accent,
                      backgroundColor: `${accent}14`,
                      boxShadow: `0 0 0 1px ${accent}66, 0 20px 44px -26px ${accent}`,
                    }
                  : undefined
              }
              className={`group relative flex flex-col overflow-hidden rounded-2xl border p-5 text-left transition ${
                selected
                  ? ''
                  : 'border-white/[0.07] bg-ash-950/45 hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.035]'
              }`}
            >
              <span
                className="pointer-events-none absolute inset-x-0 top-0 h-24 opacity-60"
                style={{
                  background: `radial-gradient(70% 100% at 50% 0%, ${accent}24, transparent 76%)`,
                }}
                aria-hidden="true"
              />

              <div className="relative flex items-start justify-between gap-3">
                <div
                  className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-xl border bg-ash-950/75"
                  style={{
                    borderColor: `${accent}55`,
                    boxShadow: `0 0 30px -14px ${accent}`,
                  }}
                >
                  <Sprite
                    sprite={{ kind: 'preset', presetId: characterClass.spritePresetId }}
                    size={56}
                    alt={`${characterClass.name} class sprite`}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg border"
                    style={{
                      borderColor: `${accent}40`,
                      backgroundColor: `${accent}14`,
                      color: accent,
                    }}
                    title={`${characterClass.focusLabel} class`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {selected ? (
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-ash-950"
                      style={{ backgroundColor: accent }}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="relative mt-4">
                <p
                  className="text-[10px] font-semibold tracking-[0.2em] uppercase"
                  style={{ color: accent }}
                >
                  {characterClass.oathTitle}
                </p>
                <h3 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-bone-50">
                  {characterClass.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-bone-300">
                  {characterClass.tagline}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-bone-400">
                  {characterClass.description}
                </p>
              </div>

              <div
                className="relative mt-4 rounded-xl border px-3 py-3"
                style={{
                  borderColor: `${accent}33`,
                  backgroundColor: `${accent}0f`,
                }}
              >
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-bone-300 uppercase">
                  <Sparkles className="h-3 w-3" style={{ color: accent }} aria-hidden="true" />
                  Souls Affinity
                </p>
                <p
                  className="mt-1 font-display text-lg font-bold"
                  style={{ color: accent }}
                >
                  +{characterClass.affinity.bonusPercent}% · {characterClass.affinity.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-bone-400">
                  {characterClass.affinity.summary}
                </p>
              </div>

              <p className="relative mt-4 text-[10px] tracking-wide text-bone-500">
                Focus: {characterClass.focusLabel}
              </p>
            </button>
          )
        })}
      </div>

      {showErrors && !draft.classId ? (
        <p
          className="mt-3 rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-3 py-2 text-xs text-crimson-300"
          role="alert"
        >
          Swear an oath to claim your class, affinity, and starting attributes.
        </p>
      ) : null}
    </div>
  )
}
