import type {
  Exercise,
  PerformedSet,
  WorkoutLog,
  WorkoutLogExercise,
} from '../types'
import {
  addDays,
  formatShortDateKey,
  getWeekKey,
  parseDateKey,
  toDateKey,
} from '../utils/date'
import { calculateEpleyOneRm } from './prs'

export interface WorkoutSummary {
  totalSets: number
  totalVolumeKg: number
  totalDistanceKm: number
  durationMinutes: number
}

export function summarizeSets(sets: readonly PerformedSet[]): WorkoutSummary {
  const completed = sets.filter((set) => set.completed)
  const working = completed.filter((set) => !set.isWarmup)
  const effective = working.length > 0 ? working : completed

  const totalVolumeKg = effective.reduce(
    (total, set) =>
      total + (set.weightKg ?? 0) * (set.reps ?? 0),
    0,
  )
  const totalDistanceKm = effective.reduce(
    (total, set) => total + (set.distanceKm ?? 0),
    0,
  )
  const durationMinutes = effective.reduce(
    (total, set) => total + (set.durationMinutes ?? 0),
    0,
  )

  return {
    totalSets: working.length,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalDistanceKm: Math.round(totalDistanceKm * 100) / 100,
    durationMinutes: Math.round(durationMinutes),
  }
}

export function summarizeExercises(
  exercises: readonly WorkoutLogExercise[],
): WorkoutSummary {
  const total: WorkoutSummary = {
    totalSets: 0,
    totalVolumeKg: 0,
    totalDistanceKm: 0,
    durationMinutes: 0,
  }
  for (const exercise of exercises) {
    const summary = summarizeSets(exercise.sets)
    total.totalSets += summary.totalSets
    total.totalVolumeKg += summary.totalVolumeKg
    total.totalDistanceKm += summary.totalDistanceKm
    total.durationMinutes += summary.durationMinutes
  }
  total.totalDistanceKm = Math.round(total.totalDistanceKm * 100) / 100
  return total
}

export function getPreviousExerciseSets(
  logs: readonly WorkoutLog[],
  characterId: string,
  exerciseId: string,
  excludeLogId?: string,
): PerformedSet[] | null {
  const candidates = logs
    .filter(
      (log) =>
        log.characterId === characterId &&
        log.id !== excludeLogId &&
        log.status !== 'needs_revision' &&
        log.exercises.some((exercise) => exercise.exerciseId === exerciseId),
    )
    .sort(
      (left, right) =>
        new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
    )

  const latest = candidates[0]
  if (!latest) return null
  const exercise = latest.exercises.find(
    (entry) => entry.exerciseId === exerciseId,
  )
  if (!exercise) return null
  return [...exercise.sets].sort((left, right) => left.setIndex - right.setIndex)
}

export function getWeightedExerciseOptions(
  logs: readonly WorkoutLog[],
  characterId: string,
  codex: readonly Exercise[],
): Array<{ exerciseId: string; exerciseName: string }> {
  const latestByExercise = new Map<string, number>()

  for (const log of logs) {
    if (log.characterId !== characterId) continue
    const time = new Date(log.performedAt).getTime()
    for (const exercise of log.exercises) {
      const hasWeight = exercise.sets.some(
        (set) =>
          set.completed &&
          !set.isWarmup &&
          typeof set.weightKg === 'number' &&
          set.weightKg > 0 &&
          typeof set.reps === 'number' &&
          set.reps > 0,
      )
      if (!hasWeight) continue
      const current = latestByExercise.get(exercise.exerciseId) ?? 0
      if (time > current) latestByExercise.set(exercise.exerciseId, time)
    }
  }

  return [...latestByExercise.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([exerciseId]) => ({
      exerciseId,
      exerciseName:
        codex.find((entry) => entry.id === exerciseId)?.name ?? exerciseId,
    }))
}

export interface E1rmPoint {
  dateKey: string
  label: string
  e1rm: number
}

export function getE1rmSeries(
  logs: readonly WorkoutLog[],
  characterId: string,
  exerciseId: string,
): E1rmPoint[] {
  const sorted = logs
    .filter((log) => log.characterId === characterId)
    .sort(
      (left, right) =>
        new Date(left.performedAt).getTime() - new Date(right.performedAt).getTime(),
    )

  const points: E1rmPoint[] = []
  for (const log of sorted) {
    const exercise = log.exercises.find(
      (entry) => entry.exerciseId === exerciseId,
    )
    if (!exercise) continue
    let best = 0
    for (const set of exercise.sets) {
      if (!set.completed || set.isWarmup) continue
      const reps = set.reps ?? 0
      if (reps < 1 || reps > 12) continue
      const e1rm = calculateEpleyOneRm(set.weightKg ?? 0, reps)
      if (e1rm > best) best = e1rm
    }
    if (best <= 0) continue
    const dateKey = toDateKey(new Date(log.performedAt))
    points.push({
      dateKey,
      label: formatShortDateKey(dateKey),
      e1rm: Math.round(best * 10) / 10,
    })
  }
  return points
}

export interface WeeklyVolumePoint {
  weekKey: string
  label: string
  volumeKg: number
  sets: number
  distanceKm: number
}

export function getWeeklyVolumeSeries(
  logs: readonly WorkoutLog[],
  characterId: string,
  weeks = 8,
  now: Date = new Date(),
): WeeklyVolumePoint[] {
  const currentWeekStart = parseDateKey(getWeekKey(now))
  const buckets: WeeklyVolumePoint[] = []

  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    const start = addDays(currentWeekStart, -7 * offset)
    const weekKey = toDateKey(start)
    buckets.push({
      weekKey,
      label: formatShortDateKey(weekKey),
      volumeKg: 0,
      sets: 0,
      distanceKm: 0,
    })
  }

  const lookup = new Map(buckets.map((bucket) => [bucket.weekKey, bucket]))
  for (const log of logs) {
    if (log.characterId !== characterId) continue
    const key = getWeekKey(new Date(log.performedAt))
    const bucket = lookup.get(key)
    if (!bucket) continue
    bucket.volumeKg += log.totalVolumeKg
    bucket.sets += log.totalSets
    bucket.distanceKm = Math.round((bucket.distanceKm + log.totalDistanceKm) * 100) / 100
  }

  return buckets
}

export interface MuscleDistributionEntry {
  muscle: string
  value: number
}

export function getMuscleDistribution(
  logs: readonly WorkoutLog[],
  characterId: string,
  codex: readonly Exercise[],
): MuscleDistributionEntry[] {
  const totals = new Map<string, number>()

  for (const log of logs) {
    if (log.characterId !== characterId) continue
    for (const exercise of log.exercises) {
      const codexEntry = codex.find((entry) => entry.id === exercise.exerciseId)
      if (!codexEntry) continue
      const summary = summarizeSets(exercise.sets)
      const load =
        summary.totalVolumeKg +
        summary.totalDistanceKm * 120 +
        summary.durationMinutes * 2 +
        summary.totalSets * 15
      if (load <= 0) continue
      totals.set(
        codexEntry.primaryMuscle,
        (totals.get(codexEntry.primaryMuscle) ?? 0) + load,
      )
      for (const secondary of codexEntry.secondaryMuscles) {
        totals.set(secondary, (totals.get(secondary) ?? 0) + load * 0.25)
      }
    }
  }

  return [...totals.entries()]
    .map(([muscle, value]) => ({ muscle, value: Math.round(value) }))
    .sort((left, right) => right.value - left.value)
    .slice(0, 6)
}

export interface BodyWeightPoint {
  dateKey: string
  label: string
  weightKg: number
  movingAverage: number
}

export function getBodyWeightSeries(
  logs: readonly { date: string; weightKg: number }[],
): BodyWeightPoint[] {
  const sorted = [...logs].sort((left, right) => left.date.localeCompare(right.date))
  return sorted.map((entry, index) => {
    const window = sorted.slice(Math.max(0, index - 2), index + 1)
    const average =
      window.reduce((total, item) => total + item.weightKg, 0) / window.length
    return {
      dateKey: entry.date,
      label: formatShortDateKey(entry.date),
      weightKg: entry.weightKg,
      movingAverage: Math.round(average * 10) / 10,
    }
  })
}

export type ConsistencyRange = '7d' | '30d' | '90d' | 'all'

export interface ConsistencyDay {
  dateKey: string
  label: string
  sessions: number
  sets: number
  volumeKg: number
  distanceKm: number
  level: 0 | 1 | 2 | 3 | 4
}

export function getConsistencyCalendar(
  logs: readonly WorkoutLog[],
  characterId: string,
  range: ConsistencyRange,
  now: Date = new Date(),
): ConsistencyDay[] {
  const characterLogs = logs.filter(
    (log) => log.characterId === characterId && log.status !== 'needs_revision',
  )
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)
  const todayKey = toDateKey(today)

  let start: Date
  if (range === 'all') {
    const earliest = characterLogs.reduce<string | null>((min, log) => {
      const key = toDateKey(new Date(log.performedAt))
      return min === null || key < min ? key : min
    }, null)
    start = earliest ? parseDateKey(earliest) : addDays(today, -29)
    if (start > today) start = today
  } else {
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90
    start = addDays(today, -(days - 1))
  }

  const byDate = new Map<
    string,
    { sessions: number; sets: number; volumeKg: number; distanceKm: number }
  >()
  for (const log of characterLogs) {
    const key = toDateKey(new Date(log.performedAt))
    const entry = byDate.get(key) ?? {
      sessions: 0,
      sets: 0,
      volumeKg: 0,
      distanceKm: 0,
    }
    entry.sessions += 1
    entry.sets += log.totalSets
    entry.volumeKg += log.totalVolumeKg
    entry.distanceKm += log.totalDistanceKm
    byDate.set(key, entry)
  }

  const days: ConsistencyDay[] = []
  let cursor = start
  let guard = 0
  while (cursor <= today && guard < 800) {
    const dateKey = toDateKey(cursor)
    const entry = byDate.get(dateKey) ?? {
      sessions: 0,
      sets: 0,
      volumeKg: 0,
      distanceKm: 0,
    }
    const load = entry.sets + entry.volumeKg / 500 + entry.distanceKm * 2
    let level: ConsistencyDay['level'] = 0
    if (entry.sessions > 0) {
      if (load >= 20) level = 4
      else if (load >= 10) level = 3
      else if (load >= 4) level = 2
      else level = 1
    }
    days.push({
      dateKey,
      label: formatShortDateKey(dateKey),
      sessions: entry.sessions,
      sets: entry.sets,
      volumeKg: Math.round(entry.volumeKg),
      distanceKm: Math.round(entry.distanceKm * 100) / 100,
      level,
    })
    cursor = addDays(cursor, 1)
    guard += 1
  }

  if (days.length === 0 || days[days.length - 1]?.dateKey !== todayKey) {
    return days
  }
  return days
}

export type BodyRegionKey =
  | 'shoulders'
  | 'chest'
  | 'arms'
  | 'core'
  | 'back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'

export const BODY_REGION_INFO: Record<
  BodyRegionKey,
  { label: string; muscles: string[]; view: 'front' | 'back' }
> = {
  shoulders: { label: 'Shoulders', muscles: ['Shoulders', 'Delts', 'Traps'], view: 'front' },
  chest: { label: 'Chest', muscles: ['Chest', 'Upper Chest'], view: 'front' },
  arms: { label: 'Arms', muscles: ['Biceps', 'Triceps', 'Forearms'], view: 'front' },
  core: { label: 'Core', muscles: ['Core', 'Abs'], view: 'front' },
  back: { label: 'Back', muscles: ['Back', 'Lats', 'Mid Back', 'Spinal Erectors'], view: 'back' },
  glutes: { label: 'Glutes', muscles: ['Glutes'], view: 'back' },
  hamstrings: { label: 'Hamstrings', muscles: ['Hamstrings'], view: 'back' },
  quads: { label: 'Quads', muscles: ['Quadriceps', 'Quads', 'Hip Flexors'], view: 'front' },
  calves: { label: 'Calves', muscles: ['Calves'], view: 'back' },
}

const MUSCLE_TO_REGIONS: Record<string, Array<[BodyRegionKey, number]>> = {
  chest: [['chest', 1]],
  'upper chest': [['chest', 1]],
  back: [['back', 1]],
  lats: [['back', 1]],
  'mid back': [['back', 0.8]],
  'rear delts': [['shoulders', 0.5], ['back', 0.5]],
  'spinal erectors': [['back', 0.8]],
  'posterior chain': [
    ['back', 0.6],
    ['glutes', 0.6],
    ['hamstrings', 0.7],
  ],
  shoulders: [['shoulders', 1]],
  'front delts': [['shoulders', 0.7]],
  'side delts': [['shoulders', 0.8]],
  traps: [['shoulders', 0.5]],
  biceps: [['arms', 0.7]],
  triceps: [['arms', 0.8]],
  forearms: [['arms', 0.4]],
  core: [['core', 1]],
  abs: [['core', 1]],
  glutes: [['glutes', 1]],
  quadriceps: [['quads', 1]],
  quads: [['quads', 1]],
  'hip flexors': [['quads', 0.4]],
  hamstrings: [['hamstrings', 1]],
  adductors: [['quads', 0.5]],
  calves: [['calves', 1]],
  'aerobic system': [
    ['quads', 0.8],
    ['calves', 0.8],
    ['core', 0.6],
  ],
  'aerobic endurance': [
    ['quads', 0.8],
    ['calves', 0.8],
    ['core', 0.6],
  ],
  recovery: [['core', 0.2]],
}

export type BodyRegionLoads = Record<BodyRegionKey, number>

export function getBodyRegionLoads(
  logs: readonly WorkoutLog[],
  characterId: string,
  codex: readonly Exercise[],
  now: Date = new Date(),
): BodyRegionLoads {
  const loads: BodyRegionLoads = {
    shoulders: 0,
    chest: 0,
    arms: 0,
    core: 0,
    back: 0,
    glutes: 0,
    quads: 0,
    hamstrings: 0,
    calves: 0,
  }

  const cutoff = addDays(now, -3)
  const recentLogs = logs.filter((log) => {
    if (log.characterId !== characterId) return false
    if (log.status === 'needs_revision') return false
    return new Date(log.performedAt) >= cutoff
  })

  for (const log of recentLogs) {
    for (const exercise of log.exercises) {
      const codexEntry = codex.find((entry) => entry.id === exercise.exerciseId)
      if (!codexEntry) continue
      const summary = summarizeSets(exercise.sets)
      const load =
        summary.totalVolumeKg +
        summary.totalDistanceKm * 100 +
        summary.durationMinutes * 6 +
        summary.totalSets * 20
      if (load <= 0) continue

      const addLoad = (muscle: string, share: number) => {
        const mappings = MUSCLE_TO_REGIONS[muscle.trim().toLowerCase()]
        if (!mappings) return
        for (const [region, weight] of mappings) {
          loads[region] += load * share * weight
        }
      }

      addLoad(codexEntry.primaryMuscle, 1)
      for (const secondary of codexEntry.secondaryMuscles) {
        addLoad(secondary, 0.45)
      }
    }
  }

  for (const key of Object.keys(loads) as BodyRegionKey[]) {
    loads[key] = Math.round(loads[key])
  }
  return loads
}

export function getWeekLogCount(
  logs: readonly WorkoutLog[],
  characterId: string,
): number {
  const weekKey = getWeekKey(new Date())
  return logs.filter(
    (log) =>
      log.characterId === characterId &&
      log.status !== 'needs_revision' &&
      getWeekKey(new Date(log.performedAt)) === weekKey,
  ).length
}
