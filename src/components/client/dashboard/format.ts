import type { WorkoutExercise, WorkoutSet } from '../../../types'

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatDateOnly(date: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${date}T12:00:00`))
}

export function formatSouls(value: number): string {
  return value.toLocaleString('en-US')
}

export function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function formatSetSummary(set: WorkoutSet): string {
  if (set.weightKg != null && set.reps != null) {
    return `${set.reps} × ${formatNumber(set.weightKg)} kg${set.rpe != null ? ` · RPE ${set.rpe}` : ''}`
  }
  if (set.distanceKm != null && set.durationMinutes != null) {
    return `${formatNumber(set.distanceKm)} km · ${formatNumber(set.durationMinutes)} min${set.rpe != null ? ` · RPE ${set.rpe}` : ''}`
  }
  if (set.durationMinutes != null) {
    return `${formatNumber(set.durationMinutes)} min${set.rpe != null ? ` · RPE ${set.rpe}` : ''}`
  }
  if (set.distanceKm != null) {
    return `${formatNumber(set.distanceKm)} km`
  }
  if (set.reps != null) {
    return `${set.reps} reps`
  }
  return set.label ?? '—'
}

export interface RampEntry {
  set: WorkoutSet
  weightKg: number
  isTopSet: boolean
}

export function getExerciseRamp(exercise: WorkoutExercise): RampEntry[] {
  const warmups = exercise.sets.filter(
    (set) => set.isWarmup && typeof set.weightKg === 'number',
  )
  const topSet = exercise.sets.find(
    (set) => !set.isWarmup && typeof set.weightKg === 'number',
  )

  if (warmups.length === 0 || !topSet || typeof topSet.weightKg !== 'number') {
    return []
  }

  return [
    ...warmups.map((set) => ({
      set,
      weightKg: set.weightKg as number,
      isTopSet: false,
    })),
    { set: topSet, weightKg: topSet.weightKg, isTopSet: true },
  ]
}
