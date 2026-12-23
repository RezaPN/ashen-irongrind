import { Flame, HeartPulse, Shield, Sparkles, UserRound } from 'lucide-react'
import type { AttributeKey, OnboardingDraft } from '../../../types'
import { getClassById, getTierById, getTrainerById } from '../../../data/catalog'
import { Sprite } from '../../shared/Sprite'

const ATTRIBUTE_KEYS: AttributeKey[] = ['STR', 'END', 'AGI', 'GRIP', 'POSTURE']

interface CharacterPreviewProps {
  draft: OnboardingDraft
}

export function CharacterPreview({ draft }: CharacterPreviewProps) {
  const characterClass = draft.classId ? getClassById(draft.classId) : undefined
  const tier = draft.tierId ? getTierById(draft.tierId) : undefined
  const trainer = draft.trainerId ? getTrainerById(draft.trainerId) : undefined
  const accent = characterClass?.accent ?? '#f26522'
  const displayName = draft.characterName.trim() || 'Unnamed Vessel'
  const hasSprite =
    draft.sprite.kind === 'custom' || Boolean(draft.sprite.presetId)

  const readyCount = [
    draft.accountEmail.trim().length > 0,
    draft.characterName.trim().length >= 2 && hasSprite,
    Boolean(tier),
    Boolean(characterClass),
    Boolean(trainer),
  ].filter(Boolean).length

  return (
    <aside className="lg:sticky lg:top-24">
      <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-ash-900/85 shadow-panel">
        <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.22em] text-bone-400 uppercase">
            <span
              className="h-1.5 w-1.5 animate-ember-pulse rounded-full"
              style={{ backgroundColor: accent }}
            />
            Live Preview
          </span>
          <span className="font-mono text-[10px] text-bone-500">
            {readyCount}/5 bound
          </span>
        </div>

        <div className="relative overflow-hidden px-5 pt-5 pb-4">
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-60"
            style={{
              background: `radial-gradient(60% 100% at 50% 0%, ${accent}2e, transparent 72%)`,
            }}
          />

          <div className="relative flex justify-center">
            <div
              className="relative flex h-36 w-36 items-center justify-center rounded-2xl border bg-ash-950/75"
              style={{
                borderColor: `${accent}55`,
                boxShadow: `0 0 46px -14px ${accent}`,
              }}
            >
              <div
                className="pointer-events-none absolute inset-2 rounded-xl border border-dashed opacity-40"
                style={{ borderColor: accent }}
                aria-hidden="true"
              />
              <Sprite
                sprite={draft.sprite}
                size={104}
                alt={`${displayName} preview`}
              />
            </div>
          </div>

          <div className="relative mt-4 text-center">
            <p className="text-[10px] font-semibold tracking-[0.22em] text-bone-500 uppercase">
              {characterClass ? characterClass.oathTitle : 'Oath Unsworn'}
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50">
              {displayName}
            </h3>
            <p className="mt-1 text-xs text-bone-500">
              {characterClass
                ? characterClass.tagline
                : 'A soul waiting for its fire.'}
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-white/[0.06] px-5 py-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-bone-500">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Class
            </span>
            <span
              className="font-semibold"
              style={{ color: characterClass ? accent : undefined }}
            >
              {characterClass ? characterClass.name : 'Unsworn'}
              {characterClass ? ` · ${characterClass.focusLabel}` : ''}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-bone-500">
              <HeartPulse className="h-3.5 w-3.5" aria-hidden="true" />
              Vitality
            </span>
            <span className="font-semibold text-bone-100">
              {tier ? `${tier.hpMax} Max HP` : '—'}
              {tier ? ` · ${tier.sessionsPerWeek}× / week` : ''}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 text-bone-500">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              Guide
            </span>
            <span className="text-right font-semibold text-bone-100">
              {trainer
                ? trainer.isLoneWanderer
                  ? 'Lone Wanderer'
                  : trainer.name
                : 'Unchosen'}
            </span>
          </div>

          <div
            className="rounded-xl border px-3 py-2.5"
            style={{
              borderColor: `${accent}33`,
              backgroundColor: `${accent}12`,
            }}
          >
            <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.18em] text-bone-400 uppercase">
              <Sparkles className="h-3 w-3" style={{ color: accent }} aria-hidden="true" />
              Souls Affinity
            </p>
            <p className="mt-1 text-xs leading-relaxed text-bone-200">
              {characterClass
                ? characterClass.affinity.summary
                : 'Swear an oath in Stage 4 to claim +25% Souls on aligned training.'}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-1.5">
            {ATTRIBUTE_KEYS.map((key) => (
              <div
                key={key}
                className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-1 py-1.5 text-center"
              >
                <p className="text-[8px] font-semibold tracking-widest text-bone-500">
                  {key}
                </p>
                <p className="mt-0.5 font-mono text-sm font-semibold text-bone-100">
                  {characterClass ? characterClass.startingAttributes[key] : '–'}
                </p>
              </div>
            ))}
          </div>

          {tier ? (
            <div>
              <div className="flex items-center justify-between text-[10px] text-bone-500">
                <span>HP at awakening</span>
                <span className="font-mono text-bone-300">
                  {tier.hpMax}/{tier.hpMax}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: '100%',
                    background: `linear-gradient(90deg, ${accent}, #ffd27a)`,
                  }}
                />
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-2 border-t border-white/[0.06] bg-ash-950/40 px-5 py-3 text-[11px] text-bone-500">
          <Flame className="h-3.5 w-3.5 text-ember-400" aria-hidden="true" />
          First Awakening bonus: <span className="font-semibold text-gold-300">+100 Souls</span>
        </div>
      </div>
    </aside>
  )
}
