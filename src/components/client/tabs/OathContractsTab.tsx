import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  PlayCircle,
  ScrollText,
  Sparkles,
  Swords,
  Timer,
  TrendingUp,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { useWorldStore } from '../../../store/worldStore'
import { getSafeVideoLink } from '../../../utils/video'
import { formatSetSummary, getExerciseRamp } from '../dashboard/format'
import { useActiveCharacter } from '../shared/useActiveCharacter'
import { VideoEmbedPreview } from '../shared/VideoEmbedPreview'
import { getSessionContractStatus } from '../shared/sessionStatus'
import type { ClientTabId } from './types'

interface OathContractsTabProps {
  onEnterBattle: (sessionId: string) => void
  onNavigate: (tab: ClientTabId) => void
}

export function OathContractsTab({
  onEnterBattle,
  onNavigate,
}: OathContractsTabProps) {
  const ctx = useActiveCharacter()
  const workoutPrograms = useWorldStore((state) => state.workoutPrograms)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [openGuideId, setOpenGuideId] = useState<string | null>(null)

  if (!ctx) return null
  const { character, trainer, accent } = ctx
  const program =
    workoutPrograms.find((entry) => entry.id === character.programId) ??
    workoutPrograms.find((entry) => entry.characterId === character.id) ??
    null

  if (!program) {
    return (
      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-6 shadow-panel">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: `${accent}44`,
                backgroundColor: `${accent}12`,
                color: accent,
              }}
            >
              <Dumbbell className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-bone-50">
                No Oath Contracts Forged Yet
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-bone-400">
                Your trainer has not assigned a weekly program to {character.name}.
                Until a contract is forged, keep the flame alive through independent
                Wandering Grind sessions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('grind')}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 to-gold-400 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-gold-200 hover:to-gold-300"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Enter Wandering Grind
          </button>
        </div>
      </section>
    )
  }

  const activeSession =
    program.sessions.find((session) => session.id === selectedSessionId) ??
    program.sessions[0]
  const activeStatus = activeSession
    ? getSessionContractStatus(
        workoutSubmissions,
        character.id,
        activeSession.id,
      )
    : null
  const activeSubmission = activeStatus?.submission ?? null
  const reviewLink = getSafeVideoLink(activeSubmission?.evidenceVideoUrl)
  const canEnterBattle = Boolean(
    activeSession && activeStatus?.status !== 'AWAITING JUDGMENT',
  )

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70"
          style={{
            background: `radial-gradient(60% 100% at 15% 0%, ${accent}22, transparent 72%)`,
          }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: `${accent}44`,
                backgroundColor: `${accent}12`,
                color: accent,
              }}
            >
              <Swords className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p
                className="text-[10px] font-bold tracking-[0.2em] uppercase"
                style={{ color: accent }}
              >
                Oath Contracts · Trainer-Assigned Program
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                {program.title}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                {program.description}
              </p>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-bone-500">
                <span className="inline-flex items-center gap-1.5">
                  <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {trainer
                    ? trainer.isLoneWanderer
                      ? 'Lone Wanderer — self-guided'
                      : `${trainer.name} · ${trainer.title}`
                    : 'No trainer'}
                </span>
                <span>·</span>
                <span>{program.weeks} week block</span>
                <span>·</span>
                <span>{program.sessionsPerWeek}× per week</span>
              </p>
            </div>
          </div>
          <span className="rounded-full border border-ember-500/25 bg-ember-500/[0.08] px-3 py-1.5 text-[11px] font-semibold text-ember-200">
            UNFINISHED → AWAITING JUDGMENT → FORGED / VERIFIED
          </span>
        </div>

        <div className="relative mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {program.sessions.map((session) => {
            const info = getSessionContractStatus(
              workoutSubmissions,
              character.id,
              session.id,
            )
            const isSelected = session.id === activeSession?.id
            return (
              <button
                key={session.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedSessionId(session.id)
                  setOpenGuideId(null)
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  isSelected
                    ? 'border-ember-400/60 bg-ember-500/[0.08] shadow-[0_0_0_1px_rgba(255,139,61,0.22)]'
                    : 'border-white/[0.07] bg-ash-950/35 hover:border-white/15 hover:bg-white/[0.035]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[9px] font-bold tracking-[0.18em] uppercase ${
                      isSelected ? 'text-ember-300' : 'text-bone-500'
                    }`}
                  >
                    {session.dayLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase ${info.badgeClassName}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${info.dotClassName}`}
                      aria-hidden="true"
                    />
                    {info.status}
                  </span>
                </div>
                <p className="mt-1.5 text-sm leading-snug font-semibold text-bone-50">
                  {session.title}
                </p>
                <p className="mt-1 text-[10px] text-bone-500">
                  {session.focus} · ~{session.estimatedMinutes} min ·{' '}
                  {session.soulsReward} base Souls
                </p>
              </button>
            )
          })}
        </div>
      </section>

      {activeSession && activeStatus ? (
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase">
                {activeSession.dayLabel} · {activeSession.focus}
              </p>
              <h3 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50">
                {activeSession.title}
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase ${activeStatus.badgeClassName}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${activeStatus.dotClassName}`}
                    aria-hidden="true"
                  />
                  {activeStatus.status}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-ash-950/40 px-2.5 py-1.5 text-[10px] font-semibold text-bone-300">
                  <Clock className="h-3 w-3 text-bone-500" aria-hidden="true" />
                  ~{activeSession.estimatedMinutes} min
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-ember-500/20 bg-ember-500/[0.07] px-2.5 py-1.5 text-[10px] font-semibold text-ember-200">
                  <Flame className="h-3 w-3" aria-hidden="true" />
                  {activeSession.soulsReward} base Souls
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={!canEnterBattle}
              onClick={() => onEnterBattle(activeSession.id)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 shadow-ember transition hover:from-ember-400 hover:to-ember-500 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              {canEnterBattle ? (
                <>
                  <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  {activeStatus.status === 'NEEDS REVISION'
                    ? 'Re-enter Battle Mode'
                    : activeStatus.status === 'FORGED / VERIFIED'
                      ? 'Train Again in Battle Mode'
                      : 'Enter Battle Mode'}
                </>
              ) : (
                <>
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  Awaiting Judgment
                </>
              )}
            </button>
          </div>

          {activeSubmission ? (
            <div
              className={`mt-4 rounded-xl border px-4 py-3.5 ${
                activeSubmission.status === 'approved'
                  ? 'border-tide-400/25 bg-tide-400/[0.05]'
                  : activeSubmission.status === 'rejected'
                    ? 'border-crimson-500/30 bg-crimson-500/[0.07]'
                    : 'border-gold-400/25 bg-gold-400/[0.06]'
              }`}
            >
              {activeSubmission.status === 'pending' ? (
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold tracking-wide text-gold-200 uppercase">
                      Awaiting Judgment
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-bone-400">
                      Sent for trainer review. No Souls or approval XP are granted
                      until it is forged or verified. Your PRs from the logged
                      session are already recorded.
                    </p>
                    {reviewLink ? (
                      <a
                        href={reviewLink.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-ember-300 underline decoration-ember-500/40 underline-offset-4 hover:text-ember-200"
                      >
                        Open submitted evidence video
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {activeSubmission.status === 'approved' && activeSubmission.trainerFeedback ? (
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-tide-300" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold tracking-wide text-tide-300 uppercase">
                        Forged / Verified — Trainer Feedback
                      </p>
                      {activeSubmission.approvedSouls != null ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-400/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-gold-200">
                          <Flame className="h-3 w-3" aria-hidden="true" />
                          +{activeSubmission.approvedSouls} Souls awarded
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-bone-100 italic">
                      “{activeSubmission.trainerFeedback.comment}”
                    </p>
                    <p className="mt-1.5 text-[11px] text-bone-500">
                      {activeSubmission.trainerFeedback.trainerName} · reviewed{' '}
                      {new Date(activeSubmission.trainerFeedback.reviewedAt).toLocaleDateString('en', {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </p>
                  </div>
                </div>
              ) : null}

              {activeSubmission.status === 'rejected' ? (
                <div className="flex items-start gap-3">
                  <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-crimson-300" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-bold tracking-wide text-crimson-300 uppercase">
                      Needs Revision — Trainer Feedback
                    </p>
                    {activeSubmission.rejectionReason ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-bone-100">
                        “{activeSubmission.rejectionReason}”
                      </p>
                    ) : null}
                    {activeSubmission.trainerFeedback ? (
                      <>
                        <p className="mt-2 text-sm leading-relaxed text-bone-200 italic">
                          “{activeSubmission.trainerFeedback.comment}”
                        </p>
                        <p className="mt-1.5 text-[11px] text-bone-500">
                          {activeSubmission.trainerFeedback.trainerName}
                        </p>
                      </>
                    ) : null}
                    <p className="mt-2 text-xs leading-relaxed text-bone-400">
                      Re-enter Battle Mode when ready, address the feedback, and
                      resubmit for judgment. No Souls were granted for this attempt.
                    </p>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-2.5 text-xs text-bone-400">
              <ScrollText className="h-4 w-4 text-bone-500" aria-hidden="true" />
              Unfinished — no battle has been logged for this contract yet.
            </div>
          )}

          <div className="mt-5 space-y-3">
            {activeSession.exercises.map((exercise) => {
              const codexEntry = exerciseCodex.find(
                (entry) => entry.id === exercise.exerciseId,
              )
              const ramp = getExerciseRamp(exercise)
              const maxWeight = Math.max(...ramp.map((entry) => entry.weightKg), 1)
              const guideOpen = openGuideId === exercise.id
              const hasGuide = Boolean(codexEntry?.videoUrl)

              return (
                <article
                  key={exercise.id}
                  className="rounded-xl border border-white/[0.06] bg-ash-950/35 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-display text-lg font-bold tracking-wide text-bone-50">
                        {exercise.name}
                      </h4>
                      {codexEntry ? (
                        <p className="mt-0.5 text-[11px] text-bone-500">
                          {codexEntry.loreName} · {codexEntry.primaryMuscle} ·{' '}
                          {codexEntry.category}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-bone-500">
                        {exercise.sets.length} sets
                      </span>
                      {hasGuide ? (
                        <button
                          type="button"
                          aria-expanded={guideOpen}
                          onClick={() => setOpenGuideId(guideOpen ? null : exercise.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-semibold text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.08]"
                        >
                          <PlayCircle className="h-3.5 w-3.5 text-ember-300" aria-hidden="true" />
                          {guideOpen ? 'Hide Form Guide' : 'Watch Form Guide'}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {guideOpen && codexEntry?.videoUrl ? (
                    <div className="mt-3 max-w-xl">
                      <VideoEmbedPreview
                        url={codexEntry.videoUrl}
                        title={`${exercise.name} form guide`}
                      />
                    </div>
                  ) : null}

                  {ramp.length > 0 ? (
                    <div className="mt-3 rounded-xl border border-ember-500/20 bg-ember-500/[0.05] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-ember-300 uppercase">
                          <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                          Progressive Warm-up Ramp
                        </span>
                        <span className="font-mono text-xs font-semibold text-gold-200">
                          {ramp.map((entry) => entry.weightKg).join(' → ')} kg
                        </span>
                      </div>
                      <div className="mt-3 flex items-end gap-1.5 sm:gap-2">
                        {ramp.map((entry) => {
                          const height = Math.max(
                            26,
                            Math.round((entry.weightKg / maxWeight) * 66),
                          )
                          return (
                            <div
                              key={entry.set.id}
                              className="flex min-w-0 flex-1 flex-col items-center gap-1"
                            >
                              <span
                                className={`font-mono text-[10px] ${
                                  entry.isTopSet ? 'font-semibold text-ember-200' : 'text-bone-300'
                                }`}
                              >
                                {entry.weightKg} kg
                              </span>
                              <div
                                className={`w-full max-w-12 rounded-t-md ${
                                  entry.isTopSet
                                    ? 'bg-gradient-to-t from-ember-600 via-ember-500 to-ember-300 shadow-[0_0_18px_-4px_rgba(242,101,34,0.85)]'
                                    : 'bg-gradient-to-t from-ash-700 to-ash-600'
                                }`}
                                style={{ height }}
                              />
                              <span
                                className={`text-center text-[9px] leading-tight font-semibold ${
                                  entry.isTopSet ? 'text-ember-300' : 'text-bone-500'
                                }`}
                              >
                                {entry.isTopSet ? 'Top Set' : entry.set.label ?? 'Warm-up'}
                              </span>
                              <span className="font-mono text-[10px] text-bone-500">
                                {entry.set.reps} reps
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ) : null}

                  <ul className="mt-3 divide-y divide-white/[0.05] overflow-hidden rounded-lg border border-white/[0.06] bg-ash-950/40">
                    {exercise.sets.map((set) => (
                      <li
                        key={set.id}
                        className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-2 text-xs"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                              set.isWarmup
                                ? 'bg-bone-600'
                                : set.label === 'Top Set'
                                  ? 'bg-ember-400'
                                  : 'bg-gold-400/70'
                            }`}
                            aria-hidden="true"
                          />
                          <span
                            className={`truncate ${
                              set.isWarmup ? 'text-bone-500' : 'text-bone-300'
                            }`}
                          >
                            {set.label ?? (set.isWarmup ? 'Warm-up' : 'Working Set')}
                          </span>
                        </span>
                        <span className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-1 rounded-md border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[10px] text-bone-500">
                            <Timer className="h-3 w-3" aria-hidden="true" />
                            Rest {set.restSeconds ?? 90}s
                          </span>
                          <span className="font-mono text-[11px] text-bone-200">
                            {formatSetSummary(set)}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>

                  {exercise.notes ? (
                    <p className="mt-2.5 text-xs leading-relaxed text-bone-400">
                      {exercise.notes}
                    </p>
                  ) : null}
                </article>
              )
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
            <p className="flex items-center gap-2 text-xs text-bone-500">
              <Flame className="h-3.5 w-3.5 text-ember-300" aria-hidden="true" />
              Class affinity, trainer bonus, and PRs are calculated centrally on
              approval.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('grind')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-bone-300 transition hover:border-gold-400/40 hover:text-bone-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Independent Workout Instead
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
