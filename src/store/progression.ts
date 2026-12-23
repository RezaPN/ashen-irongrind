import type {
  Character,
  ExperienceTierId,
  HpState,
  RecoveryLog,
} from '../types'

export interface ReadinessInput {
  sleepHours: number
  soreness: number
  stress: number
  energy: number
  fatigue?: number
  sleepQuality?: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function normalizeTenPoint(value: number, higherIsBetter: boolean): number {
  const clamped = clamp(value, 1, 10)
  const normalized = higherIsBetter ? (clamped - 1) / 9 : (10 - clamped) / 9
  return normalized * 100
}

export function calculateReadinessScore(input: ReadinessInput): number {
  const sleepHoursScore = clamp(input.sleepHours / 8, 0, 1) * 100
  const sleepQualityScore =
    input.sleepQuality != null
      ? normalizeTenPoint(input.sleepQuality, true)
      : sleepHoursScore
  const energyScore = normalizeTenPoint(input.energy, true)
  const fatigueScore =
    input.fatigue != null
      ? normalizeTenPoint(input.fatigue, false)
      : energyScore
  const sorenessScore = normalizeTenPoint(input.soreness, false)
  const stressScore = normalizeTenPoint(input.stress, false)

  return Math.round(
    sleepHoursScore * 0.2 +
      sleepQualityScore * 0.2 +
      energyScore * 0.15 +
      fatigueScore * 0.15 +
      sorenessScore * 0.18 +
      stressScore * 0.12,
  )
}

export function hasOverworkedWarning(
  log: Pick<
    RecoveryLog,
    'readinessScore' | 'sleepHours' | 'soreness' | 'stress' | 'painNotes'
  > &
    Partial<Pick<RecoveryLog, 'fatigue' | 'sleepQuality'>>,
): boolean {
  return (
    log.readinessScore < 45 ||
    log.soreness >= 8 ||
    log.stress >= 8 ||
    (log.fatigue ?? 0) >= 8 ||
    (log.sleepQuality ?? 10) <= 3 ||
    log.sleepHours < 5.5 ||
    Boolean(log.painNotes && log.painNotes.trim().length > 0)
  )
}

export interface LevelInfo {
  level: number
  currentLevelXp: number
  nextLevelXp: number
  xpIntoLevel: number
  xpForNextLevel: number
  progressPercent: number
  xpToNext: number
  defaultTitle: string
}

export function xpRequiredForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(level))
  return Math.round((250 * (safeLevel - 1) * safeLevel) / 2)
}

const LEVEL_TITLES = [
  'The Awakened',
  'Ashwalker',
  'Ember Adept',
  'Forged Soul',
  'Keeper of the Flame',
  'Ashen Champion',
  'Bonelord of the Hearth',
  'Legend of the Realm',
]

export function getDefaultTitleForLevel(level: number): string {
  return LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.max(0, level - 1))]
}

export function getLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp))
  let level = 1
  while (xpRequiredForLevel(level + 1) <= safeXp) {
    level += 1
  }
  const currentLevelXp = xpRequiredForLevel(level)
  const nextLevelXp = xpRequiredForLevel(level + 1)
  const xpForNextLevel = nextLevelXp - currentLevelXp
  const xpIntoLevel = safeXp - currentLevelXp
  return {
    level,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    xpForNextLevel,
    progressPercent: Math.min(100, Math.round((xpIntoLevel / xpForNextLevel) * 100)),
    xpToNext: Math.max(0, nextLevelXp - safeXp),
    defaultTitle: getDefaultTitleForLevel(level),
  }
}

export function getTierHpMax(tierId: ExperienceTierId): number {
  switch (tierId) {
    case 'beginner':
      return 100
    case 'intermediate':
      return 120
    case 'veteran':
      return 150
    case 'athlete':
      return 180
  }
}

export interface TrainingLoad {
  totalSets: number
  totalVolumeKg: number
  totalDistanceKm: number
  durationMinutes: number
}

export function calculateTrainingHpCost(load: TrainingLoad): number {
  const raw =
    load.totalSets * 1.4 +
    load.totalVolumeKg / 650 +
    load.totalDistanceKm * 1.1 +
    load.durationMinutes * 0.04
  return Math.max(3, Math.min(60, Math.round(raw)))
}

export interface RecoveryHpInput {
  sleepHours: number
  sleepQuality: number
  soreness: number
  fatigue: number
  readinessScore: number
  isRestDay: boolean
  painNotes: string
}

export function calculateRecoveryHpDelta(input: RecoveryHpInput): number {
  let delta = Math.round(5 + input.readinessScore * 0.15)
  if (input.isRestDay) delta += 8
  if (input.sleepHours < 5.5) delta -= 10
  if (input.sleepHours < 7) delta -= 3
  if (input.sleepQuality <= 3) delta -= 6
  if (input.soreness >= 8) delta -= 8
  if (input.fatigue >= 8) delta -= 8
  if (input.painNotes.trim().length > 0) delta -= 10
  return delta
}

export function applyHpDelta(hp: HpState, delta: number): HpState {
  return {
    ...hp,
    current: clamp(Math.round(hp.current + delta), 0, hp.max),
  }
}

export type OverworkedLevel = 'none' | 'caution' | 'critical'

export interface OverworkedStatus {
  level: OverworkedLevel
  title: string
  message: string
  reasons: string[]
}

export function getOverworkedStatus(
  character: Character,
  logs: readonly RecoveryLog[],
): OverworkedStatus {
  const characterLogs = logs
    .filter((log) => log.characterId === character.id)
    .sort((left, right) => {
      const dateCompare = left.date.localeCompare(right.date)
      if (dateCompare !== 0) return dateCompare
      return left.createdAt.localeCompare(right.createdAt)
    })
  const latest = characterLogs[characterLogs.length - 1]
  const hpPercent = character.hp.max > 0 ? character.hp.current / character.hp.max : 1

  let score = 0
  const reasons: string[] = []

  if (hpPercent <= 0.35) {
    score += 3
    reasons.push('Vitality is critically low')
  } else if (hpPercent <= 0.6) {
    score += 1
    reasons.push('Vitality is running low')
  }

  if (latest) {
    if (latest.painNotes && latest.painNotes.trim().length > 0) {
      score += 3
      reasons.push(`Pain reported: “${latest.painNotes.trim()}”`)
    }
    if (latest.soreness >= 8) {
      score += 2
      reasons.push(`High soreness (${latest.soreness}/10)`)
    }
    if (latest.fatigue >= 8) {
      score += 2
      reasons.push(`High fatigue (${latest.fatigue}/10)`)
    }
    if (latest.sleepHours < 5.5 || latest.sleepQuality <= 3) {
      score += 2
      reasons.push('Poor sleep recovery')
    }
    if (latest.soreness >= 8 || latest.fatigue >= 8) {
      score += 1
    }
    if (latest.readinessScore < 35) {
      score += 2
      reasons.push(`Readiness depleted (${latest.readinessScore}/100)`)
    } else if (latest.readinessScore < 45) {
      score += 1
      reasons.push(`Low readiness (${latest.readinessScore}/100)`)
    }
  }

  if (score === 0) {
    return {
      level: 'none',
      title: 'Vessel steady',
      message: 'Recovery is holding. Keep pacing your training and rest honestly.',
      reasons,
    }
  }

  if (score >= 4) {
    return {
      level: 'critical',
      title: 'Critical Overworked Warning',
      message:
        'Stop pushing and recover first. Take a rest day, log your recovery, and never train through pain or injury. Consider a deload before your next battle.',
      reasons,
    }
  }

  return {
    level: 'caution',
    title: 'Overworked Caution',
    message:
      'Your vessel is straining. Prioritize sleep, hydration, and a rest day or deload. Do not train through pain.',
    reasons,
  }
}
