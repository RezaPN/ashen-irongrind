import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Flame,
  Plus,
  Search,
  Timer,
  TriangleAlert,
  X,
} from 'lucide-react'
import type {
  Exercise,
  TrainingFocus,
  WorkoutProgram,
  WorkoutType,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import { createId } from '../../../utils/id'

type Modality = 'strength' | 'cardio' | 'duration'
type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface DraftSet {
  id: string
  label: string
  isWarmup: boolean
  weightKg: string
  reps: string
  durationMinutes: string
  distanceKm: string
  rpe: string
  restSeconds: string
}

interface DraftExercise {
  id: string
  exerciseId: string
  notes: string
  sets: DraftSet[]
}

interface DraftSession {
  id: string
  dayLabel: string
  title: string
  focus: string
  workoutType: WorkoutType
  estimatedMinutes: string
  soulsReward: string
  exercises: DraftExercise[]
}

interface DraftProgram {
  id: string
  title: string
  archetype: TrainingFocus
  description: string
  weeks: string
  sessionsPerWeek: string
  characterId: string | null
  isTemplate: boolean
  createdAt?: string
  sessions: DraftSession[]
}

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'
const SMALL_INPUT_CLASS =
  'w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

const ARCHETYPES: Array<{ value: TrainingFocus; label: string }> = [
  { value: 'powerlifting', label: 'Powerlifting' },
  { value: 'bodybuilding', label: 'Bodybuilding' },
  { value: 'running', label: 'Running' },
  { value: 'hybrid', label: 'Hybrid' },
]

const WORKOUT_TYPES: Array<{ value: WorkoutType; label: string }> = [
  { value: 'strength', label: 'Strength' },
  { value: 'hypertrophy', label: 'Hypertrophy' },
  { value: 'endurance', label: 'Endurance' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'hybrid', label: 'Hybrid' },
]

function numToStr(value?: number | null): string {
  return value != null ? String(value) : ''
}

function optionalNumber(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function numberOr(value: string, fallback: number): number {
  const parsed = optionalNumber(value)
  return parsed ?? fallback
}

function getModality(exercise?: Exercise): Modality {
  if (!exercise) return 'strength'
  if (exercise.category === 'cardio') return 'cardio'
  if (exercise.category === 'mobility' || exercise.id === 'ex-plank') return 'duration'
  return 'strength'
}

function defaultRestSeconds(
  workoutType: WorkoutType,
  isWarmup: boolean,
  label: string,
): number {
  if (isWarmup) return 75
  if (label.toLowerCase().includes('top set')) return 240
  if (label.toLowerCase().includes('back-off')) return 180
  if (workoutType === 'hypertrophy') return 75
  if (workoutType === 'endurance') return 60
  if (workoutType === 'mobility') return 30
  if (workoutType === 'strength') return 150
  return 90
}

function roundToHalfStep(value: number): number {
  return Math.round(value / 2.5) * 2.5
}

function createDraftSet(
  modality: Modality,
  workoutType: WorkoutType,
  label: string,
  isWarmup: boolean,
  overrides: Partial<DraftSet> = {},
): DraftSet {
  return {
    id: createId('SET'),
    label,
    isWarmup,
    weightKg: modality === 'strength' ? '40' : '',
    reps: modality === 'strength' ? '8' : '',
    durationMinutes: modality === 'strength' ? '' : modality === 'cardio' ? '30' : '20',
    distanceKm: modality === 'cardio' ? '5' : '',
    rpe: modality === 'cardio' ? '6' : '8',
    restSeconds: String(defaultRestSeconds(workoutType, isWarmup, label)),
    ...overrides,
  }
}

function createDraftExercise(
  exercise: Exercise,
  workoutType: WorkoutType,
): DraftExercise {
  const modality = getModality(exercise)
  let defaultWeight = ''
  if (modality === 'strength') {
    if (exercise.category === 'barbell') defaultWeight = '40'
    else if (exercise.category === 'dumbbell') defaultWeight = '15'
    else if (exercise.category === 'cable') defaultWeight = '20'
    else if (exercise.category === 'machine') defaultWeight = '50'
  }
  const firstSet =
    exercise.id === 'ex-plank'
      ? createDraftSet('duration', workoutType, 'Working Set', false, {
          durationMinutes: '1',
          rpe: '7',
          restSeconds: '60',
        })
      : createDraftSet(modality, workoutType, 'Working Set', false, {
          weightKg: defaultWeight,
          reps: modality === 'strength' ? '8' : '',
          durationMinutes: modality === 'duration' ? '20' : modality === 'cardio' ? '30' : '',
          distanceKm: modality === 'cardio' ? '5' : '',
        })
  return {
    id: createId('WEX'),
    exerciseId: exercise.id,
    notes: '',
    sets: [firstSet],
  }
}

function createDraftSession(index: number, workoutType: WorkoutType): DraftSession {
  return {
    id: createId('SESS'),
    dayLabel: `Day ${index}`,
    title: `Day ${index} — New Session`,
    focus: 'Full Body',
    workoutType,
    estimatedMinutes: '45',
    soulsReward: '120',
    exercises: [],
  }
}

function draftFromProgram(program: WorkoutProgram): DraftProgram {
  return {
    id: program.id,
    title: program.title,
    archetype: program.archetype,
    description: program.description,
    weeks: String(program.weeks),
    sessionsPerWeek: String(program.sessionsPerWeek),
    characterId: program.characterId,
    isTemplate: program.isTemplate,
    createdAt: program.createdAt,
    sessions: program.sessions.map((session) => ({
      id: session.id,
      dayLabel: session.dayLabel,
      title: session.title,
      focus: session.focus,
      workoutType: session.workoutType,
      estimatedMinutes: String(session.estimatedMinutes),
      soulsReward: String(session.soulsReward),
      exercises: session.exercises.map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        notes: exercise.notes ?? '',
        sets: exercise.sets.map((set) => ({
          id: set.id,
          label: set.label ?? '',
          isWarmup: Boolean(set.isWarmup),
          weightKg: numToStr(set.weightKg),
          reps: numToStr(set.reps),
          durationMinutes: numToStr(set.durationMinutes),
          distanceKm: numToStr(set.distanceKm),
          rpe: numToStr(set.rpe),
          restSeconds: numToStr(set.restSeconds),
        })),
      })),
    })),
  }
}

function createEmptyDraft(): DraftProgram {
  const firstSession = createDraftSession(1, 'strength')
  return {
    id: createId('PROG'),
    title: 'New Program',
    archetype: 'powerlifting',
    description: '',
    weeks: '8',
    sessionsPerWeek: '1',
    characterId: null,
    isTemplate: true,
    sessions: [firstSession],
  }
}

function getRampPreview(sets: DraftSet[]): string | null {
  const warmups = sets
    .filter((set) => set.isWarmup)
    .map((set) => optionalNumber(set.weightKg))
    .filter((value): value is number => typeof value === 'number' && value > 0)
  const firstWorking = sets.find(
    (set) => !set.isWarmup && (optionalNumber(set.weightKg) ?? 0) > 0,
  )
  const topWeight = firstWorking ? optionalNumber(firstWorking.weightKg) : undefined
  const weights = topWeight ? [...warmups, topWeight] : warmups
  if (weights.length < 2) return null
  return `${weights.map((value) => (Number.isInteger(value) ? value : value.toFixed(1))).join(' → ')} kg`
}

function applyProgressiveRamp(
  sets: DraftSet[],
  exercise: Exercise,
  workoutType: WorkoutType,
): DraftSet[] {
  const working = sets.filter((set) => !set.isWarmup)
  const existingTop = optionalNumber(working[0]?.weightKg ?? '')
  const topWeight =
    existingTop && existingTop > 0 ? existingTop : exercise.id === 'ex-deadlift' ? 140 : 100
  const weights = [0.64, 0.71, 0.86].map((percent) =>
    roundToHalfStep(topWeight * percent),
  )
  const repsForWarmups = ['5', '3', '2']
  const warmups = weights.map((weight, index) =>
    createDraftSet('strength', workoutType, `Warm-up ${index + 1}`, true, {
      weightKg: String(weight),
      reps: repsForWarmups[index],
      rpe: '',
      restSeconds: '75',
    }),
  )
  if (working.length === 0) {
    const topSet = createDraftSet('strength', workoutType, 'Top Set', false, {
      weightKg: String(roundToHalfStep(topWeight)),
      reps: '5',
      rpe: '8.5',
      restSeconds: '240',
    })
    return [...warmups, topSet]
  }
  const updatedWorking = working.map((set, index) => {
    if (index !== 0) return set
    const isGenericLabel = /^(working set|set\s*\d+)$/i.test(set.label.trim())
    const nextLabel = set.label.trim() && !isGenericLabel ? set.label : 'Top Set'
    const currentRest = optionalNumber(set.restSeconds)
    const nextRest =
      currentRest && currentRest !== 150 && currentRest !== 75
        ? set.restSeconds
        : '240'
    return { ...set, label: nextLabel, restSeconds: nextRest }
  })
  return [...warmups, ...updatedWorking]
}

function draftToSaveInput(draft: DraftProgram) {
  return {
    id: draft.id,
    title: draft.title,
    archetype: draft.archetype,
    description: draft.description,
    weeks: numberOr(draft.weeks, 8),
    sessionsPerWeek: numberOr(draft.sessionsPerWeek, draft.sessions.length),
    characterId: draft.characterId,
    isTemplate: draft.isTemplate,
    createdAt: draft.createdAt,
    sessions: draft.sessions.map((session) => ({
      id: session.id,
      dayLabel: session.dayLabel,
      title: session.title,
      focus: session.focus,
      workoutType: session.workoutType,
      estimatedMinutes: numberOr(session.estimatedMinutes, 45),
      soulsReward: numberOr(session.soulsReward, 0),
      exercises: session.exercises.map((exercise) => ({
        id: exercise.id,
        exerciseId: exercise.exerciseId,
        notes: exercise.notes,
        sets: exercise.sets.map((set) => ({
          id: set.id,
          label: set.label,
          isWarmup: set.isWarmup,
          weightKg: optionalNumber(set.weightKg),
          reps: optionalNumber(set.reps),
          durationMinutes: optionalNumber(set.durationMinutes),
          distanceKm: optionalNumber(set.distanceKm),
          rpe: optionalNumber(set.rpe),
          restSeconds: optionalNumber(set.restSeconds),
        })),
      })),
    })),
  }
}

function getShortSessionTitle(session: DraftSession): string {
  const parts = session.title
    .split('—')
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
  if (
    parts.length > 1 &&
    parts[0].toLowerCase() !== session.dayLabel.trim().toLowerCase()
  ) {
    return parts[0]
  }
  return session.title.trim() || 'Untitled Session'
}

export function ProgramBuilderTab() {
  const workoutPrograms = useWorldStore((state) => state.workoutPrograms)
  const characters = useWorldStore((state) => state.characters)
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const saveWorkoutProgram = useWorldStore((state) => state.saveWorkoutProgram)

  const firstProgram = workoutPrograms[0]
  const [draft, setDraft] = useState<DraftProgram>(() =>
    firstProgram ? draftFromProgram(firstProgram) : createEmptyDraft(),
  )
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<{ status: SaveStatus; message: string }>({
    status: 'saved',
    message: 'Loaded from WorldState',
  })
  const [activeSessionId, setActiveSessionId] = useState(
    () => firstProgram?.sessions[0]?.id ?? '',
  )
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(
    () => firstProgram?.sessions[0]?.exercises[0]?.id ?? null,
  )
  const [pickerSearch, setPickerSearch] = useState('')

  useEffect(() => {
    if (!dirty) return
    setSaveState({ status: 'saving', message: 'Saving to WorldState…' })
    const timer = window.setTimeout(() => {
      const result = saveWorkoutProgram(draftToSaveInput(draft))
      if (result.ok) {
        setSaveState({ status: 'saved', message: 'Saved to WorldState' })
      } else {
        setSaveState({
          status: 'error',
          message: result.error ?? 'Program could not be saved.',
        })
      }
    }, 450)
    return () => window.clearTimeout(timer)
  }, [draft, dirty, saveWorkoutProgram])

  const activeSession =
    draft.sessions.find((session) => session.id === activeSessionId) ??
    draft.sessions[0] ??
    null
  const activeSessionIndex = activeSession
    ? draft.sessions.findIndex((session) => session.id === activeSession.id)
    : 0

  const updateDraft = (updater: (previous: DraftProgram) => DraftProgram) => {
    setDraft((previous) => updater(previous))
    setDirty(true)
  }

  const updateDraftField = (patch: Partial<DraftProgram>) => {
    updateDraft((previous) => ({ ...previous, ...patch }))
  }

  const updateSession = (sessionId: string, patch: Partial<DraftSession>) => {
    updateDraft((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) =>
        session.id === sessionId ? { ...session, ...patch } : session,
      ),
    }))
  }

  const selectSession = (sessionId: string) => {
    const session = draft.sessions.find((entry) => entry.id === sessionId)
    if (!session) return
    setActiveSessionId(session.id)
    setExpandedExerciseId(session.exercises[0]?.id ?? null)
  }

  const loadProgram = (program: WorkoutProgram) => {
    const next = draftFromProgram(program)
    setDraft(next)
    setDirty(false)
    setSaveState({ status: 'saved', message: 'Loaded from WorldState' })
    setActiveSessionId(next.sessions[0]?.id ?? '')
    setExpandedExerciseId(next.sessions[0]?.exercises[0]?.id ?? null)
    setPickerSearch('')
  }

  const startNewProgram = () => {
    const next = createEmptyDraft()
    setDraft(next)
    setDirty(false)
    setSaveState({
      status: 'idle',
      message: 'New draft — edits save live to WorldState',
    })
    setActiveSessionId(next.sessions[0]?.id ?? '')
    setExpandedExerciseId(null)
    setPickerSearch('')
  }

  const saveNow = () => {
    const result = saveWorkoutProgram(draftToSaveInput(draft))
    if (result.ok) {
      setDirty(false)
      setSaveState({ status: 'saved', message: 'Saved to WorldState' })
      pushToast({ tone: 'success', title: 'Program saved', message: result.message })
    } else {
      setSaveState({
        status: 'error',
        message: result.error ?? 'Program could not be saved.',
      })
      pushToast({ tone: 'error', title: 'Program not saved', message: result.error })
    }
  }

  const addSession = () => {
    const newSession = createDraftSession(draft.sessions.length + 1, 'strength')
    updateDraft((previous) => {
      const sessions = [...previous.sessions, newSession]
      return { ...previous, sessions, sessionsPerWeek: String(sessions.length) }
    })
    setActiveSessionId(newSession.id)
    setExpandedExerciseId(null)
  }

  const removeSession = (sessionId: string) => {
    if (draft.sessions.length <= 1) return
    const remaining = draft.sessions.filter((session) => session.id !== sessionId)
    updateDraft((previous) => {
      const sessions = previous.sessions.filter((session) => session.id !== sessionId)
      return { ...previous, sessions, sessionsPerWeek: String(sessions.length) }
    })
    if (activeSession?.id === sessionId) {
      const nextActive = remaining[0] ?? null
      setActiveSessionId(nextActive?.id ?? '')
      setExpandedExerciseId(nextActive?.exercises[0]?.id ?? null)
    }
  }

  const addExerciseToActiveSession = (exercise: Exercise) => {
    const targetId = activeSession?.id
    if (!targetId) return
    const session = draft.sessions.find((entry) => entry.id === targetId)
    if (!session) return
    const draftExercise = createDraftExercise(exercise, session.workoutType)
    updateDraft((previous) => ({
      ...previous,
      sessions: previous.sessions.map((entry) =>
        entry.id === targetId
          ? { ...entry, exercises: [...entry.exercises, draftExercise] }
          : entry,
      ),
    }))
    setExpandedExerciseId(draftExercise.id)
  }

  const removeExercise = (sessionId: string, exerciseId: string) => {
    const session = draft.sessions.find((entry) => entry.id === sessionId)
    const remaining = session
      ? session.exercises.filter((exercise) => exercise.id !== exerciseId)
      : []
    updateDraft((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              exercises: session.exercises.filter(
                (exercise) => exercise.id !== exerciseId,
              ),
            }
          : session,
      ),
    }))
    if (expandedExerciseId === exerciseId) {
      setExpandedExerciseId(remaining[0]?.id ?? null)
    }
  }

  const updateExerciseSets = (
    sessionId: string,
    exerciseId: string,
    updater: (sets: DraftSet[]) => DraftSet[],
  ) => {
    updateDraft((previous) => ({
      ...previous,
      sessions: previous.sessions.map((session) =>
        session.id === sessionId
          ? {
              ...session,
              exercises: session.exercises.map((exercise) =>
                exercise.id === exerciseId
                  ? { ...exercise, sets: updater(exercise.sets) }
                  : exercise,
              ),
            }
          : session,
      ),
    }))
  }

  const addSet = (session: DraftSession, exercise: DraftExercise) => {
    const codexEntry = exerciseCodex.find((entry) => entry.id === exercise.exerciseId)
    const modality = getModality(codexEntry)
    updateExerciseSets(session.id, exercise.id, (sets) => {
      const last = sets[sets.length - 1]
      const nextLabel = `Set ${sets.length + 1}`
      const next = createDraftSet(modality, session.workoutType, nextLabel, false, {
        weightKg: last?.weightKg ?? '',
        reps: last?.reps ?? '',
        durationMinutes: last?.durationMinutes ?? '',
        distanceKm: last?.distanceKm ?? '',
        rpe: last?.rpe ?? '',
        restSeconds: String(
          defaultRestSeconds(session.workoutType, false, nextLabel),
        ),
      })
      return [...sets, next]
    })
  }

  const addRamp = (session: DraftSession, exercise: DraftExercise) => {
    const codexEntry = exerciseCodex.find((entry) => entry.id === exercise.exerciseId)
    if (!codexEntry || getModality(codexEntry) !== 'strength') return
    updateExerciseSets(session.id, exercise.id, (sets) =>
      applyProgressiveRamp(sets, codexEntry, session.workoutType),
    )
  }

  const updateSet = (
    sessionId: string,
    exerciseId: string,
    setId: string,
    patch: Partial<DraftSet>,
  ) => {
    updateExerciseSets(sessionId, exerciseId, (sets) =>
      sets.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
    )
  }

  const removeSet = (sessionId: string, exerciseId: string, setId: string) => {
    updateExerciseSets(sessionId, exerciseId, (sets) =>
      sets.length <= 1 ? sets : sets.filter((set) => set.id !== setId),
    )
  }

  const codexQuery = pickerSearch.trim().toLowerCase()
  const pickerExercises = exerciseCodex
    .filter((exercise) => {
      if (!codexQuery) return true
      return (
        exercise.name.toLowerCase().includes(codexQuery) ||
        exercise.loreName.toLowerCase().includes(codexQuery) ||
        exercise.primaryMuscle.toLowerCase().includes(codexQuery) ||
        exercise.category.toLowerCase().includes(codexQuery)
      )
    })
    .slice(0, 10)

  const saveStatusStyles =
    saveState.status === 'saved'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : saveState.status === 'saving'
        ? 'border-sky-200 bg-sky-50 text-sky-700'
        : saveState.status === 'error'
          ? 'border-rose-200 bg-rose-50 text-rose-700'
          : 'border-slate-200 bg-slate-50 text-slate-600'

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">Program Library</h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${saveStatusStyles}`}
                role="status"
              >
                {saveState.status === 'error' ? (
                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                {saveState.message}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-stretch gap-2">
              {workoutPrograms.map((program) => {
                const assigned =
                  characters.find((character) => character.programId === program.id) ??
                  characters.find((character) => character.id === program.characterId)
                const active = draft.id === program.id
                return (
                  <button
                    key={program.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => loadProgram(program)}
                    className={`max-w-[260px] rounded-lg border px-3 py-2.5 text-left transition ${
                      active
                        ? 'border-teal-600 bg-teal-50/70 shadow-sm'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`block truncate text-xs font-semibold ${
                        active ? 'text-teal-900' : 'text-slate-800'
                      }`}
                    >
                      {program.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-slate-500">
                      {assigned ? assigned.name : 'Unassigned template'} ·{' '}
                      {program.sessions.length} sessions · {program.weeks}w
                    </span>
                  </button>
                )
              })}
              <button
                type="button"
                onClick={startNewProgram}
                className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New Program
              </button>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={saveNow}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              Save Now
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">Program Details</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="program-title" className="mb-1 block text-xs font-medium text-slate-600">
                  Program Title
                </label>
                <input
                  id="program-title"
                  type="text"
                  value={draft.title}
                  onChange={(event) => updateDraftField({ title: event.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="program-client" className="mb-1 block text-xs font-medium text-slate-600">
                  Assigned Client
                </label>
                <select
                  id="program-client"
                  value={draft.characterId ?? ''}
                  onChange={(event) =>
                    updateDraftField({ characterId: event.target.value || null })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="">Unassigned template</option>
                  {characters.map((character) => (
                    <option key={character.id} value={character.id}>
                      {character.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-1 lg:col-span-2">
                <label htmlFor="program-archetype" className="mb-1 block text-xs font-medium text-slate-600">
                  Focus / Archetype
                </label>
                <select
                  id="program-archetype"
                  value={draft.archetype}
                  onChange={(event) =>
                    updateDraftField({ archetype: event.target.value as TrainingFocus })
                  }
                  className={INPUT_CLASS}
                >
                  {ARCHETYPES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="program-weeks" className="mb-1 block text-xs font-medium text-slate-600">
                  Weeks
                </label>
                <input
                  id="program-weeks"
                  type="number"
                  min={1}
                  max={52}
                  value={draft.weeks}
                  onChange={(event) => updateDraftField({ weeks: event.target.value })}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="program-frequency" className="mb-1 block text-xs font-medium text-slate-600">
                  Sessions / Week
                </label>
                <input
                  id="program-frequency"
                  type="number"
                  min={1}
                  max={7}
                  value={draft.sessionsPerWeek}
                  onChange={(event) =>
                    updateDraftField({ sessionsPerWeek: event.target.value })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-2">
                <label htmlFor="program-assignment-note" className="mb-1 block text-xs font-medium text-slate-600">
                  Active Assignment
                </label>
                <p
                  id="program-assignment-note"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600"
                >
                  {draft.characterId
                    ? `Assigned to ${
                        characters.find((character) => character.id === draft.characterId)
                          ?.name ?? 'client'
                      } — becomes their active Oath Contract program.`
                    : 'Unassigned template — pick a client to assign.'}
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-6">
                <label htmlFor="program-description" className="mb-1 block text-xs font-medium text-slate-600">
                  Description
                </label>
                <textarea
                  id="program-description"
                  rows={2}
                  value={draft.description}
                  onChange={(event) =>
                    updateDraftField({ description: event.target.value })
                  }
                  placeholder="What is this program building?"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">Weekly Sessions</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Pick a day below — the editor and Codex Picker target follow your selection automatically.
                  </p>
                </div>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  {draft.sessions.length} {draft.sessions.length === 1 ? 'session' : 'sessions'}
                </span>
              </div>

              <div
                role="group"
                aria-label="Weekly day sessions"
                className="mt-3 flex items-stretch gap-2 overflow-x-auto pb-1"
              >
                {draft.sessions.map((session, sessionIndex) => {
                  const isSelected = activeSession?.id === session.id
                  const shortTitle = getShortSessionTitle(session)
                  return (
                    <button
                      key={session.id}
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`${session.dayLabel || `Day ${sessionIndex + 1}`} · ${session.title} · ${session.exercises.length} exercise${session.exercises.length === 1 ? '' : 's'}`}
                      onClick={() => selectSession(session.id)}
                      className={`min-w-[178px] max-w-[240px] shrink-0 rounded-xl border px-3 py-2.5 text-left transition ${
                        isSelected
                          ? 'border-teal-600 bg-teal-50/80 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-teal-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span
                          className={`truncate text-[10px] font-bold tracking-[0.14em] uppercase ${
                            isSelected ? 'text-teal-700' : 'text-slate-500'
                          }`}
                        >
                          {session.dayLabel || `Day ${sessionIndex + 1}`}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                            isSelected
                              ? 'bg-teal-700 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {session.exercises.length} ex
                        </span>
                      </span>
                      <span
                        className={`mt-1 block truncate text-xs font-semibold ${
                          isSelected ? 'text-teal-950' : 'text-slate-800'
                        }`}
                        title={session.title}
                      >
                        {shortTitle}
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                        {session.exercises.length === 0
                          ? 'No exercises yet'
                          : `${session.exercises.length} exercise${session.exercises.length === 1 ? '' : 's'} · ${session.workoutType}`}
                      </span>
                    </button>
                  )
                })}
                <button
                  type="button"
                  onClick={addSession}
                  className="inline-flex min-w-[132px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Session
                </button>
              </div>
            </div>

            {activeSession ? (
              <article className="rounded-xl border border-teal-400 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-teal-700 uppercase">
                      Selected Session
                    </span>
                    <input
                      aria-label={`Session ${activeSessionIndex + 1} day label`}
                      type="text"
                      value={activeSession.dayLabel}
                      onChange={(event) =>
                        updateSession(activeSession.id, {
                          dayLabel: event.target.value,
                        })
                      }
                      className={`${SMALL_INPUT_CLASS} w-24`}
                    />
                    <input
                      aria-label={`Session ${activeSessionIndex + 1} title`}
                      type="text"
                      value={activeSession.title}
                      onChange={(event) =>
                        updateSession(activeSession.id, { title: event.target.value })
                      }
                      className={`${SMALL_INPUT_CLASS} w-64 font-semibold`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={draft.sessions.length <= 1}
                    onClick={() => removeSession(activeSession.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    Remove Session
                  </button>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Focus
                    </label>
                    <input
                      type="text"
                      value={activeSession.focus}
                      onChange={(event) =>
                        updateSession(activeSession.id, { focus: event.target.value })
                      }
                      className={SMALL_INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Workout Type
                    </label>
                    <select
                      value={activeSession.workoutType}
                      onChange={(event) =>
                        updateSession(activeSession.id, {
                          workoutType: event.target.value as WorkoutType,
                        })
                      }
                      className={SMALL_INPUT_CLASS}
                    >
                      {WORKOUT_TYPES.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Est. Minutes
                    </label>
                    <input
                      type="number"
                      min={5}
                      value={activeSession.estimatedMinutes}
                      onChange={(event) =>
                        updateSession(activeSession.id, {
                          estimatedMinutes: event.target.value,
                        })
                      }
                      className={SMALL_INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Base Souls
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={activeSession.soulsReward}
                      onChange={(event) =>
                        updateSession(activeSession.id, {
                          soulsReward: event.target.value,
                        })
                      }
                      className={SMALL_INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                      Exercises
                    </label>
                    <div className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-600">
                      {activeSession.exercises.length} in session
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-3">
                  {activeSession.exercises.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                      No exercises yet. Use the Codex of Techniques picker to add one to{' '}
                      {activeSession.dayLabel}.
                    </p>
                  ) : (
                    activeSession.exercises.map((exercise) => {
                        const codexEntry = exerciseCodex.find(
                          (entry) => entry.id === exercise.exerciseId,
                        )
                        const modality = getModality(codexEntry)
                        const rampPreview = getRampPreview(exercise.sets)
                        const isExpanded = expandedExerciseId === exercise.id
                        const panelId = `program-exercise-panel-${exercise.id}`
                        return (
                          <div
                            key={exercise.id}
                            className={`rounded-lg border bg-slate-50/50 transition ${
                              isExpanded
                                ? 'border-teal-300 shadow-sm'
                                : 'border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 p-3">
                              <button
                                type="button"
                                aria-expanded={isExpanded}
                                aria-controls={panelId}
                                onClick={() =>
                                  setExpandedExerciseId(isExpanded ? null : exercise.id)
                                }
                                className="flex min-w-0 flex-1 items-start gap-2 text-left"
                              >
                                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500">
                                  {isExpanded ? (
                                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                  ) : (
                                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  )}
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate text-sm font-semibold text-slate-900">
                                      {codexEntry?.name ?? exercise.exerciseId}
                                    </span>
                                    <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                      {exercise.sets.length}{' '}
                                      {exercise.sets.length === 1 ? 'set' : 'sets'}
                                    </span>
                                    {rampPreview ? (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                                        <Flame className="h-3 w-3" aria-hidden="true" />
                                        Ramp {rampPreview}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                                    {codexEntry?.loreName ?? 'Codex exercise'} ·{' '}
                                    {codexEntry?.primaryMuscle ?? '—'} ·{' '}
                                    {codexEntry?.category ?? '—'}
                                  </span>
                                </span>
                              </button>
                              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                {modality === 'strength' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setExpandedExerciseId(exercise.id)
                                      addRamp(activeSession, exercise)
                                    }}
                                    className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-50"
                                  >
                                    <Flame className="h-3 w-3" aria-hidden="true" />
                                    Add Warm-up Ramp
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  onClick={() => removeExercise(activeSession.id, exercise.id)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                                >
                                  <X className="h-3 w-3" aria-hidden="true" />
                                  Remove Exercise
                                </button>
                              </div>
                            </div>

                            {isExpanded ? (
                              <div id={panelId} className="border-t border-slate-200 p-3 pt-3">
                                <div className="space-y-2">
                              {exercise.sets.map((set, setIndex) => (
                                <div
                                  key={set.id}
                                  className="grid gap-2 rounded-md border border-slate-200 bg-white p-2.5 sm:grid-cols-12"
                                >
                                  <div className="sm:col-span-2">
                                    <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                      Label
                                    </label>
                                    <input
                                      aria-label={`Set ${setIndex + 1} label`}
                                      type="text"
                                      value={set.label}
                                      onChange={(event) =>
                                        updateSet(activeSession.id, exercise.id, set.id, {
                                          label: event.target.value,
                                        })
                                      }
                                      placeholder="Top Set"
                                      className={SMALL_INPUT_CLASS}
                                    />
                                  </div>

                                  {modality === 'strength' ? (
                                    <>
                                      <div className="sm:col-span-2">
                                        <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                          Weight (kg)
                                        </label>
                                        <input
                                          aria-label={`Set ${setIndex + 1} weight kg`}
                                          type="number"
                                          min={0}
                                          step={0.5}
                                          value={set.weightKg}
                                          onChange={(event) =>
                                            updateSet(activeSession.id, exercise.id, set.id, {
                                              weightKg: event.target.value,
                                            })
                                          }
                                          className={SMALL_INPUT_CLASS}
                                        />
                                      </div>
                                      <div className="sm:col-span-2">
                                        <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                          Reps
                                        </label>
                                        <input
                                          aria-label={`Set ${setIndex + 1} reps`}
                                          type="number"
                                          min={0}
                                          step={1}
                                          value={set.reps}
                                          onChange={(event) =>
                                            updateSet(activeSession.id, exercise.id, set.id, {
                                              reps: event.target.value,
                                            })
                                          }
                                          className={SMALL_INPUT_CLASS}
                                        />
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="sm:col-span-2">
                                        <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                          Duration (min)
                                        </label>
                                        <input
                                          aria-label={`Set ${setIndex + 1} duration minutes`}
                                          type="number"
                                          min={0}
                                          step={1}
                                          value={set.durationMinutes}
                                          onChange={(event) =>
                                            updateSet(activeSession.id, exercise.id, set.id, {
                                              durationMinutes: event.target.value,
                                            })
                                          }
                                          className={SMALL_INPUT_CLASS}
                                        />
                                      </div>
                                      {modality === 'cardio' ? (
                                        <div className="sm:col-span-2">
                                          <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                            Distance (km)
                                          </label>
                                          <input
                                            aria-label={`Set ${setIndex + 1} distance km`}
                                            type="number"
                                            min={0}
                                            step={0.1}
                                            value={set.distanceKm}
                                            onChange={(event) =>
                                              updateSet(activeSession.id, exercise.id, set.id, {
                                                distanceKm: event.target.value,
                                              })
                                            }
                                            className={SMALL_INPUT_CLASS}
                                          />
                                        </div>
                                      ) : null}
                                    </>
                                  )}

                                  <div className="sm:col-span-1">
                                    <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                      RPE
                                    </label>
                                    <input
                                      aria-label={`Set ${setIndex + 1} RPE`}
                                      type="number"
                                      min={1}
                                      max={10}
                                      step={0.5}
                                      value={set.rpe}
                                      onChange={(event) =>
                                        updateSet(activeSession.id, exercise.id, set.id, {
                                          rpe: event.target.value,
                                        })
                                      }
                                      className={SMALL_INPUT_CLASS}
                                    />
                                  </div>
                                  <div className="sm:col-span-2">
                                    <label className="mb-0.5 block text-[9px] font-semibold tracking-wide text-slate-500 uppercase">
                                      Rest (s)
                                    </label>
                                    <input
                                      aria-label={`Set ${setIndex + 1} rest seconds`}
                                      type="number"
                                      min={0}
                                      step={5}
                                      value={set.restSeconds}
                                      onChange={(event) =>
                                        updateSet(activeSession.id, exercise.id, set.id, {
                                          restSeconds: event.target.value,
                                        })
                                      }
                                      className={SMALL_INPUT_CLASS}
                                    />
                                  </div>
                                  <div className="flex items-end justify-between gap-1.5 sm:col-span-3">
                                    <label className="flex cursor-pointer items-center gap-1.5 pb-2 text-[11px] font-medium text-slate-600">
                                      <input
                                        type="checkbox"
                                        checked={set.isWarmup}
                                        onChange={(event) =>
                                          updateSet(activeSession.id, exercise.id, set.id, {
                                            isWarmup: event.target.checked,
                                          })
                                        }
                                        className="h-3.5 w-3.5 accent-teal-700"
                                      />
                                      Warm-up
                                    </label>
                                    <button
                                      type="button"
                                      disabled={exercise.sets.length <= 1}
                                      onClick={() =>
                                        removeSet(activeSession.id, exercise.id, set.id)
                                      }
                                      aria-label={`Remove set ${setIndex + 1}`}
                                      className="mb-1 rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => addSet(activeSession, exercise)}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                              >
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                Add Set
                              </button>
                              <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                                <Timer className="h-3 w-3" aria-hidden="true" />
                                Recommended rest auto-filled per set — warm-ups 75s, top sets 240s, back-offs 180s.
                              </span>
                            </div>
                              </div>
                            ) : null}
                          </div>
                        )
                      })
                    )}
                  </div>
                </article>
            ) : null}
          </section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Codex Picker</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Exercises can only be added from the Codex of Techniques.
                </p>
              </div>
              <Dumbbell className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </div>

            <p className="mt-2.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-[11px] font-medium text-teal-800">
              Adding to:{' '}
              {activeSession
                ? `${activeSession.dayLabel} · ${activeSession.title}`
                : 'Add a session first'}
            </p>

            <div className="relative mt-3">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="program-codex-search"
                type="search"
                value={pickerSearch}
                onChange={(event) => setPickerSearch(event.target.value)}
                placeholder="Search name, lore, muscle…"
                aria-label="Search Codex of Techniques"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>

            <ul className="mt-3 max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {pickerExercises.length === 0 ? (
                <li className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
                  No Codex techniques match that search.
                </li>
              ) : (
                pickerExercises.map((exercise) => (
                  <li
                    key={exercise.id}
                    className="rounded-lg border border-slate-200 bg-white p-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {exercise.name}
                        </p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-500 italic">
                          “{exercise.loreName}”
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500">
                          {exercise.primaryMuscle} · {exercise.category} ·{' '}
                          {exercise.workoutType}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!activeSession}
                        onClick={() => addExerciseToActiveSession(exercise)}
                        aria-label={`Add ${exercise.name} to ${activeSession?.title ?? 'session'}`}
                        className="shrink-0 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Add
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-xs font-semibold text-slate-900">Live Save</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Every edit auto-saves back to <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] text-slate-700">useWorldStore</code>{' '}
              after a short debounce. Assigning a client makes this their active
              Oath Contract program instantly.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${saveStatusStyles}`}
              >
                {saveState.status === 'error' ? (
                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                {saveState.message}
              </span>
              <button
                type="button"
                onClick={saveNow}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
              >
                Save Now
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
