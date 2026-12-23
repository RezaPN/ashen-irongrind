import type {
  Character,
  NutritionCheckIn,
  PerformedSet,
  RecoveryLog,
  WorkoutLog,
} from '../../../types'
import {
  getOverworkedStatus,
  type OverworkedStatus,
} from '../../../store/progression'

export type CoachVitality = 'Fresh' | 'Caution' | 'Critical'

export interface ClientVitality {
  label: CoachVitality
  overworked: OverworkedStatus
  badgeClassName: string
}

export function getClientVitality(
  character: Character,
  logs: readonly RecoveryLog[],
): ClientVitality {
  const overworked = getOverworkedStatus(character, logs)
  if (overworked.level === 'critical') {
    return {
      label: 'Critical',
      overworked,
      badgeClassName: 'border-rose-200 bg-rose-50 text-rose-700',
    }
  }
  if (overworked.level === 'caution') {
    return {
      label: 'Caution',
      overworked,
      badgeClassName: 'border-amber-200 bg-amber-50 text-amber-700',
    }
  }
  return {
    label: 'Fresh',
    overworked,
    badgeClassName: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  }
}

export function formatCoachDate(iso: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(iso))
}

export function formatCoachShortDate(iso: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(iso))
}

export function formatCoachDateTime(iso: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

export function getComplianceSummary(
  checkIns: readonly NutritionCheckIn[],
): { percent: number | null; count: number; compliant: number } {
  if (checkIns.length === 0) return { percent: null, count: 0, compliant: 0 }
  const total = checkIns.reduce((sum, entry) => sum + entry.adherencePercent, 0)
  return {
    percent: Math.round(total / checkIns.length),
    count: checkIns.length,
    compliant: checkIns.filter((entry) => entry.compliant).length,
  }
}

export function getLogReviewStatus(
  log: Pick<WorkoutLog, 'reviewStatus' | 'status'>,
): 'pending' | 'approved' | 'rejected' {
  if (log.reviewStatus) return log.reviewStatus
  return log.status === 'needs_revision' ? 'rejected' : 'approved'
}

export function formatNumberValue(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function formatPerformedSet(set: PerformedSet): string {
  if (set.weightKg != null && set.reps != null) {
    return `${set.reps} × ${formatNumberValue(set.weightKg)} kg${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.distanceKm != null && set.durationMinutes != null) {
    return `${formatNumberValue(set.distanceKm)} km · ${formatNumberValue(set.durationMinutes)} min${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.durationMinutes != null) {
    return `${formatNumberValue(set.durationMinutes)} min${set.rpe != null ? ` @ RPE ${set.rpe}` : ''}`
  }
  if (set.distanceKm != null) return `${formatNumberValue(set.distanceKm)} km`
  if (set.reps != null) return `${set.reps} reps`
  return set.label ?? 'Set'
}

export function getWarmupSummary(log: Pick<WorkoutLog, 'exercises'>): {
  total: number
  completed: number
} {
  let total = 0
  let completed = 0
  for (const exercise of log.exercises) {
    for (const set of exercise.sets) {
      if (set.isWarmup) {
        total += 1
        if (set.completed) completed += 1
      }
    }
  }
  return { total, completed }
}

export function getWorkSummary(log: WorkoutLog): string {
  if (log.totalVolumeKg > 0) {
    return `${log.totalVolumeKg.toLocaleString('en-US')} kg`
  }
  if (log.totalDistanceKm > 0) return `${log.totalDistanceKm} km`
  return `${log.durationMinutes} min`
}

export function clientInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}
