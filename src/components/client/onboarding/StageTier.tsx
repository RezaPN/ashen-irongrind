import { CalendarDays, Check, Crown, Flame, HeartPulse, Sprout, Swords, type LucideIcon } from 'lucide-react'
import type { ExperienceTier, OnboardingDraft } from '../../../types'
import { TIERS } from '../../../data/catalog'

const TIER_ICONS: Record<ExperienceTier['icon'], LucideIcon> = {
  sprout: Sprout,
  flame: Flame,
  swords: Swords,
  crown: Crown,
}

interface StageTierProps {
  draft: OnboardingDraft
  showErrors: boolean
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void
}

export function StageTier({
  draft,
  showErrors,
  updateOnboardingDraft,
}: StageTierProps) {
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {TIERS.map((tier) => {
          const selected = draft.tierId === tier.id
          const Icon = TIER_ICONS[tier.icon]
          return (
            <button
              key={tier.id}
              type="button"
              aria-pressed={selected}
              onClick={() => updateOnboardingDraft({ tierId: tier.id })}
              className={`group relative flex flex-col rounded-2xl border p-5 text-left transition ${
                selected
                  ? 'border-ember-400/70 bg-ember-500/[0.08] shadow-[0_0_0_1px_rgba(255,139,61,0.35),0_18px_42px_-24px_rgba(242,101,34,0.85)]'
                  : 'border-white/[0.07] bg-ash-950/45 hover:border-white/15 hover:bg-white/[0.035]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                    selected
                      ? 'border-ember-400/40 bg-ember-500/15 text-ember-300'
                      : 'border-white/[0.08] bg-white/[0.03] text-bone-300 group-hover:text-bone-100'
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
                    {tier.experienceRange}
                  </span>
                  {selected ? (
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ember-500 text-ash-950">
                      <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-4">
                <h3 className="font-display text-xl font-bold tracking-wide text-bone-50">
                  {tier.name}
                </h3>
                <p className="mt-0.5 text-[10px] font-semibold tracking-[0.2em] text-ember-300/90 uppercase">
                  {tier.subtitle}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-bone-400">
                  {tier.description}
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.16em] text-bone-500 uppercase">
                    <HeartPulse className="h-3 w-3 text-crimson-300" aria-hidden="true" />
                    Max HP
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-bone-50">
                    {tier.hpMax} HP
                  </p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-2">
                  <p className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.16em] text-bone-500 uppercase">
                    <CalendarDays className="h-3 w-3 text-gold-300" aria-hidden="true" />
                    Frequency
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-bone-50">
                    {tier.sessionsPerWeek}× / week
                  </p>
                </div>
              </div>

              <ul className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-3">
                {tier.perks.map((perk) => (
                  <li key={perk} className="flex items-center gap-2 text-[11px] text-bone-400">
                    <span
                      className={`h-1 w-1 rounded-full ${selected ? 'bg-ember-400' : 'bg-bone-600'}`}
                      aria-hidden="true"
                    />
                    {perk}
                  </li>
                ))}
              </ul>
            </button>
          )
        })}
      </div>

      {showErrors && !draft.tierId ? (
        <p className="mt-3 rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-3 py-2 text-xs text-crimson-300" role="alert">
          Choose the experience tier that matches where you stand today. You can
          change it later.
        </p>
      ) : null}
    </div>
  )
}
