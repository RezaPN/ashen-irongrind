import type {
  Character,
  CharacterClass,
  PointTransaction,
  Trainer,
  WorkoutSubmission,
} from '../types'
import { createId } from '../utils/id'

export const SOULS_APPROVAL_PREFIX = 'workout-approval:'

export type SoulsAffinityTier = 'primary' | 'neutral' | 'cross-class'

export interface SoulsBreakdown {
  base: number
  affinityTier: SoulsAffinityTier
  affinityPercent: number
  affinityMultiplier: number
  trainerPercent: number
  approvedMultiplier: number
  bonusSouls: number
  total: number
}

export const CROSS_CLASS_AFFINITY_MULTIPLIER = 0.8
export const WANDERING_GRIND_SOULS_RATE = 0.6

export interface WorkoutAffinityInfo {
  tier: SoulsAffinityTier
  percent: number
  multiplier: number
}

export function getWorkoutAffinity(
  characterClassId: string,
  workoutType: WorkoutSubmission['workoutType'],
  classes: readonly CharacterClass[],
): WorkoutAffinityInfo {
  const characterClass = classes.find((entry) => entry.id === characterClassId)
  const isPrimaryAffinity =
    characterClass !== undefined &&
    characterClass.affinity.workoutType === workoutType
  const isOtherClassPrimary = classes.some(
    (entry) =>
      entry.id !== characterClassId &&
      entry.affinity.workoutType === workoutType,
  )

  if (isPrimaryAffinity && characterClass) {
    const percent = characterClass.affinity.bonusPercent
    return { tier: 'primary', percent, multiplier: 1 + percent / 100 }
  }
  if (isOtherClassPrimary) {
    return {
      tier: 'cross-class',
      percent: Math.round((CROSS_CLASS_AFFINITY_MULTIPLIER - 1) * 100),
      multiplier: CROSS_CLASS_AFFINITY_MULTIPLIER,
    }
  }
  return { tier: 'neutral', percent: 0, multiplier: 1 }
}

export interface EffortSummary {
  totalSets: number
  totalVolumeKg: number
  totalDistanceKm: number
  durationMinutes: number
}

export function calculateEffortBaseSouls(effort: EffortSummary): number {
  const raw =
    18 +
    effort.totalSets * 6 +
    effort.totalVolumeKg * 0.015 +
    effort.totalDistanceKm * 10 +
    effort.durationMinutes * 0.25
  return Math.max(20, Math.round(raw))
}

export interface ApprovalInput {
  submissionId: string
  trainerId: string
  trainerName: string
  feedback: string
  bonusSouls?: number
  reviewedAt?: string
}

export type ApprovalStatus =
  | 'approved'
  | 'already_approved'
  | 'not_found'
  | 'not_pending'
  | 'invalid'

export interface ApprovalResult {
  status: ApprovalStatus
  submissionId: string
  transactionId: string | null
  soulsAwarded: number
  xpAwarded: number
  breakdown: SoulsBreakdown | null
  error: string | null
}

export interface ApprovalWorldSlice {
  characters: Character[]
  classes: CharacterClass[]
  trainers: Trainer[]
  workoutSubmissions: WorkoutSubmission[]
  pointTransactions: PointTransaction[]
}

export interface LedgerTransactionInput {
  id?: string
  characterId: string
  amount: number
  type: PointTransaction['type']
  description: string
  sourceType: PointTransaction['sourceType']
  sourceId: string
  idempotencyKey: string
  createdAt?: string
  approvedBy?: string | null
  reason?: string | null
  metadata?: PointTransaction['metadata']
}

export function createApprovalIdempotencyKey(submissionId: string): string {
  return `${SOULS_APPROVAL_PREFIX}${submissionId}`
}

export function calculateSouls(
  transactions: readonly PointTransaction[],
  characterId: string,
): number {
  return transactions.reduce(
    (total, transaction) =>
      transaction.characterId === characterId ? total + transaction.amount : total,
    0,
  )
}

export function selectCharacterSouls(
  state: { pointTransactions: readonly PointTransaction[] },
  characterId: string,
): number {
  return calculateSouls(state.pointTransactions, characterId)
}

export function getCharacterTransactions(
  transactions: readonly PointTransaction[],
  characterId: string,
): PointTransaction[] {
  return transactions
    .filter((transaction) => transaction.characterId === characterId)
    .sort(
      (left, right) =>
        new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
    )
}

export interface SoulsSeriesPoint {
  id: string
  label: string
  date: string
  amount: number
  balance: number
}

export function buildSoulsSeries(
  transactions: readonly PointTransaction[],
  characterId: string,
): SoulsSeriesPoint[] {
  let balance = 0
  return getCharacterTransactions(transactions, characterId).map((transaction) => {
    balance += transaction.amount
    return {
      id: transaction.id,
      label: transaction.description,
      date: new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(
        new Date(transaction.createdAt),
      ),
      amount: transaction.amount,
      balance,
    }
  })
}

export function calculateSubmissionXp(baseSouls: number): number {
  return Math.max(10, Math.round(Math.max(0, baseSouls) * 0.5))
}

/**
 * Central Souls formula:
 * FINAL SOULS = BASE SOULS × CLASS AFFINITY × APPROVED BONUS (+ optional flat bonus)
 * Class affinity: primary 1.25x+, neutral 1.00x, cross-class 0.80x.
 */
export function computeSubmissionSouls(
  submission: Pick<WorkoutSubmission, 'workoutType' | 'baseSouls'>,
  character: Pick<Character, 'classId' | 'trainerId'>,
  classes: readonly CharacterClass[],
  trainers: readonly Trainer[],
  bonusSouls = 0,
): SoulsBreakdown {
  const base = Math.max(0, Math.round(submission.baseSouls))
  const trainer = trainers.find((entry) => entry.id === character.trainerId)
  const affinity = getWorkoutAffinity(
    character.classId,
    submission.workoutType,
    classes,
  )
  const { tier: affinityTier, percent: affinityPercent } = affinity
  const affinityMultiplier = affinity.multiplier

  const trainerPercent =
    trainer &&
    !trainer.isLoneWanderer &&
    trainer.specialty !== null &&
    trainer.specialty === submission.workoutType
      ? trainer.soulsBonusPercent
      : 0
  const approvedMultiplier = 1 + trainerPercent / 100

  const bonus = Math.max(0, Math.round(bonusSouls))
  const total = Math.max(
    0,
    Math.round(base * affinityMultiplier * approvedMultiplier) + bonus,
  )

  return {
    base,
    affinityTier,
    affinityPercent,
    affinityMultiplier,
    trainerPercent,
    approvedMultiplier,
    bonusSouls: bonus,
    total,
  }
}

export function appendLedgerTransaction(
  transactions: readonly PointTransaction[],
  input: LedgerTransactionInput,
): PointTransaction {
  const characterTransactions = transactions.filter(
    (transaction) => transaction.characterId === input.characterId,
  )
  const currentBalance = characterTransactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  )

  return {
    id: input.id ?? createId('TX'),
    characterId: input.characterId,
    amount: input.amount,
    type: input.type,
    description: input.description,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    idempotencyKey: input.idempotencyKey,
    createdAt: input.createdAt ?? new Date().toISOString(),
    balanceAfter: currentBalance + input.amount,
    approvedBy: input.approvedBy ?? null,
    reason: input.reason ?? null,
    metadata: input.metadata ?? null,
  }
}

export function applyWorkoutApproval(
  world: ApprovalWorldSlice,
  input: ApprovalInput,
): { world: ApprovalWorldSlice; result: ApprovalResult } {
  const submission = world.workoutSubmissions.find(
    (entry) => entry.id === input.submissionId,
  )

  if (!submission) {
    return {
      world,
      result: {
        status: 'not_found',
        submissionId: input.submissionId,
        transactionId: null,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: 'Submission not found in the WorldState.',
      },
    }
  }

  const idempotencyKey = createApprovalIdempotencyKey(submission.id)
  const existingTransaction = world.pointTransactions.find(
    (transaction) => transaction.idempotencyKey === idempotencyKey,
  )

  if (submission.status === 'approved' || existingTransaction) {
    return {
      world,
      result: {
        status: 'already_approved',
        submissionId: submission.id,
        transactionId: existingTransaction?.id ?? submission.reviewTransactionId,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: null,
      },
    }
  }

  if (submission.status !== 'pending') {
    return {
      world,
      result: {
        status: 'not_pending',
        submissionId: submission.id,
        transactionId: null,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: 'Only pending submissions can be approved.',
      },
    }
  }

  const character = world.characters.find((entry) => entry.id === submission.characterId)
  if (!character) {
    return {
      world,
      result: {
        status: 'invalid',
        submissionId: submission.id,
        transactionId: null,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: 'The character tied to this submission no longer exists.',
      },
    }
  }

  const feedback = input.feedback.trim()
  if (!feedback) {
    return {
      world,
      result: {
        status: 'invalid',
        submissionId: submission.id,
        transactionId: null,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: 'Trainer feedback is required before approving a submission.',
      },
    }
  }

  if (!input.trainerId.trim()) {
    return {
      world,
      result: {
        status: 'invalid',
        submissionId: submission.id,
        transactionId: null,
        soulsAwarded: 0,
        xpAwarded: 0,
        breakdown: null,
        error: 'A reviewing trainer is required.',
      },
    }
  }

  const reviewedAt = input.reviewedAt ?? new Date().toISOString()
  const trainerName =
    input.trainerName.trim() ||
    world.trainers.find((entry) => entry.id === input.trainerId)?.name ||
    'Ashen Coach'

  const breakdown = computeSubmissionSouls(
    submission,
    character,
    world.classes,
    world.trainers,
    input.bonusSouls ?? 0,
  )
  const xpAwarded = calculateSubmissionXp(breakdown.base)
  const transactionId = createId('TX')
  const currentBalance = calculateSouls(world.pointTransactions, character.id)

  const transaction: PointTransaction = {
    id: transactionId,
    characterId: character.id,
    amount: breakdown.total,
    type: 'workout_approval',
    description: `Workout approved — ${submission.workoutTitle}`,
    sourceType: 'workout_submission',
    sourceId: submission.id,
    idempotencyKey,
    createdAt: reviewedAt,
    balanceAfter: currentBalance + breakdown.total,
    approvedBy: input.trainerId,
    reason: null,
    metadata: {
      baseSouls: breakdown.base,
      affinityTier: breakdown.affinityTier,
      affinityPercent: breakdown.affinityPercent,
      affinityMultiplier: breakdown.affinityMultiplier,
      trainerPercent: breakdown.trainerPercent,
      approvedMultiplier: breakdown.approvedMultiplier,
      bonusSouls: breakdown.bonusSouls,
      xpAwarded,
    },
  }

  const updatedSubmission: WorkoutSubmission = {
    ...submission,
    status: 'approved',
    trainerFeedback: {
      trainerId: input.trainerId,
      trainerName,
      comment: feedback,
      verdict: 'approved',
      reviewedAt,
    },
    approvedSouls: breakdown.total,
    rejectionReason: null,
    reviewTransactionId: transactionId,
  }

  const updatedCharacter: Character = {
    ...character,
    xp: character.xp + xpAwarded,
  }

  return {
    world: {
      ...world,
      workoutSubmissions: world.workoutSubmissions.map((entry) =>
        entry.id === submission.id ? updatedSubmission : entry,
      ),
      pointTransactions: [...world.pointTransactions, transaction],
      characters: world.characters.map((entry) =>
        entry.id === character.id ? updatedCharacter : entry,
      ),
    },
    result: {
      status: 'approved',
      submissionId: submission.id,
      transactionId,
      soulsAwarded: breakdown.total,
      xpAwarded,
      breakdown,
      error: null,
    },
  }
}
