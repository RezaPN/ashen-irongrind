import { useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  Flame,
  Plus,
  Search,
  Sparkles,
  Swords,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react'
import type {
  Exercise,
  ExerciseCategory,
  PerformedSet,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import {
  calculateEffortBaseSouls,
  calculateSubmissionXp,
  computeSubmissionSouls,
  getWorkoutAffinity,
  WANDERING_GRIND_SOULS_RATE,
  type SoulsAffinityTier,
} from '../../../store/souls'
import { getAttributeGainsForExercises } from '../../../store/rewards'
import { getOverworkedStatus } from '../../../store/progression'
import { getPreviousExerciseSets, summarizeSets } from '../../../store/analytics'
import { getSafeVideoLink } from '../../../utils/video'
import { createId } from '../../../utils/id'
import { pushToast } from '../../../store/toastStore'
import { formatDateTime, formatSetSummary } from '../dashboard/format'
import { NumberStepper } from '../shared/NumberStepper'
import { useActiveCharacter } from '../shared/useActiveCharacter'
import type { ClientTabId } from './types'

type GrindModality = 'strength' | 'duration' | 'cardio'

interface GrindSetDraft {
  id: string
  modality: GrindModality
  weightKg: number
  reps: number
  durationMinutes: number
  distanceKm: number
}

interface GrindExerciseDraft {
  exerciseId: string
  sets: GrindSetDraft[]
}

type AffinityFilter = 'all' | SoulsAffinityTier

const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  bodyweight: 'Bodyweight',
  machine: 'Machine',
  cable: 'Cable',
  cardio: 'Cardio',
  mobility: 'Mobility',
}

function getModality(exercise: Exercise): GrindModality {
  if (exercise.category === 'cardio') return 'cardio'
  if (exercise.category === 'mobility' || exercise.id === 'ex-plank') return 'duration'
  return 'strength'
}

function buildSetDraft(
  modality: GrindModality,
  overrides?: Partial<GrindSetDraft>,
): GrindSetDraft {
  return {
    id: createId('GS'),
    modality,
    weightKg: modality === 'strength' ? 20 : 0,
    reps: modality === 'strength' ? 8 : 0,
    durationMinutes: modality === 'duration' ? 10 : modality === 'cardio' ? 30 : 0,
    distanceKm: modality === 'cardio' ? 5 : 0,
    ...overrides,
  }
}

function buildInitialSets(
  exercise: Exercise,
  previousSets: PerformedSet[] | null,
): GrindSetDraft[] {
  const modality = getModality(exercise)
  const previousWorking = previousSets?.filter((set) => !set.isWarmup) ?? []
  if (previousWorking.length > 0) {
    return previousWorking.slice(0, 5).map((set) =>
      buildSetDraft(modality, {
        weightKg: set.weightKg ?? (modality === 'strength' ? 20 : 0),
        reps: set.reps ?? (modality === 'strength' ? 8 : 0),
        durationMinutes: set.durationMinutes ?? (modality === 'duration' ? 10 : 0),
        distanceKm: set.distanceKm ?? 0,
      }),
    )
  }
  if (modality === 'cardio') return [buildSetDraft('cardio')]
  if (exercise.id === 'ex-plank') {
    return [1, 2, 3].map(() =>
      buildSetDraft('duration', { durationMinutes: 1, distanceKm: 0 }),
    )
  }
  if (modality === 'duration') {
    return [buildSetDraft('duration', { durationMinutes: 20, distanceKm: 0 })]
  }
  return [1, 2, 3].map(() => buildSetDraft('strength'))
}

function AffinityBadge({ tier }: { tier: SoulsAffinityTier }) {
  const meta =
    tier === 'primary'
      ? {
          label: 'Primary · 1.25x',
          className: 'border-gold-400/45 bg-gold-400/10 text-gold-200',
        }
      : tier === 'cross-class'
        ? {
            label: 'Cross-class · 0.80x',
            className: 'border-crimson-500/40 bg-crimson-500/10 text-crimson-300',
          }
        : {
            label: 'Neutral · 1.00x',
            className: 'border-bone-400/30 bg-bone-400/10 text-bone-300',
          }
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase ${meta.className}`}
    >
      <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
      {meta.label}
    </span>
  )
}

interface WanderingGrindTabProps {
  onNavigate: (tab: ClientTabId) => void
}

export function WanderingGrindTab({ onNavigate }: WanderingGrindTabProps) {
  const ctx = useActiveCharacter()
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const classes = useWorldStore((state) => state.classes)
  const trainers = useWorldStore((state) => state.trainers)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const logIndependentWorkout = useWorldStore((state) => state.logIndependentWorkout)

  const [search, setSearch] = useState('')
  const [affinityFilter, setAffinityFilter] = useState<AffinityFilter>('all')
  const [equipmentFilter, setEquipmentFilter] = useState<string>('all')
  const [muscleFilter, setMuscleFilter] = useState<string>('all')
  const [slate, setSlate] = useState<GrindExerciseDraft[]>([])
  const [evidenceUrl, setEvidenceUrl] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [requestId, setRequestId] = useState(() => createId('GRIND'))
  const [lastResult, setLastResult] = useState<{
    title: string
    soulsAwarded: number
    xpAwarded: number
    prCount: number
    message: string
  } | null>(null)

  if (!ctx) return null
  const { character, accent } = ctx

  const overworked = getOverworkedStatus(character, recoveryLogs)
  const hpPercent =
    character.hp.max > 0 ? (character.hp.current / character.hp.max) * 100 : 100
  const lowHp = hpPercent <= 35 || overworked.level === 'critical'
  const lowHpCritical = hpPercent <= 20 || overworked.level === 'critical'

  const muscles = [...new Set(exerciseCodex.map((entry) => entry.primaryMuscle))].sort()
  const categories = [...new Set(exerciseCodex.map((entry) => entry.category))]
  const evidenceSafe = evidenceUrl.trim().length === 0 ? null : getSafeVideoLink(evidenceUrl)
  const evidenceInvalid = evidenceUrl.trim().length > 0 && !evidenceSafe

  const filteredExercises = exerciseCodex.filter((exercise) => {
    const query = search.trim().toLowerCase()
    if (
      query &&
      !exercise.name.toLowerCase().includes(query) &&
      !exercise.loreName.toLowerCase().includes(query)
    ) {
      return false
    }
    if (equipmentFilter !== 'all' && exercise.category !== equipmentFilter) return false
    if (muscleFilter !== 'all' && exercise.primaryMuscle !== muscleFilter) return false
    if (affinityFilter !== 'all') {
      const affinity = getWorkoutAffinity(
        character.classId,
        exercise.workoutType,
        classes,
      )
      if (affinity.tier !== affinityFilter) return false
    }
    return true
  })

  const slateIds = new Set(slate.map((item) => item.exerciseId))

  const addExercise = (exercise: Exercise) => {
    if (slateIds.has(exercise.id)) return
    const previous = getPreviousExerciseSets(workoutLogs, character.id, exercise.id)
    setSlate((previousSlate) => [
      ...previousSlate,
      { exerciseId: exercise.id, sets: buildInitialSets(exercise, previous) },
    ])
    setFormError(null)
  }

  const updateSet = (
    exerciseId: string,
    setId: string,
    patch: Partial<GrindSetDraft>,
  ) => {
    setSlate((previousSlate) =>
      previousSlate.map((item) =>
        item.exerciseId !== exerciseId
          ? item
          : {
              ...item,
              sets: item.sets.map((set) =>
                set.id === setId ? { ...set, ...patch } : set,
              ),
            },
      ),
    )
  }

  const addSet = (exerciseId: string, exercise: Exercise) => {
    setSlate((previousSlate) =>
      previousSlate.map((item) => {
        if (item.exerciseId !== exerciseId) return item
        const modality = getModality(exercise)
        const last = item.sets[item.sets.length - 1]
        const next = buildSetDraft(modality, {
          weightKg: last?.weightKg ?? (modality === 'strength' ? 20 : 0),
          reps: last?.reps ?? (modality === 'strength' ? 8 : 0),
          durationMinutes: last?.durationMinutes ?? 0,
          distanceKm: last?.distanceKm ?? 0,
        })
        return { ...item, sets: [...item.sets, next] }
      }),
    )
  }

  const removeSet = (exerciseId: string, setId: string) => {
    setSlate((previousSlate) =>
      previousSlate.map((item) =>
        item.exerciseId !== exerciseId || item.sets.length <= 1
          ? item
          : { ...item, sets: item.sets.filter((set) => set.id !== setId) },
      ),
    )
  }

  const removeExercise = (exerciseId: string) => {
    setSlate((previousSlate) =>
      previousSlate.filter((item) => item.exerciseId !== exerciseId),
    )
  }

  const previewRows = slate.flatMap((item) => {
    const exercise = exerciseCodex.find((entry) => entry.id === item.exerciseId)
    if (!exercise) return []
    const performed: PerformedSet[] = item.sets.map((set, index) => ({
      id: set.id,
      setIndex: index,
      weightKg: set.modality === 'strength' ? set.weightKg : undefined,
      reps: set.modality === 'strength' ? set.reps : undefined,
      durationMinutes: set.modality === 'strength' ? undefined : set.durationMinutes,
      distanceKm: set.modality === 'cardio' ? set.distanceKm : undefined,
      completed: true,
    }))
    const summary = summarizeSets(performed)
    const exerciseBaseSouls =
      typeof exercise.baseSouls === 'number' && exercise.baseSouls > 0
        ? exercise.baseSouls
        : 35
    const effortBase = Math.max(exerciseBaseSouls, calculateEffortBaseSouls(summary))
    const reducedBase = Math.max(
      10,
      Math.round(effortBase * WANDERING_GRIND_SOULS_RATE),
    )
    const breakdown = computeSubmissionSouls(
      { workoutType: exercise.workoutType, baseSouls: reducedBase },
      character,
      classes,
      trainers,
    )
    return [
      {
        exercise,
        effortBase,
        reducedBase,
        breakdown,
        xp: calculateSubmissionXp(effortBase),
      },
    ]
  })
  const previewSouls = previewRows.reduce(
    (total, row) => total + row.breakdown.total,
    0,
  )
  const previewXp = previewRows.reduce((total, row) => total + row.xp, 0)
  const attributeGains = getAttributeGainsForExercises(
    slate.map((item) => ({ exerciseId: item.exerciseId })),
    exerciseCodex,
  )

  const submitGrind = () => {
    setFormError(null)
    if (slate.length === 0) {
      setFormError('Add at least one Codex exercise to your Grind Slate.')
      return
    }
    if (evidenceInvalid) {
      setFormError('Enter a valid safe evidence URL or leave the field blank.')
      return
    }
    const result = logIndependentWorkout({
      characterId: character.id,
      requestId,
      exercises: slate.map((item) => ({
        exerciseId: item.exerciseId,
        sets: item.sets.map((set) => ({
          weightKg: set.modality === 'strength' ? set.weightKg : undefined,
          reps: set.modality === 'strength' ? set.reps : undefined,
          durationMinutes:
            set.modality === 'strength' ? undefined : set.durationMinutes,
          distanceKm: set.modality === 'cardio' ? set.distanceKm : undefined,
          completed: true,
        })),
      })),
      evidenceVideoUrl: evidenceSafe?.url ?? null,
      notes,
    })
    if (!result.ok) {
      setFormError(result.error ?? 'Wandering Grind could not be forged.')
      pushToast({ tone: 'error', title: 'Grind not forged', message: result.error })
      return
    }
    if (result.duplicate) {
      pushToast({ tone: 'info', title: 'Already forged', message: result.message })
      return
    }
    const prCount = result.prsForged?.length ?? 0
    const title = `Wandering Grind — ${previewRows.map((row) => row.exercise.name).join(', ')}`
    setLastResult({
      title,
      soulsAwarded: result.soulsAwarded ?? 0,
      xpAwarded: result.xpAwarded ?? 0,
      prCount,
      message: result.message ?? 'Wandering Grind forged.',
    })
    pushToast({
      tone: prCount > 0 ? 'pr' : 'success',
      title: prCount > 0 ? 'NEW RECORD FORGED' : 'Wandering Grind forged',
      message: `+${result.soulsAwarded ?? 0} Souls · +${result.xpAwarded ?? 0} XP${
        result.colossusDamage ? ` · ${result.colossusDamage} Colossus damage` : ''
      }`,
    })
    if (result.relicsUnlocked && result.relicsUnlocked.length > 0) {
      pushToast({
        tone: 'pr',
        title: 'Relic unlocked',
        message: result.relicsUnlocked.map((relic) => relic.name).join(', '),
      })
    }
    setSlate([])
    setNotes('')
    setEvidenceUrl('')
    setRequestId(createId('GRIND'))
  }

  const recentGrinds = workoutLogs
    .filter(
      (log) => log.characterId === character.id && log.source === 'independent',
    )
    .sort(
      (left, right) =>
        new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
    )
    .slice(0, 3)

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
              style={{
                borderColor: `${accent}44`,
                backgroundColor: `${accent}12`,
                color: accent,
              }}
            >
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-gold-300 uppercase">
                Wandering Grind · Independent Workouts
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                Walk Your Own Road
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                Choose only from the Codex of Techniques. Independent work awards{' '}
                <span className="font-semibold text-gold-200">60% Base Souls</span>{' '}
                with full XP, mapped attribute gains, and full PR recognition —
                cross-class work never reduces XP or records.
              </p>
            </div>
          </div>
          <span className="rounded-full border border-gold-400/30 bg-gold-400/[0.08] px-3 py-1.5 text-[11px] font-semibold text-gold-200">
            60% Base Souls · full XP · full PRs
          </span>
        </div>

        {lastResult ? (
          <div className="mt-4 rounded-xl border border-tide-400/30 bg-tide-400/[0.07] px-4 py-3.5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-tide-200 uppercase">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {lastResult.prCount > 0
                    ? 'New Record Forged — Grind Logged'
                    : 'Wandering Grind Forged'}
                </p>
                <p className="mt-1 text-sm font-semibold text-bone-50">
                  {lastResult.title}
                </p>
                <p className="mt-1 text-xs text-bone-400">
                  +{lastResult.soulsAwarded} Souls · +{lastResult.xpAwarded} XP
                  {lastResult.prCount > 0
                    ? ` · ${lastResult.prCount} new record${lastResult.prCount === 1 ? '' : 's'}`
                    : ''}{' '}
                  · Added to the trainer feed.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('legends')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-bone-100 transition hover:border-gold-400/40"
                >
                  Legends &amp; Relics
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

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
              Never train through pain or injury — recover or deload first. You are
              not locked out: you can still log this Grind, and your coach will be
              alerted with a Low HP Workout warning.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
              Codex of Techniques
            </h3>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
              {filteredExercises.length}/{exerciseCodex.length} entries
            </span>
          </div>

          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-bone-500"
              aria-hidden="true"
            />
            <input
              id="grind-codex-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search official name or lore name…"
              aria-label="Search Codex of Techniques"
              className="w-full rounded-xl border border-white/10 bg-ash-950/70 py-2.5 pr-4 pl-10 text-sm text-bone-50 placeholder:text-bone-600 focus:border-ember-400/60 focus:ring-2 focus:ring-ember-500/20 focus:outline-none"
            />
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Affinity
              </span>
              {(
                [
                  { value: 'all', label: 'All' },
                  { value: 'primary', label: 'Primary 1.25x' },
                  { value: 'neutral', label: 'Neutral 1.00x' },
                  { value: 'cross-class', label: 'Cross-class 0.80x' },
                ] as Array<{ value: AffinityFilter; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={affinityFilter === option.value}
                  onClick={() => setAffinityFilter(option.value)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                    affinityFilter === option.value
                      ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                      : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Equipment
              </span>
              <button
                type="button"
                aria-pressed={equipmentFilter === 'all'}
                onClick={() => setEquipmentFilter('all')}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                  equipmentFilter === 'all'
                    ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                    : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                }`}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={equipmentFilter === category}
                  onClick={() => setEquipmentFilter(category)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                    equipmentFilter === category
                      ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                      : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                  }`}
                >
                  {CATEGORY_LABELS[category]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Muscle
              </span>
              <button
                type="button"
                aria-pressed={muscleFilter === 'all'}
                onClick={() => setMuscleFilter('all')}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                  muscleFilter === 'all'
                    ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                    : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                }`}
              >
                All
              </button>
              {muscles.map((muscle) => (
                <button
                  key={muscle}
                  type="button"
                  aria-pressed={muscleFilter === muscle}
                  onClick={() => setMuscleFilter(muscle)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                    muscleFilter === muscle
                      ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                      : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                  }`}
                >
                  {muscle}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 max-h-[600px] space-y-2.5 overflow-y-auto pr-1 scrollbar-dark">
            {filteredExercises.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
                No Codex techniques match those filters. Clear a filter or try another
                search.
              </p>
            ) : (
              filteredExercises.map((exercise) => {
                const affinity = getWorkoutAffinity(
                  character.classId,
                  exercise.workoutType,
                  classes,
                )
                const added = slateIds.has(exercise.id)
                return (
                  <article
                    key={exercise.id}
                    className="rounded-xl border border-white/[0.06] bg-ash-950/35 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="font-display text-base font-bold tracking-wide text-bone-50">
                            {exercise.name}
                          </h4>
                          <AffinityBadge tier={affinity.tier} />
                        </div>
                        <p className="mt-0.5 text-[11px] text-bone-500 italic">
                          “{exercise.loreName}”
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-bone-400">
                          {exercise.description}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9px] font-semibold tracking-wide text-bone-500 uppercase">
                          <span className="rounded border border-white/[0.07] px-1.5 py-0.5">
                            {exercise.primaryMuscle}
                          </span>
                          <span className="rounded border border-white/[0.07] px-1.5 py-0.5">
                            {CATEGORY_LABELS[exercise.category]}
                          </span>
                          <span className="rounded border border-white/[0.07] px-1.5 py-0.5">
                            {exercise.difficulty}
                          </span>
                          <span className="rounded border border-gold-400/25 bg-gold-400/[0.06] px-1.5 py-0.5 text-gold-200">
                            Base {exercise.baseSouls ?? 35} Souls
                          </span>
                          {exercise.attributes.map((attribute) => (
                            <span
                              key={attribute}
                              className="rounded border border-ember-500/20 bg-ember-500/[0.06] px-1.5 py-0.5 text-ember-200"
                            >
                              {attribute}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addExercise(exercise)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition ${
                          added
                            ? 'cursor-not-allowed border border-tide-400/30 bg-tide-400/10 text-tide-200'
                            : 'border border-ember-400/40 bg-ember-500/10 text-ember-200 hover:bg-ember-500/20 hover:text-bone-50'
                        }`}
                      >
                        {added ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Added
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            Add to Grind
                          </>
                        )}
                      </button>
                    </div>
                  </article>
                )
              })
            )}
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                  <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                  The Grind Slate
                </p>
                <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                  Forge Independent Work
                </h3>
              </div>
              <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
                {slate.length} exercises
              </span>
            </div>

            {slate.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/35 px-4 py-8 text-center">
                <Dumbbell className="mx-auto h-6 w-6 text-bone-600" aria-hidden="true" />
                <p className="mt-2 text-sm font-semibold text-bone-300">
                  Your Grind Slate is empty
                </p>
                <p className="mx-auto mt-1 max-w-xs text-xs leading-relaxed text-bone-500">
                  Search the Codex of Techniques on the left and add exercises. No
                  free-text exercise entry is allowed — every movement is mapped to
                  attributes and PR rules.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {slate.map((item) => {
                  const exercise = exerciseCodex.find(
                    (entry) => entry.id === item.exerciseId,
                  )
                  if (!exercise) return null
                  const affinity = getWorkoutAffinity(
                    character.classId,
                    exercise.workoutType,
                    classes,
                  )
                  return (
                    <article
                      key={item.exerciseId}
                      className="rounded-xl border border-white/[0.07] bg-ash-950/40 p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display text-base font-bold text-bone-50">
                              {exercise.name}
                            </h4>
                            <AffinityBadge tier={affinity.tier} />
                          </div>
                          <p className="mt-0.5 text-[10px] text-bone-500">
                            {exercise.loreName} · {exercise.primaryMuscle}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeExercise(item.exerciseId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[10px] font-semibold text-bone-400 transition hover:border-crimson-500/40 hover:text-crimson-300"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          Remove
                        </button>
                      </div>

                      <div className="mt-3 space-y-2">
                        {item.sets.map((set, index) => (
                          <div
                            key={set.id}
                            className="flex flex-wrap items-end justify-between gap-2 rounded-lg border border-white/[0.06] bg-ash-950/40 px-2.5 py-2"
                          >
                            <span className="pb-2 text-[10px] font-semibold tracking-wide text-bone-500 uppercase">
                              Set {index + 1}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                              {set.modality === 'strength' ? (
                                <>
                                  <NumberStepper
                                    label={`Set ${index + 1} weight`}
                                    value={set.weightKg}
                                    onChange={(value) =>
                                      updateSet(item.exerciseId, set.id, {
                                        weightKg: value,
                                      })
                                    }
                                    step={2.5}
                                    min={0}
                                    max={600}
                                    suffix=" kg"
                                    size="sm"
                                  />
                                  <NumberStepper
                                    label={`Set ${index + 1} reps`}
                                    value={set.reps}
                                    onChange={(value) =>
                                      updateSet(item.exerciseId, set.id, {
                                        reps: value,
                                      })
                                    }
                                    step={1}
                                    min={0}
                                    max={200}
                                    size="sm"
                                  />
                                </>
                              ) : (
                                <>
                                  <NumberStepper
                                    label={`Set ${index + 1} duration`}
                                    value={set.durationMinutes}
                                    onChange={(value) =>
                                      updateSet(item.exerciseId, set.id, {
                                        durationMinutes: value,
                                      })
                                    }
                                    step={1}
                                    min={0}
                                    max={360}
                                    suffix=" min"
                                    size="sm"
                                  />
                                  {set.modality === 'cardio' ? (
                                    <NumberStepper
                                      label={`Set ${index + 1} distance`}
                                      value={set.distanceKm}
                                      onChange={(value) =>
                                        updateSet(item.exerciseId, set.id, {
                                          distanceKm: value,
                                        })
                                      }
                                      step={0.5}
                                      min={0}
                                      max={200}
                                      suffix=" km"
                                      size="sm"
                                      formatValue={(value) =>
                                        `${Number.isInteger(value) ? value : value.toFixed(1)} km`
                                      }
                                    />
                                  ) : null}
                                </>
                              )}
                              <button
                                type="button"
                                disabled={item.sets.length <= 1}
                                onClick={() => removeSet(item.exerciseId, set.id)}
                                aria-label={`Remove set ${index + 1}`}
                                className="rounded-md p-1.5 text-bone-500 transition hover:bg-white/[0.05] hover:text-crimson-300 disabled:cursor-not-allowed disabled:opacity-30"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => addSet(item.exerciseId, exercise)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-bone-300 transition hover:border-ember-400/40 hover:text-bone-50"
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        Add Set
                      </button>
                    </article>
                  )
                })}
              </div>
            )}

            {previewRows.length > 0 ? (
              <div className="mt-4 rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold tracking-[0.18em] text-gold-300 uppercase">
                    Preview · Independent Rate 60%
                  </p>
                  <p className="font-mono text-sm font-bold text-gold-200">
                    +{previewSouls} Souls · +{previewXp} XP
                  </p>
                </div>
                <ul className="mt-2 space-y-1 text-[10px] text-bone-400">
                  {previewRows.map((row) => (
                    <li key={row.exercise.id} className="flex items-center justify-between gap-2">
                      <span>
                        {row.exercise.name} · {row.breakdown.affinityTier} ·{' '}
                        {row.breakdown.total} Souls
                      </span>
                      <span className="font-mono text-bone-500">
                        base {row.effortBase} → {row.reducedBase} (60%)
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10px] text-bone-500">
                  Attribute gains:{' '}
                  {Object.entries(attributeGains)
                    .map(([key, value]) => `${key} +${value}`)
                    .join(' · ') || '—'}{' '}
                  · PRs and achievements detected automatically.
                </p>
              </div>
            ) : null}

            <div className="mt-4">
              <label
                htmlFor="grind-evidence-url"
                className="block text-xs font-semibold text-bone-200"
              >
                Evidence Video URL (optional)
              </label>
              <input
                id="grind-evidence-url"
                type="url"
                placeholder="https://www.youtube.com/watch?v=…"
                value={evidenceUrl}
                onChange={(event) => setEvidenceUrl(event.target.value)}
                aria-invalid={evidenceInvalid}
                className={`mt-1.5 w-full rounded-xl border bg-ash-950/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
                  evidenceInvalid
                    ? 'border-crimson-500/60'
                    : 'border-white/10 focus:border-ember-400/60'
                }`}
              />
              {evidenceInvalid ? (
                <p className="mt-1.5 text-[11px] text-crimson-300">
                  Invalid link — use YouTube watch / youtu.be / shorts or another safe
                  http(s) URL.
                </p>
              ) : evidenceSafe ? (
                <p id="grind-evidence-help" className="mt-1.5 text-[11px] text-tide-300">
                  Valid {evidenceSafe.provider === 'youtube' ? 'YouTube' : 'external'}{' '}
                  evidence link.
                </p>
              ) : null}
            </div>

            <div className="mt-3">
              <label htmlFor="grind-notes" className="block text-xs font-semibold text-bone-200">
                Notes (optional)
              </label>
              <textarea
                id="grind-notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="How did the independent work feel?"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-ash-950/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:border-ember-400/60 focus:ring-2 focus:ring-ember-500/20 focus:outline-none"
              />
            </div>

            {formError ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {formError}
              </p>
            ) : null}

            <button
              type="button"
              onClick={submitGrind}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 to-gold-400 px-4 py-3 text-sm font-bold text-ash-950 shadow-lg shadow-gold-500/15 transition hover:from-gold-200 hover:to-gold-300"
            >
              <Flame className="h-4 w-4" aria-hidden="true" />
              Forge Independent Workout
            </button>
            <p className="mt-2 text-center text-[10px] leading-relaxed text-bone-500">
              Idempotent request guard: a duplicate submission never grants Souls, XP,
              stats, or PRs twice. Independent logs appear in the trainer feed.
            </p>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
                Recent Independent Logs
              </h3>
              <Zap className="h-4 w-4 text-gold-300" aria-hidden="true" />
            </div>
            {recentGrinds.length === 0 ? (
              <p className="mt-3 text-xs text-bone-500">
                No independent workouts logged yet.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {recentGrinds.map((log) => (
                  <li
                    key={log.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-bone-100">
                        {log.title}
                      </p>
                      <p className="mt-0.5 text-[10px] text-bone-500">
                        {formatDateTime(log.performedAt)} · {log.totalSets} sets ·{' '}
                        {log.totalVolumeKg > 0
                          ? `${log.totalVolumeKg.toLocaleString('en-US')} kg`
                          : `${log.totalDistanceKm} km`}
                      </p>
                    </div>
                    <span className="shrink-0 text-right font-mono text-[11px] text-gold-200">
                      +{log.soulsAwarded}
                      <span className="block text-[9px] text-bone-500">Souls</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {recentGrinds.length > 0 ? (
              <p className="mt-3 text-[10px] leading-relaxed text-bone-500">
                Latest set targets:{' '}
                {formatSetSummary(
                  recentGrinds[0].exercises[0]?.sets[0] ?? {
                    id: 'none',
                  },
                )}
                . Switch to the Coach Console via Switch Role to see these in the trainer
                feed.
              </p>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  )
}
