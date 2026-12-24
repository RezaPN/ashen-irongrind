import type {
  Character,
  CharacterAttributes,
  ColossusContribution,
  CosmeticItem,
  CosmeticSlot,
  EchoMessage,
  EchoTone,
  Exercise,
  MonthlyColossus,
  NutritionCheckIn,
  NutritionPlan,
  RecoveryLog,
  Relic,
  WeeklyChallengeMetric,
  WorkoutLog,
} from '../types'
import { ECHO_TEMPLATES, RELIC_DEFINITIONS } from '../data/catalog'
import { getMonthKey, getWeekKey, parseDateKey } from '../utils/date'
import { createId } from '../utils/id'
import { getDefaultTitleForLevel } from './progression'

export function hashString(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash
}

export function createEcho(
  tone: EchoTone,
  characterId: string | null,
  seed = '',
  createdAt: string = new Date().toISOString(),
): EchoMessage {
  const templates = ECHO_TEMPLATES[tone]
  const index =
    (hashString(`${seed}:${createdAt}:${tone}`) + Math.floor(Math.random() * templates.length)) %
    templates.length
  return {
    id: createId('ECHO'),
    characterId,
    tone,
    text: templates[index] ?? templates[0],
    createdAt,
    isSystem: true,
  }
}

export interface RelicEvaluationSlice {
  relics: readonly Relic[]
  personalRecords: readonly { characterId: string }[]
  workoutLogs: readonly WorkoutLog[]
  recoveryLogs: readonly RecoveryLog[]
  nutritionCheckIns: readonly NutritionCheckIn[]
  colossus: readonly MonthlyColossus[]
  colossusContributions: readonly ColossusContribution[]
}

export function evaluateRelics(
  slice: RelicEvaluationSlice,
  characterId: string,
  nowIso: string,
): Relic[] {
  const existing = new Set(
    slice.relics
      .filter((relic) => relic.characterId === characterId)
      .map((relic) => relic.relicId),
  )
  const characterLogs = slice.workoutLogs.filter(
    (log) => log.characterId === characterId && log.status !== 'needs_revision',
  )
  const totalVolume = characterLogs.reduce(
    (total, log) => total + log.totalVolumeKg,
    0,
  )
  const prCount = slice.personalRecords.filter(
    (record) => record.characterId === characterId,
  ).length
  const recoveryCount = slice.recoveryLogs.filter(
    (log) => log.characterId === characterId,
  ).length
  const compliantNutrition = slice.nutritionCheckIns.filter(
    (checkIn) => checkIn.characterId === characterId && checkIn.compliant,
  ).length
  const defeatedColossusIds = new Set(
    slice.colossus.filter((entry) => entry.defeatedAt !== null).map((entry) => entry.id),
  )
  const contributedToDefeated = slice.colossusContributions.some(
    (contribution) =>
      contribution.characterId === characterId &&
      defeatedColossusIds.has(contribution.colossusId),
  )

  const qualifies: Record<string, boolean> = {
    'relic-strength': prCount >= 1,
    'relic-consistency': characterLogs.length >= 5,
    'relic-volume': totalVolume >= 10000,
    'relic-recovery': recoveryCount >= 3,
    'relic-nutrition': compliantNutrition >= 4,
    'relic-colossus': contributedToDefeated,
  }

  const unlocked: Relic[] = []
  for (const definition of RELIC_DEFINITIONS) {
    if (existing.has(definition.id)) continue
    if (!qualifies[definition.id]) continue
    unlocked.push({
      id: createId('RL'),
      characterId,
      relicId: definition.id,
      name: definition.name,
      description: definition.description,
      category: definition.category,
      tier: definition.tier,
      unlockedAt: nowIso,
    })
  }
  return unlocked
}

export function getAttributeGainsForExercises(
  exercises: readonly { exerciseId: string }[],
  codex: readonly Exercise[],
): Partial<CharacterAttributes> {
  const gains: Partial<CharacterAttributes> = {}
  for (const exercise of exercises) {
    const codexEntry = codex.find((entry) => entry.id === exercise.exerciseId)
    if (!codexEntry) continue
    for (const attribute of codexEntry.attributes) {
      gains[attribute] = (gains[attribute] ?? 0) + 1
    }
  }
  return gains
}

export function applyAttributeGains(
  attributes: CharacterAttributes,
  gains: Partial<CharacterAttributes>,
): CharacterAttributes {
  const next: CharacterAttributes = { ...attributes }
  for (const key of Object.keys(gains) as Array<keyof CharacterAttributes>) {
    const gain = gains[key] ?? 0
    next[key] = Math.min(99, next[key] + gain)
  }
  return next
}

export interface NutritionActuals {
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
}

function targetCloseness(actual: number, target: number): number {
  if (target <= 0) return 1
  const difference = Math.abs(actual - target) / target
  return Math.max(0, Math.min(1, 1 - difference))
}

function targetFloor(actual: number, target: number): number {
  if (target <= 0) return 1
  return Math.max(0, Math.min(1, actual / target))
}

export function computeNutritionAdherence(
  plan: Pick<NutritionPlan, 'calories' | 'proteinG' | 'carbsG' | 'fatG' | 'waterMl'>,
  actual: NutritionActuals,
): number {
  const scores = [
    targetCloseness(actual.calories, plan.calories) * 1.2,
    targetFloor(actual.proteinG, plan.proteinG) * 1.3,
    targetCloseness(actual.carbsG, plan.carbsG),
    targetCloseness(actual.fatG, plan.fatG),
    targetFloor(actual.waterMl, plan.waterMl),
  ]
  const totalWeight = 5.5
  const weighted = scores.reduce((total, score) => total + score, 0) / totalWeight
  return Math.round(Math.max(0, Math.min(1, weighted)) * 100)
}

export function calculateColossusDamage(
  log: Pick<WorkoutLog, 'totalVolumeKg' | 'totalDistanceKm' | 'totalSets'>,
): number {
  const raw = log.totalVolumeKg * 0.08 + log.totalDistanceKm * 30 + log.totalSets * 6
  return Math.max(1, Math.round(raw))
}

export function resolveColossusForWorkout(
  colossus: readonly MonthlyColossus[],
  performedAt: string,
  now: Date = new Date(),
): MonthlyColossus | null {
  if (colossus.length === 0) return null
  const month = getMonthKey(new Date(performedAt))
  const exact = colossus.find((entry) => entry.month === month)
  if (exact) return exact
  const currentMonth = getMonthKey(now)
  const current = colossus.find((entry) => entry.month === currentMonth)
  if (current) return current
  return [...colossus].sort((left, right) => right.month.localeCompare(left.month))[0] ?? null
}

export interface ColossusStateUpdate {
  colossus: MonthlyColossus[]
  contributions: ColossusContribution[]
  contribution: ColossusContribution | null
  defeatedNow: boolean
}

export function addColossusContribution(
  colossusList: readonly MonthlyColossus[],
  contributions: readonly ColossusContribution[],
  log: WorkoutLog,
  nowIso: string,
): ColossusStateUpdate {
  const target = resolveColossusForWorkout(colossusList, log.performedAt)
  if (!target) {
    return {
      colossus: [...colossusList],
      contributions: [...contributions],
      contribution: null,
      defeatedNow: false,
    }
  }

  const already = contributions.some(
    (entry) =>
      entry.colossusId === target.id &&
      entry.characterId === log.characterId &&
      entry.sourceId === log.id,
  )
  if (already) {
    return {
      colossus: [...colossusList],
      contributions: [...contributions],
      contribution: null,
      defeatedNow: false,
    }
  }

  const damage = calculateColossusDamage(log)
  const contribution: ColossusContribution = {
    id: createId('COL'),
    colossusId: target.id,
    characterId: log.characterId,
    sourceId: log.id,
    sourceType: log.source,
    volumeKg: log.totalVolumeKg,
    distanceKm: log.totalDistanceKm,
    sets: log.totalSets,
    damage,
    createdAt: nowIso,
  }

  const nextDamage = Math.min(target.maxHp, target.damageDealt + damage)
  const defeatedNow = target.defeatedAt === null && nextDamage >= target.maxHp

  const nextColossus = colossusList.map((entry) =>
    entry.id === target.id
      ? {
          ...entry,
          damageDealt: nextDamage,
          defeatedAt: defeatedNow ? nowIso : entry.defeatedAt,
        }
      : entry,
  )

  return {
    colossus: nextColossus,
    contributions: [...contributions, contribution],
    contribution,
    defeatedNow,
  }
}

export interface ChallengeDataSlice {
  workoutLogs: readonly WorkoutLog[]
  recoveryLogs: readonly RecoveryLog[]
  nutritionCheckIns: readonly NutritionCheckIn[]
}

export function getChallengeMetricValue(
  metric: WeeklyChallengeMetric,
  data: ChallengeDataSlice,
  characterId: string,
  weekKey: string,
): number {
  if (metric === 'workouts') {
    return data.workoutLogs.filter(
      (log) =>
        log.characterId === characterId &&
        log.status !== 'needs_revision' &&
        getWeekKey(new Date(log.performedAt)) === weekKey,
    ).length
  }
  if (metric === 'sets') {
    return data.workoutLogs
      .filter(
        (log) =>
          log.characterId === characterId &&
          log.status !== 'needs_revision' &&
          getWeekKey(new Date(log.performedAt)) === weekKey,
      )
      .reduce((total, log) => total + log.totalSets, 0)
  }
  if (metric === 'recovery_logs') {
    return data.recoveryLogs.filter(
      (log) =>
        log.characterId === characterId &&
        getWeekKey(parseDateKey(log.date)) === weekKey,
    ).length
  }
  if (metric === 'nutrition_checkins') {
    return data.nutritionCheckIns.filter(
      (checkIn) =>
        checkIn.characterId === characterId &&
        getWeekKey(parseDateKey(checkIn.date)) === weekKey,
    ).length
  }
  return 0
}

export function isCosmeticUnlocked(
  item: CosmeticItem,
  character: Pick<Character, 'ownedCosmeticIds'>,
  level: number,
): boolean {
  if (character.ownedCosmeticIds.includes(item.id)) return true
  if (item.unlockLevel !== null) return level >= item.unlockLevel
  return item.priceSouls === 0
}

export function getCosmeticLockReason(
  item: CosmeticItem,
  character: Pick<Character, 'ownedCosmeticIds'>,
  level: number,
): string | null {
  if (isCosmeticUnlocked(item, character, level)) return null
  if (item.unlockLevel !== null) return `Unlocks at Level ${item.unlockLevel}`
  return `Purchase for ${item.priceSouls} Souls`
}

export function getEquippedCosmetic(
  character: Pick<Character, 'equippedCosmetics'>,
  slot: CosmeticSlot,
  items: readonly CosmeticItem[],
): CosmeticItem | null {
  const id =
    slot === 'robe'
      ? character.equippedCosmetics.robeId
      : slot === 'gear'
        ? character.equippedCosmetics.gearId
        : slot === 'title'
          ? character.equippedCosmetics.titleId
          : character.equippedCosmetics.effectId
  if (!id) return null
  return items.find((item) => item.id === id) ?? null
}

export function getDisplayTitle(
  character: Pick<Character, 'equippedCosmetics'>,
  items: readonly CosmeticItem[],
  level: number,
): string {
  const equipped = getEquippedCosmetic(character, 'title', items)
  if (equipped) return equipped.name
  return getDefaultTitleForLevel(level)
}
