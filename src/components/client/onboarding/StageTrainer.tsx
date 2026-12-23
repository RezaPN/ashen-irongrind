import {
  Check,
  Compass,
  Dumbbell,
  Flame,
  HeartHandshake,
  Sparkles,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import type { OnboardingDraft, Trainer, WorkoutType } from '../../../types'
import { getClassById, TRAINERS } from '../../../data/catalog'

const SPECIALTY_ICONS: Record<WorkoutType, LucideIcon> = {
  strength: Dumbbell,
  hypertrophy: Flame,
  endurance: Wind,
  mobility: Compass,
  hybrid: Sparkles,
}

interface StageTrainerProps {
  draft: OnboardingDraft
  showErrors: boolean
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void
}

function specialtyIcon(trainer: Trainer): LucideIcon {
  if (trainer.isLoneWanderer || !trainer.specialty) return Compass
  return SPECIALTY_ICONS[trainer.specialty]
}

export function StageTrainer({
  draft,
  showErrors,
  updateOnboardingDraft,
}: StageTrainerProps) {
  const selectedClass = draft.classId ? getClassById(draft.classId) : undefined
  const coaches = TRAINERS.filter((trainer) => !trainer.isLoneWanderer)
  const loneWanderer = TRAINERS.find((trainer) => trainer.isLoneWanderer)
  const recommendedLabel = selectedClass
    ? `RECOMMENDED FOR ${selectedClass.name.toUpperCase()}`
    : null

  return (
    <div className="space-y-4">
      {selectedClass ? (
        <div className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
          <Sparkles
            className="mt-0.5 h-4 w-4 shrink-0"
            style={{ color: selectedClass.accent }}
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-bone-400">
            Your oath,{' '}
            <span className="font-semibold text-bone-100">
              {selectedClass.oathTitle}
            </span>
            , is best matched with{' '}
            <span style={{ color: selectedClass.accent }} className="font-semibold">
              {TRAINERS.find((entry) => entry.id === selectedClass.recommendedTrainerId)?.name ??
                'a dedicated coach'}
            </span>
            . You may still bind any trainer — or walk alone.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-4 py-3 text-xs text-gold-200">
          Choose an oath in Stage 4 to reveal trainer recommendations. You can
          still pick any path below.
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-3">
        {coaches.map((trainer) => {
          const selected = draft.trainerId === trainer.id
          const isRecommended = Boolean(
            selectedClass && trainer.recommendedClasses.includes(selectedClass.id),
          )
          const Icon = specialtyIcon(trainer)
          const accent = trainer.accent

          const cardStyle = selected
            ? {
                borderColor: accent,
                backgroundColor: `${accent}16`,
                boxShadow: `0 0 0 1px ${accent}66, 0 20px 44px -26px ${accent}`,
              }
            : isRecommended
              ? {
                  borderColor: `${accent}99`,
                  backgroundColor: `${accent}0c`,
                  boxShadow: `0 0 0 1px ${accent}33, 0 16px 40px -28px ${accent}`,
                }
              : undefined

          return (
            <button
              key={trainer.id}
              type="button"
              aria-pressed={selected}
              onClick={() => updateOnboardingDraft({ trainerId: trainer.id })}
              style={cardStyle}
              className={`relative flex flex-col rounded-2xl border p-5 text-left transition ${
                selected || isRecommended
                  ? ''
                  : 'border-white/[0.07] bg-ash-950/45 hover:-translate-y-0.5 hover:border-white/15 hover:bg-white/[0.035]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    borderColor: `${accent}44`,
                    backgroundColor: `${accent}14`,
                    color: accent,
                  }}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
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

              {isRecommended && recommendedLabel ? (
                <span
                  className="mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[9px] font-bold tracking-[0.14em] text-ash-950 uppercase"
                  style={{ backgroundColor: accent }}
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {recommendedLabel}
                </span>
              ) : null}

              <div className={isRecommended ? 'mt-3' : 'mt-4'}>
                <p
                  className="text-[10px] font-semibold tracking-[0.2em] uppercase"
                  style={{ color: accent }}
                >
                  {trainer.title}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-bold tracking-wide text-bone-50">
                  {trainer.name}
                </h3>
                <p className="mt-1 text-xs font-medium text-bone-300">
                  {trainer.specialtyLabel}
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-bone-400">
                  {trainer.description}
                </p>
              </div>

              <p className="mt-3 border-l-2 pl-3 font-display text-xs leading-relaxed text-bone-300 italic" style={{ borderColor: `${accent}77` }}>
                {trainer.quote}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/[0.06] pt-3 text-[10px] text-bone-500">
                <span className="inline-flex items-center gap-1">
                  <HeartHandshake className="h-3 w-3" aria-hidden="true" />
                  {trainer.yearsExperience} yrs · {trainer.clientsCoached} athletes
                </span>
                <span
                  className="inline-flex items-center gap-1 font-semibold"
                  style={{ color: accent }}
                >
                  +{trainer.soulsBonusPercent}% Souls on {trainer.specialtyLabel.split(' ')[0]} work
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {loneWanderer ? (
        <button
          type="button"
          aria-pressed={draft.trainerId === loneWanderer.id}
          onClick={() => updateOnboardingDraft({ trainerId: loneWanderer.id })}
          className={`group relative flex w-full flex-col gap-4 rounded-2xl border border-dashed p-5 text-left transition sm:flex-row sm:items-center ${
            draft.trainerId === loneWanderer.id
              ? 'border-gold-300/80 bg-gold-400/[0.09] shadow-[0_0_0_1px_rgba(255,210,122,0.28),0_18px_42px_-26px_rgba(237,181,82,0.55)]'
              : 'border-white/15 bg-ash-950/35 hover:border-gold-300/45 hover:bg-white/[0.03]'
          }`}
        >
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border transition ${
              draft.trainerId === loneWanderer.id
                ? 'border-gold-300/50 bg-gold-400/15 text-gold-200'
                : 'border-white/10 bg-white/[0.03] text-bone-300 group-hover:text-gold-200'
            }`}
          >
            <Compass className="h-5 w-5" aria-hidden="true" />
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-xl font-bold tracking-wide text-bone-50">
                Walk Alone — Lone Wanderer
              </h3>
              <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-semibold tracking-[0.14em] text-bone-400 uppercase">
                Self-guided
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-bone-400">
              {loneWanderer.description}
            </p>
            <p className="mt-2 font-display text-xs text-bone-300 italic">
              {loneWanderer.quote}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
            <span className="text-[10px] font-semibold tracking-wide text-bone-500">
              No trainer bonus · 0% Souls uplift
            </span>
            {draft.trainerId === loneWanderer.id ? (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold-300 text-ash-950">
                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
              </span>
            ) : null}
          </div>
        </button>
      ) : null}

      {showErrors && !draft.trainerId ? (
        <p
          className="rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-3 py-2 text-xs text-crimson-300"
          role="alert"
        >
          Choose a trainer to guide your oath, or select Walk Alone — Lone
          Wanderer to proceed without one.
        </p>
      ) : null}
    </div>
  )
}
