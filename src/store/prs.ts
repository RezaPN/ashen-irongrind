import type {
  Exercise,
  PersonalRecord,
  PersonalRecordType,
  WorkoutLog,
} from '../types'
import { createId } from '../utils/id'

export const EPLEY_MIN_REPS = 1
export const EPLEY_MAX_REPS = 12

export function calculateEpleyOneRm(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10
}

export function isLowerBetterPr(recordType: PersonalRecordType): boolean {
  return recordType === 'pace'
}

export function getCurrentPr(
  records: readonly PersonalRecord[],
  characterId: string,
  exerciseId: string,
  recordType: PersonalRecordType,
): PersonalRecord | null {
  const matching = records.filter(
    (record) =>
      record.characterId === characterId &&
      record.exerciseId === exerciseId &&
      record.recordType === recordType,
  )
  if (matching.length === 0) return null

  const lowerBetter = isLowerBetterPr(recordType)
  return matching.reduce((best, current) => {
    if (lowerBetter) return current.value < best.value ? current : best
    return current.value > best.value ? current : best
  })
}

export interface PrCandidate {
  exerciseId: string
  exerciseName: string
  recordType: PersonalRecordType
  value: number
  unit: string
  weightKg: number | null
  reps: number | null
}

export function buildPrCandidatesForLog(
  log: Pick<WorkoutLog, 'exercises'>,
  codex: readonly Exercise[],
): PrCandidate[] {
  const candidates: PrCandidate[] = []

  for (const exercise of log.exercises) {
    const codexEntry = codex.find((entry) => entry.id === exercise.exerciseId)
    const exerciseName = codexEntry?.name ?? exercise.exerciseName
    const completed = exercise.sets.filter((set) => set.completed)
    const working = completed.filter((set) => !set.isWarmup)
    const effective = working.length > 0 ? working : completed
    if (effective.length === 0) continue

    const weighted = effective.filter(
      (set) =>
        typeof set.weightKg === 'number' &&
        set.weightKg > 0 &&
        typeof set.reps === 'number' &&
        set.reps > 0,
    )

    if (weighted.length > 0) {
      const heaviest = weighted.reduce((best, set) =>
        (set.weightKg ?? 0) > (best.weightKg ?? 0) ? set : best,
      )
      candidates.push({
        exerciseId: exercise.exerciseId,
        exerciseName,
        recordType: 'max_weight',
        value: heaviest.weightKg ?? 0,
        unit: 'kg',
        weightKg: heaviest.weightKg ?? null,
        reps: heaviest.reps ?? null,
      })

      const epleySets = weighted.filter(
        (set) =>
          (set.reps ?? 0) >= EPLEY_MIN_REPS && (set.reps ?? 0) <= EPLEY_MAX_REPS,
      )
      if (epleySets.length > 0) {
        let bestE1rm = 0
        let bestSet = epleySets[0]
        for (const set of epleySets) {
          const e1rm = calculateEpleyOneRm(set.weightKg ?? 0, set.reps ?? 0)
          if (e1rm > bestE1rm) {
            bestE1rm = e1rm
            bestSet = set
          }
        }
        if (bestE1rm > 0) {
          candidates.push({
            exerciseId: exercise.exerciseId,
            exerciseName,
            recordType: 'e1rm',
            value: bestE1rm,
            unit: 'kg',
            weightKg: bestSet.weightKg ?? null,
            reps: bestSet.reps ?? null,
          })
        }
      }

      const volume = weighted.reduce(
        (total, set) => total + (set.weightKg ?? 0) * (set.reps ?? 0),
        0,
      )
      if (volume > 0) {
        candidates.push({
          exerciseId: exercise.exerciseId,
          exerciseName,
          recordType: 'volume',
          value: Math.round(volume),
          unit: 'kg',
          weightKg: null,
          reps: null,
        })
      }
    }

    const distanceSets = effective.filter(
      (set) => typeof set.distanceKm === 'number' && set.distanceKm > 0,
    )
    if (distanceSets.length > 0) {
      const totalDistance = distanceSets.reduce(
        (total, set) => total + (set.distanceKm ?? 0),
        0,
      )
      candidates.push({
        exerciseId: exercise.exerciseId,
        exerciseName,
        recordType: 'distance',
        value: Math.round(totalDistance * 100) / 100,
        unit: 'km',
        weightKg: null,
        reps: null,
      })

      const timedSets = distanceSets.filter(
        (set) => typeof set.durationMinutes === 'number' && set.durationMinutes > 0,
      )
      const totalDuration = timedSets.reduce(
        (total, set) => total + (set.durationMinutes ?? 0),
        0,
      )
      if (totalDistance >= 1 && totalDuration > 0) {
        const paceSecondsPerKm = Math.round((totalDuration / totalDistance) * 60)
        candidates.push({
          exerciseId: exercise.exerciseId,
          exerciseName,
          recordType: 'pace',
          value: paceSecondsPerKm,
          unit: 's/km',
          weightKg: null,
          reps: null,
        })
      }
    }
  }

  return candidates
}

export function detectNewPersonalRecords(
  log: WorkoutLog,
  existingRecords: readonly PersonalRecord[],
  codex: readonly Exercise[],
): PersonalRecord[] {
  const candidates = buildPrCandidatesForLog(log, codex)
  const working = [...existingRecords]
  const forged: PersonalRecord[] = []

  for (const candidate of candidates) {
    const current = getCurrentPr(
      working,
      log.characterId,
      candidate.exerciseId,
      candidate.recordType,
    )
    const lowerBetter = isLowerBetterPr(candidate.recordType)
    const isBetter =
      !current ||
      (lowerBetter ? candidate.value < current.value : candidate.value > current.value)
    if (!isBetter) continue

    const record: PersonalRecord = {
      id: createId('PR'),
      characterId: log.characterId,
      exerciseId: candidate.exerciseId,
      exerciseName: candidate.exerciseName,
      recordType: candidate.recordType,
      value: candidate.value,
      previousValue: current ? current.value : null,
      unit: candidate.unit,
      weightKg: candidate.weightKg,
      reps: candidate.reps,
      achievedAt: log.performedAt,
      sourceId: log.id,
      sourceType: log.source === 'seed' ? 'seed' : 'workout_log',
    }
    forged.push(record)
    working.push(record)
  }

  return forged
}

export const PR_TYPE_LABELS: Record<PersonalRecordType, string> = {
  e1rm: 'Estimated 1RM',
  max_weight: 'Max Weight',
  volume: 'Volume',
  distance: 'Distance',
  pace: 'Best Pace',
}

export function formatPace(secondsPerKm: number): string {
  const safe = Math.max(0, Math.round(secondsPerKm))
  const minutes = Math.floor(safe / 60)
  const seconds = safe % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')} /km`
}

export function formatPersonalRecordValue(
  record: Pick<PersonalRecord, 'recordType' | 'value' | 'unit'>,
): string {
  if (record.recordType === 'pace') return formatPace(record.value)
  if (record.recordType === 'volume') {
    return `${Math.round(record.value).toLocaleString('en-US')} ${record.unit}`
  }
  if (record.recordType === 'distance') {
    return `${Number.isInteger(record.value) ? record.value : record.value.toFixed(2)} ${record.unit}`
  }
  return `${Number.isInteger(record.value) ? record.value : record.value.toFixed(1)} ${record.unit}`
}
