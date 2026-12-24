import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Dumbbell,
  Flame,
  HeartPulse,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Swords,
  Timer,
  TriangleAlert,
  Zap,
} from 'lucide-react'
import type {
  Exercise,
  RecoveryLog,
  WorkoutLog,
  WorkoutSession,
  WorkoutSet,
} from '../../../types'
import { useWorldStore, type BattleWorkoutResult } from '../../../store/worldStore'
import { getOverworkedStatus } from '../../../store/progression'
import { getPreviousExerciseSets } from '../../../store/analytics'
import { getSafeVideoLink } from '../../../utils/video'
import { createId } from '../../../utils/id'
import { formatSetSummary } from '../dashboard/format'
import { pushToast } from '../../../store/toastStore'
import { primeAudio, playRestChime } from '../../../utils/sound'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { NumberStepper } from '../shared/NumberStepper'
import { useActiveCharacter } from '../shared/useActiveCharacter'
import { getSessionContractStatus } from '../shared/sessionStatus'
import type { ClientTabId } from './types'

type SetModality = 'strength' | 'duration' | 'cardio'

interface BattleSetDraft {
  id: string
  label: string
  isWarmup: boolean
  isTopSet: boolean
  isRamp: boolean
  modality: SetModality
  weightKg: number
  reps: number
  durationMinutes: number
  distanceKm: number
  restSeconds: number
  completed: boolean
  targetText: string
}

interface BattleExerciseDraft {
  exerciseId: string
  exerciseName: string
  loreName: string | null
  notes: string | null
  rampWeights: number[]
  sets: BattleSetDraft[]
  evidenceVideoUrl: string
}

function formatTargetSet(set: WorkoutSet): string {
  if (set.weightKg != null && set.reps != null) {
    return `${set.reps} × ${set.weightKg} kg${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.distanceKm != null && set.durationMinutes != null) {
    return `${set.distanceKm} km · ${set.durationMinutes} min${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.durationMinutes != null) {
    return `${set.durationMinutes} min${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.reps != null) return `${set.reps} reps`
  return set.label ?? 'Working set'
}

function buildBattleDraft(
  session: WorkoutSession,
  logs: readonly WorkoutLog[],
  characterId: string,
  codex: readonly Exercise[],
): BattleExerciseDraft[] {
  return session.exercises.map((exercise) => {
    const codexEntry = codex.find((entry) => entry.id === exercise.exerciseId)
    const previousSets = getPreviousExerciseSets(logs, characterId, exercise.exerciseId)
    const hasWarmups = exercise.sets.some((set) => set.isWarmup)
    const firstWorkingId = exercise.sets.find((set) => !set.isWarmup)?.id

    const sets: BattleSetDraft[] = exercise.sets.map((target, setIndex) => {
      const previous =
        previousSets?.find((set) => set.setIndex === setIndex) ??
        previousSets?.[setIndex]
      const isStrength = target.weightKg != null || target.reps != null
      const modality: SetModality = isStrength
        ? 'strength'
        : target.distanceKm != null
          ? 'cardio'
          : 'duration'
      const isRamp =
        hasWarmups &&
        (Boolean(target.isWarmup) || target.id === firstWorkingId)
      return {
        id: target.id,
        label: target.label ?? (target.isWarmup ? 'Warm-up' : `Set ${setIndex + 1}`),
        isWarmup: Boolean(target.isWarmup),
        isTopSet: !target.isWarmup && target.id === firstWorkingId && hasWarmups,
        isRamp,
        modality,
        weightKg: previous?.weightKg ?? target.weightKg ?? 0,
        reps: previous?.reps ?? target.reps ?? 0,
        durationMinutes: previous?.durationMinutes ?? target.durationMinutes ?? 0,
        distanceKm: previous?.distanceKm ?? target.distanceKm ?? 0,
        restSeconds: target.restSeconds ?? previous?.restSeconds ?? 90,
        completed: false,
        targetText: formatTargetSet(target),
      }
    })

    return {
      exerciseId: exercise.exerciseId,
      exerciseName: exercise.name,
      loreName: codexEntry?.loreName ?? null,
      notes: exercise.notes ?? null,
      rampWeights: sets.filter((set) => set.isRamp).map((set) => set.weightKg),
      sets,
      evidenceVideoUrl: '',
    }
  })
}

function findDefaultRest(session: WorkoutSession): number {
  for (const exercise of session.exercises) {
    const working = exercise.sets.find((set) => !set.isWarmup)
    if (working?.restSeconds) return working.restSeconds
  }
  return 90
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

interface BattleSessionProps {
  session: WorkoutSession
  programId: string
  programTitle: string
  characterId: string
  logs: readonly WorkoutLog[]
  codex: readonly Exercise[]
  recoveryLogs: readonly RecoveryLog[]
  onNavigate: (tab: ClientTabId) => void
}

function BattleSession({
  session,
  programId,
  programTitle,
  characterId,
  logs,
  codex,
  recoveryLogs,
  onNavigate,
}: BattleSessionProps) {
  const ctx = useActiveCharacter()
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const submitBattleWorkout = useWorldStore((state) => state.submitBattleWorkout)
  const existingPending = useWorldStore((state) =>
    state.workoutSubmissions.find(
      (submission) =>
        submission.characterId === characterId &&
        submission.sessionId === session.id &&
        submission.status === 'pending',
    ),
  )

  const [setDrafts, setSetDrafts] = useState<BattleExerciseDraft[]>(() =>
    buildBattleDraft(session, logs, characterId, codex),
  )
  const [requestId] = useState(() => createId('BATTLE'))
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [openExerciseEvidence, setOpenExerciseEvidence] = useState<
    Record<string, boolean>
  >({})
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [submitted, setSubmitted] = useState<BattleWorkoutResult | null>(null)
  const [timerPreset, setTimerPreset] = useState(() => findDefaultRest(session))
  const [timerRemaining, setTimerRemaining] = useState(() => findDefaultRest(session))
  const [timerRunning, setTimerRunning] = useState(false)
  const [timerFinished, setTimerFinished] = useState(false)

  useEffect(() => {
    if (!timerRunning) return
    const interval = window.setInterval(() => {
      setTimerRemaining((previous) => Math.max(0, previous - 1))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [timerRunning])

  useEffect(() => {
    if (timerRunning && timerRemaining <= 0) {
      setTimerRunning(false)
      setTimerFinished(true)
      playRestChime()
    }
  }, [timerRunning, timerRemaining])

  if (!ctx) return null
  const { character, levelInfo, accent } = ctx

  const overworked = getOverworkedStatus(character, recoveryLogs)
  const hpPercent =
    character.hp.max > 0 ? (character.hp.current / character.hp.max) * 100 : 100
  const lowHp = hpPercent <= 35 || overworked.level === 'critical'
  const lowHpCritical = hpPercent <= 20 || overworked.level === 'critical'
  const evidenceSafe = evidenceUrl.trim().length === 0 ? null : getSafeVideoLink(evidenceUrl)
  const evidenceInvalid = evidenceUrl.trim().length > 0 && !evidenceSafe

  const totalWorkingSets = setDrafts.reduce(
    (total, exercise) =>
      total + exercise.sets.filter((set) => !set.isWarmup).length,
    0,
  )
  const completedWorkingSets = setDrafts.reduce(
    (total, exercise) =>
      total +
      exercise.sets.filter((set) => !set.isWarmup && set.completed).length,
    0,
  )

  const updateSet = (
    exerciseIndex: number,
    setId: string,
    patch: Partial<BattleSetDraft>,
  ) => {
    setSetDrafts((previous) =>
      previous.map((exercise, index) =>
        index !== exerciseIndex
          ? exercise
          : {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.id === setId ? { ...set, ...patch } : set,
              ),
            },
      ),
    )
  }

  const updateExerciseEvidence = (exerciseIndex: number, value: string) => {
    setSetDrafts((previous) =>
      previous.map((exercise, index) =>
        index !== exerciseIndex ? exercise : { ...exercise, evidenceVideoUrl: value },
      ),
    )
  }

  const loadRest = (seconds: number) => {
    primeAudio()
    setTimerRunning(false)
    setTimerPreset(seconds)
    setTimerRemaining(seconds)
    setTimerFinished(false)
  }

  const startTimer = () => {
    primeAudio()
    if (timerRemaining <= 0) {
      setTimerRemaining(timerPreset)
    }
    setTimerFinished(false)
    setTimerRunning(true)
  }

  const resetTimer = () => {
    setTimerRunning(false)
    setTimerRemaining(timerPreset)
    setTimerFinished(false)
  }

  const submit = () => {
    setFormError(null)
    if (evidenceInvalid) {
      setFormError(
        'Evidence URL is invalid. Use a YouTube watch / youtu.be / shorts link or another valid http(s) URL.',
      )
      return
    }
    if (completedWorkingSets < 1) {
      setFormError('Check off at least one working set before sending for judgment.')
      return
    }
    const exercises: Array<{
      exerciseId: string
      evidenceVideoUrl: string | null
      sets: Array<{
        weightKg?: number
        reps?: number
        durationMinutes?: number
        distanceKm?: number
        isWarmup: boolean
        label: string
        restSeconds: number
        completed: boolean
      }>
    }> = []
    for (const exercise of setDrafts) {
      const raw = exercise.evidenceVideoUrl.trim()
      const safe = raw.length === 0 ? null : getSafeVideoLink(raw)
      if (raw.length > 0 && !safe) {
        setFormError(
          `Invalid form-check video link for ${exercise.exerciseName}. Use a YouTube watch / youtu.be / shorts link or another valid http(s) URL.`,
        )
        return
      }
      exercises.push({
        exerciseId: exercise.exerciseId,
        evidenceVideoUrl: safe?.url ?? null,
        sets: exercise.sets.map((set) => ({
          weightKg: set.modality === 'strength' ? set.weightKg : undefined,
          reps: set.modality === 'strength' ? set.reps : undefined,
          durationMinutes:
            set.modality === 'strength' ? undefined : set.durationMinutes,
          distanceKm: set.modality === 'cardio' ? set.distanceKm : undefined,
          isWarmup: set.isWarmup,
          label: set.label,
          restSeconds: set.restSeconds,
          completed: set.completed,
        })),
      })
    }
    const result = submitBattleWorkout({
      characterId: character.id,
      programId,
      sessionId: session.id,
      requestId,
      exercises,
      evidenceVideoUrl: evidenceSafe?.url ?? null,
      notes,
    })
    if (!result.ok) {
      setFormError(result.error ?? 'Battle could not be submitted.')
      pushToast({ tone: 'error', title: 'Battle not sent', message: result.error })
      return
    }
    setSubmitted(result)
    pushToast({
      tone: result.prsForged && result.prsForged.length > 0 ? 'pr' : 'success',
      title:
        result.prsForged && result.prsForged.length > 0
          ? 'NEW RECORD FORGED'
          : 'Battle sent for judgment',
      message: result.message,
    })
    if (result.relicsUnlocked && result.relicsUnlocked.length > 0) {
      pushToast({
        tone: 'pr',
        title: 'Relic unlocked',
        message: result.relicsUnlocked.map((relic) => relic.name).join(', '),
      })
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
      <div className="space-y-4">
        {submitted?.ok ? (
          <section className="rounded-2xl border border-gold-400/35 bg-ash-900/85 p-5 shadow-panel sm:p-6">
            {submitted.prsForged && submitted.prsForged.length > 0 ? (
              <div className="mb-4 rounded-xl border border-ember-400/45 bg-gradient-to-r from-ember-500/20 via-gold-400/10 to-transparent px-4 py-3">
                <p className="flex items-center gap-2 font-display text-lg font-black tracking-[0.14em] text-ember-200 uppercase">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                  New Record Forged
                </p>
                <ul className="mt-2 space-y-1 text-xs text-bone-200">
                  {submitted.prsForged.map((pr) => (
                    <li key={pr.id}>
                      {pr.exerciseName} · {pr.recordType.replace('_', ' ')} ·{' '}
                      {pr.value} {pr.unit}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <p className="text-[10px] font-bold tracking-[0.22em] text-gold-300 uppercase">
              {programTitle} · {session.dayLabel}
            </p>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50">
              Awaiting Judgment
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-bone-400">
              {session.title} has been written to the WorldState as a pending
              submission. Your trainer will review it in the Coach Console.
              {submitted.xpAwarded
                ? ` +${submitted.xpAwarded} XP from new records was granted immediately.`
                : ''}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-white/[0.08] bg-ash-950/45 px-3 py-2.5">
                <p className="text-[9px] tracking-wide text-bone-500 uppercase">Base Souls</p>
                <p className="mt-0.5 font-mono text-lg text-gold-200">
                  {session.soulsReward}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-ash-950/45 px-3 py-2.5">
                <p className="text-[9px] tracking-wide text-bone-500 uppercase">PR XP</p>
                <p className="mt-0.5 font-mono text-lg text-bone-50">
                  +{submitted.xpAwarded ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-ash-950/45 px-3 py-2.5">
                <p className="text-[9px] tracking-wide text-bone-500 uppercase">HP Cost</p>
                <p className="mt-0.5 font-mono text-lg text-crimson-300">
                  -{submitted.hpCost ?? 0}
                </p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-ash-950/45 px-3 py-2.5">
                <p className="text-[9px] tracking-wide text-bone-500 uppercase">Status</p>
                <p className="mt-0.5 text-xs font-bold text-gold-200">AWAITING JUDGMENT</p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('contracts')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
              >
                <ScrollText className="h-4 w-4" aria-hidden="true" />
                View Oath Contracts
              </button>
              <button
                type="button"
                onClick={() => onNavigate('fatigue')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-bone-100 transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                <HeartPulse className="h-4 w-4 text-crimson-300" aria-hidden="true" />
                Log Recovery
              </button>
            </div>
          </section>
        ) : existingPending ? (
          <section className="rounded-2xl border border-gold-400/30 bg-ash-900/80 p-5 shadow-panel sm:p-6">
            <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-gold-300 uppercase">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Awaiting Judgment
            </p>
            <h3 className="mt-2 font-display text-2xl font-bold text-bone-50">
              {session.title}
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone-400">
              This Oath Contract is already pending trainer review. Choose another
              session above, or visit Oath Contracts to track its status.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('contracts')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
              >
                View Oath Contracts
              </button>
              <button
                type="button"
                onClick={() => onNavigate('grind')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-bone-100 transition hover:border-white/25 hover:bg-white/[0.07]"
              >
                Wandering Grind
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : (
          <>
            {lowHp ? (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 ${
                  lowHpCritical
                    ? 'border-crimson-500/50 bg-crimson-500/[0.12]'
                    : 'border-gold-400/40 bg-gold-400/[0.08]'
                }`}
              >
                <TriangleAlert
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    lowHpCritical ? 'text-crimson-300' : 'text-gold-300'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-bone-50">
                    {lowHpCritical
                      ? 'Critical Vitality — Rest or Deload Strongly Advised'
                      : 'Low Vitality — Rest or Deload Advised'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-bone-200">
                    {character.hp.current}/{character.hp.max} HP ({Math.round(hpPercent)}%).
                    Never train through pain or injury — recover or deload first.
                    You are not locked out: you can still continue and log this
                    session, and your coach will be alerted with a Low HP Workout
                    warning.
                  </p>
                </div>
              </div>
            ) : overworked.level !== 'none' ? (
              <div
                role="alert"
                className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 ${
                  overworked.level === 'critical'
                    ? 'border-crimson-500/50 bg-crimson-500/[0.12]'
                    : 'border-gold-400/40 bg-gold-400/[0.08]'
                }`}
              >
                <TriangleAlert
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    overworked.level === 'critical' ? 'text-crimson-300' : 'text-gold-300'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-bone-50">{overworked.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-bone-200">
                    {overworked.message}
                  </p>
                </div>
              </div>
            ) : null}

            <section className="rounded-2xl border-2 border-white/15 bg-[#0a0908] p-4 shadow-panel sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.24em] text-gold-300 uppercase">
                    {programTitle}
                  </p>
                  <h3 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-white">
                    {session.dayLabel} · {session.title}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-bone-100">
                  <span className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1.5">
                    {completedWorkingSets}/{totalWorkingSets} working sets
                  </span>
                  <span className="rounded-lg border border-gold-400/30 bg-gold-400/10 px-2.5 py-1.5 text-gold-200">
                    {session.soulsReward} base Souls
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-4">
                {setDrafts.map((exercise, exerciseIndex) => {
                  const rampSets = exercise.sets.filter((set) => set.isRamp)
                  const otherSets = exercise.sets.filter((set) => !set.isRamp)
                  const rampDone = rampSets.filter((set) => set.completed).length
                  const evidenceKey = `${exercise.exerciseId}-${exerciseIndex}`
                  const evidenceRaw = exercise.evidenceVideoUrl.trim()
                  const exerciseEvidenceSafe =
                    evidenceRaw.length === 0 ? null : getSafeVideoLink(evidenceRaw)
                  const exerciseEvidenceInvalid =
                    evidenceRaw.length > 0 && !exerciseEvidenceSafe
                  const evidencePanelOpen = Boolean(openExerciseEvidence[evidenceKey])
                  return (
                    <article
                      key={`${exercise.exerciseId}-${exerciseIndex}`}
                      className="rounded-xl border border-white/12 bg-[#0f0d0b] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h4 className="font-display text-xl font-bold tracking-wide text-white">
                            {exercise.exerciseName}
                          </h4>
                          {exercise.loreName ? (
                            <p className="mt-0.5 text-[11px] text-bone-400">
                              {exercise.loreName}
                            </p>
                          ) : null}
                        </div>
                        {rampSets.length > 0 ? (
                          <span className="rounded-full border border-ember-400/35 bg-ember-500/10 px-2.5 py-1 text-[10px] font-bold tracking-wide text-ember-200 uppercase">
                            Ramp checklist {rampDone}/{rampSets.length}
                          </span>
                        ) : null}
                      </div>

                      {rampSets.length > 0 ? (
                        <div className="mt-3 rounded-xl border border-ember-400/30 bg-ember-500/[0.07] p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-ember-200 uppercase">
                              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                              Warm-up Ramp Checklist
                            </span>
                            <span className="font-mono text-xs font-bold text-gold-200">
                              {exercise.rampWeights.join(' → ')} kg
                            </span>
                          </div>
                          <div className="mt-3 space-y-2.5">
                            {rampSets.map((set) => (
                              <BattleSetRow
                                key={set.id}
                                set={set}
                                onPatch={(patch) =>
                                  updateSet(exerciseIndex, set.id, patch)
                                }
                                onLoadRest={loadRest}
                              />
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {otherSets.length > 0 ? (
                        <div className="mt-3 space-y-2.5">
                          {rampSets.length > 0 ? (
                            <p className="text-[10px] font-bold tracking-[0.16em] text-bone-400 uppercase">
                              Working Sets
                            </p>
                          ) : null}
                          {otherSets.map((set) => (
                            <BattleSetRow
                              key={set.id}
                              set={set}
                              onPatch={(patch) =>
                                updateSet(exerciseIndex, set.id, patch)
                              }
                              onLoadRest={loadRest}
                            />
                          ))}
                        </div>
                      ) : null}

                      {exercise.notes ? (
                        <p className="mt-2.5 text-xs leading-relaxed text-bone-400">
                          {exercise.notes}
                        </p>
                      ) : null}

                      <div className="mt-3 border-t border-white/10 pt-3">
                        <button
                          type="button"
                          aria-expanded={evidencePanelOpen}
                          aria-controls={`battle-exercise-evidence-${evidenceKey}`}
                          onClick={() =>
                            setOpenExerciseEvidence((previous) => ({
                              ...previous,
                              [evidenceKey]: !previous[evidenceKey],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-bone-300 transition hover:border-ember-400/45 hover:text-bone-50"
                        >
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              evidencePanelOpen ? 'rotate-180' : ''
                            }`}
                            aria-hidden="true"
                          />
                          + Form-Check Video (optional)
                          {exerciseEvidenceSafe ? (
                            <span className="ml-1 rounded-full border border-tide-400/40 bg-tide-400/10 px-1.5 py-0.5 text-[9px] font-bold text-tide-200 uppercase">
                              Attached
                            </span>
                          ) : null}
                        </button>
                        {evidencePanelOpen ? (
                          <div
                            id={`battle-exercise-evidence-${evidenceKey}`}
                            className="mt-2"
                          >
                            <label
                              htmlFor={`battle-exercise-evidence-input-${evidenceKey}`}
                              className="sr-only"
                            >
                              {exercise.exerciseName} form-check video URL
                            </label>
                            <input
                              id={`battle-exercise-evidence-input-${evidenceKey}`}
                              type="url"
                              placeholder="https://www.youtube.com/watch?v=… / youtu.be / shorts"
                              value={exercise.evidenceVideoUrl}
                              onChange={(event) =>
                                updateExerciseEvidence(exerciseIndex, event.target.value)
                              }
                              aria-invalid={exerciseEvidenceInvalid}
                              aria-describedby={`battle-exercise-evidence-help-${evidenceKey}`}
                              className={`w-full rounded-lg border bg-ash-950/80 px-3 py-2 text-xs text-bone-50 placeholder:text-bone-600 focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
                                exerciseEvidenceInvalid
                                  ? 'border-crimson-500/60'
                                  : 'border-white/15 focus:border-ember-400/60'
                              }`}
                            />
                            <p
                              id={`battle-exercise-evidence-help-${evidenceKey}`}
                              className={`mt-1.5 text-[10px] ${
                                exerciseEvidenceInvalid ? 'text-crimson-300' : 'text-bone-500'
                              }`}
                            >
                              {exerciseEvidenceInvalid
                                ? 'Invalid link. Use YouTube watch / youtu.be / shorts or another safe http(s) URL.'
                                : exerciseEvidenceSafe
                                  ? 'Valid form-check link attached to this exercise.'
                                  : 'Optional per-exercise form-check video shown inline to your trainer.'}
                            </p>
                          </div>
                        ) : null}
                      </div>
                    </article>
                  )
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-white/12 bg-[#0a0908] p-4 sm:p-5">
              <label
                htmlFor="battle-evidence-url"
                className="block text-xs font-bold tracking-wide text-bone-100 uppercase"
              >
                Evidence Video URL (optional session-level fallback)
              </label>
              <input
                id="battle-evidence-url"
                type="url"
                placeholder="https://www.youtube.com/watch?v=… / youtu.be / shorts"
                value={evidenceUrl}
                onChange={(event) => setEvidenceUrl(event.target.value)}
                aria-invalid={evidenceInvalid}
                aria-describedby="battle-evidence-help"
                className={`mt-2 w-full rounded-xl border bg-ash-950/80 px-3.5 py-3 text-sm text-bone-50 placeholder:text-bone-600 focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
                  evidenceInvalid
                    ? 'border-crimson-500/60'
                    : 'border-white/15 focus:border-ember-400/60'
                }`}
              />
              <p
                id="battle-evidence-help"
                className={`mt-1.5 text-[11px] ${
                  evidenceInvalid ? 'text-crimson-300' : 'text-bone-500'
                }`}
              >
                {evidenceInvalid
                  ? 'Invalid link. Use YouTube watch / youtu.be / shorts or another safe http(s) URL.'
                  : 'Optional session-level form-check video. Per-exercise videos above are shown inline to your trainer; links are validated before they are stored or rendered.'}
              </p>

              <label
                htmlFor="battle-notes"
                className="mt-4 block text-xs font-bold tracking-wide text-bone-100 uppercase"
              >
                Battle Notes (optional)
              </label>
              <textarea
                id="battle-notes"
                rows={2}
                placeholder="How did the ramp feel? Any cues for your trainer?"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/15 bg-ash-950/80 px-3.5 py-3 text-sm text-bone-50 placeholder:text-bone-600 focus:border-ember-400/60 focus:ring-2 focus:ring-ember-500/20 focus:outline-none"
              />

              {formError ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
                >
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {formError}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={submit}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-5 py-3 text-sm font-bold tracking-wide text-ash-950 uppercase shadow-ember transition hover:from-ember-400 hover:to-ember-500"
                >
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  Send for Judgment
                </button>
                <p className="text-[11px] leading-relaxed text-bone-500">
                  Completing a battle writes a pending submission. Souls and
                  approval XP arrive only when your trainer verifies it.
                </p>
              </div>
            </section>
          </>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-36 lg:self-start">
        <section className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#0a0908] p-5">
          <div
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background: `radial-gradient(24rem 16rem at 50% 0%, ${accent}25, transparent 68%)`,
            }}
          />
          <div className="relative flex flex-col items-center text-center">
            <CosmeticSprite
              character={character}
              cosmeticItems={cosmeticItems}
              size={112}
              alt={`${character.name} battle sprite`}
              showParticles
            />
            <p className="mt-3 font-display text-lg font-bold text-bone-50">
              {character.name}
            </p>
            <p className="text-[10px] font-semibold tracking-[0.16em] text-bone-400 uppercase">
              Level {levelInfo.level} · {character.hp.current}/{character.hp.max} HP
            </p>
            <div className="mt-2.5 w-full">
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-crimson-500 via-ember-500 to-gold-300"
                  style={{
                    width: `${Math.max(0, Math.min(100, (character.hp.current / Math.max(1, character.hp.max)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border-2 border-ember-500/30 bg-[#0a0908] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.18em] text-ember-200 uppercase">
              <Timer className="h-4 w-4" aria-hidden="true" />
              Bonfire Ember Rest Timer
            </p>
            {timerFinished ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-tide-300 uppercase">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Rest done
              </span>
            ) : null}
          </div>

          <p className="mt-4 text-center font-mono text-5xl font-bold text-white tabular-nums">
            {formatClock(timerRemaining)}
          </p>
          <p className="mt-1 text-center text-[10px] text-bone-500">
            Preset {timerPreset}s · preloaded from recommended rest per set
          </p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-ember-600 via-ember-400 to-gold-300 transition-[width] duration-300"
              style={{
                width: `${timerPreset > 0 ? Math.min(100, (timerRemaining / timerPreset) * 100) : 0}%`,
              }}
            />
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            {[60, 90, 120].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => loadRest(preset)}
                aria-pressed={timerPreset === preset}
                className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                  timerPreset === preset
                    ? 'border-ember-400/60 bg-ember-500/15 text-ember-200'
                    : 'border-white/12 bg-white/[0.03] text-bone-300 hover:border-white/25 hover:text-bone-50'
                }`}
              >
                {preset}s
              </button>
            ))}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={timerRunning ? () => setTimerRunning(false) : startTimer}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-ember-500 to-ember-600 px-3 py-2.5 text-xs font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
            >
              {timerRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  Start
                </>
              )}
            </button>
            <button
              type="button"
              onClick={resetTimer}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-bone-200 transition hover:border-white/25 hover:bg-white/[0.07]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-bone-500">
            <Flame className="h-3 w-3 text-ember-400" aria-hidden="true" />
            A Web Audio chime sounds when the ember burns out.
          </p>
        </section>

        <section className="rounded-2xl border border-white/10 bg-ash-900/70 p-4">
          <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.16em] text-bone-400 uppercase">
            <Dumbbell className="h-3.5 w-3.5" aria-hidden="true" />
            Target Reference
          </p>
          <ul className="mt-2.5 space-y-1.5 text-[11px] text-bone-400">
            {session.exercises.map((exercise) => (
              <li key={exercise.id} className="flex items-start justify-between gap-2">
                <span className="text-bone-300">{exercise.name}</span>
                <span className="text-right font-mono text-[10px] text-bone-500">
                  {exercise.sets
                    .slice(0, 2)
                    .map((set) => formatSetSummary(set))
                    .join(' · ')}
                  {exercise.sets.length > 2 ? '…' : ''}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </div>
  )
}

interface BattleSetRowProps {
  set: BattleSetDraft
  onPatch: (patch: Partial<BattleSetDraft>) => void
  onLoadRest: (seconds: number) => void
}

function BattleSetRow({ set, onPatch, onLoadRest }: BattleSetRowProps) {
  return (
    <div
      className={`rounded-xl border p-3 transition ${
        set.completed
          ? 'border-tide-400/40 bg-tide-400/[0.06]'
          : set.isTopSet
            ? 'border-ember-400/30 bg-ash-950/60'
            : 'border-white/10 bg-ash-950/50'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-pressed={set.completed}
            aria-label={`Mark ${set.label} ${set.completed ? 'incomplete' : 'complete'}`}
            onClick={() => onPatch({ completed: !set.completed })}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 transition ${
              set.completed
                ? 'border-tide-400 bg-tide-400 text-ash-950'
                : 'border-white/25 bg-white/[0.03] text-transparent hover:border-ember-400'
            }`}
          >
            <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />
          </button>
          <div>
            <p
              className={`text-xs font-bold tracking-wide uppercase ${
                set.completed ? 'text-tide-200' : set.isTopSet ? 'text-ember-200' : 'text-bone-200'
              }`}
            >
              {set.label}
              {set.isTopSet ? ' · Top Set' : ''}
            </p>
            <p className="mt-0.5 font-mono text-[10px] text-bone-500">
              Target {set.targetText}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onLoadRest(set.restSeconds)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-semibold text-bone-200 transition hover:border-ember-400/45 hover:text-bone-50"
          title="Load this set's recommended rest into the Bonfire timer"
        >
          <Timer className="h-3 w-3 text-ember-300" aria-hidden="true" />
          Rest {set.restSeconds}s
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
        {set.modality === 'strength' ? (
          <>
            <div>
              <p className="mb-1 text-[9px] font-semibold tracking-wide text-bone-500 uppercase">
                Weight
              </p>
              <NumberStepper
                label={`${set.label} weight`}
                value={set.weightKg}
                onChange={(value) => onPatch({ weightKg: value })}
                step={2.5}
                min={0}
                max={600}
                suffix=" kg"
                size="lg"
              />
            </div>
            <div>
              <p className="mb-1 text-[9px] font-semibold tracking-wide text-bone-500 uppercase">
                Reps
              </p>
              <NumberStepper
                label={`${set.label} reps`}
                value={set.reps}
                onChange={(value) => onPatch({ reps: value })}
                step={1}
                min={0}
                max={200}
                size="lg"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <p className="mb-1 text-[9px] font-semibold tracking-wide text-bone-500 uppercase">
                Duration
              </p>
              <NumberStepper
                label={`${set.label} duration`}
                value={set.durationMinutes}
                onChange={(value) => onPatch({ durationMinutes: value })}
                step={1}
                min={0}
                max={360}
                suffix=" min"
                size="lg"
              />
            </div>
            {set.modality === 'cardio' ? (
              <div>
                <p className="mb-1 text-[9px] font-semibold tracking-wide text-bone-500 uppercase">
                  Distance
                </p>
                <NumberStepper
                  label={`${set.label} distance`}
                  value={set.distanceKm}
                  onChange={(value) => onPatch({ distanceKm: value })}
                  step={0.5}
                  min={0}
                  max={200}
                  suffix=" km"
                  size="lg"
                  formatValue={(value) =>
                    `${Number.isInteger(value) ? value : value.toFixed(1)} km`
                  }
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}

interface BattleModeTabProps {
  sessionId: string | null
  onSelectSession: (sessionId: string) => void
  onNavigate: (tab: ClientTabId) => void
}

export function BattleModeTab({
  sessionId,
  onSelectSession,
  onNavigate,
}: BattleModeTabProps) {
  const ctx = useActiveCharacter()
  const workoutPrograms = useWorldStore((state) => state.workoutPrograms)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)

  if (!ctx) return null
  const { character } = ctx
  const program =
    workoutPrograms.find((entry) => entry.id === character.programId) ??
    workoutPrograms.find((entry) => entry.characterId === character.id) ??
    null

  if (!program || program.sessions.length === 0) {
    return (
      <section className="rounded-2xl border border-white/12 bg-[#0a0908] p-6 shadow-panel">
        <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.22em] text-ember-300 uppercase">
          <Zap className="h-4 w-4" aria-hidden="true" />
          Battle Mode
        </p>
        <h2 className="mt-2 font-display text-2xl font-bold text-white">
          No Oath Contract to Battle
        </h2>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-bone-400">
          Battle Mode runs trainer-assigned Oath Contracts. There is no contract on
          your codex yet — log an independent Wandering Grind session instead.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate('grind')}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 to-gold-400 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-gold-200 hover:to-gold-300"
          >
            Enter Wandering Grind
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contracts')}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-semibold text-bone-200 transition hover:border-white/30 hover:text-white"
          >
            View Oath Contracts
          </button>
        </div>
      </section>
    )
  }

  const activeSession =
    program.sessions.find((session) => session.id === sessionId) ??
    program.sessions[0]

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border-2 border-white/15 bg-[#0a0908] p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-black tracking-[0.26em] text-ember-300 uppercase">
              <Zap className="h-4 w-4" aria-hidden="true" />
              Battle Mode · Gym-Ready Logging
            </p>
            <h2 className="mt-1.5 font-display text-3xl font-black tracking-wide text-white uppercase sm:text-4xl">
              {activeSession.title}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-300">
              High-contrast controls, previous-session values pre-filled, an
              interactive warm-up ramp checklist, and a Bonfire Ember rest timer.
            </p>
          </div>
          <div className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2.5 text-right">
            <p className="text-[9px] font-bold tracking-[0.18em] text-bone-500 uppercase">
              Program
            </p>
            <p className="mt-0.5 text-xs font-semibold text-bone-100">{program.title}</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {program.sessions.map((session) => {
            const isActive = session.id === activeSession.id
            const info = getSessionContractStatus(
              workoutSubmissions,
              character.id,
              session.id,
            )
            return (
              <button
                key={session.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => onSelectSession(session.id)}
                className={`rounded-xl border px-3 py-2.5 text-left transition ${
                  isActive
                    ? 'border-ember-400/65 bg-ember-500/15 text-white'
                    : 'border-white/10 bg-white/[0.03] text-bone-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <span className="block text-[9px] font-bold tracking-[0.16em] uppercase opacity-75">
                  {session.dayLabel} · {info.status}
                </span>
                <span className="mt-0.5 block max-w-[220px] truncate text-xs font-semibold">
                  {session.title}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <BattleSession
        key={`${character.id}:${activeSession.id}`}
        session={activeSession}
        programId={program.id}
        programTitle={program.title}
        characterId={character.id}
        logs={workoutLogs}
        codex={exerciseCodex}
        recoveryLogs={recoveryLogs}
        onNavigate={onNavigate}
      />
    </div>
  )
}
