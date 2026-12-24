import type {
  BodyWeightLog,
  Character,
  ColossusContribution,
  EchoMessage,
  MonthlyColossus,
  NutritionCheckIn,
  NutritionPlan,
  PerformedSet,
  PersonalRecord,
  PointTransaction,
  RecoveryLog,
  Relic,
  Reward,
  RewardRedemption,
  WorkoutExercise,
  WorkoutLog,
  WorkoutLogExercise,
  WorkoutProgram,
  WorkoutSession,
  WorkoutSet,
  WorkoutSubmission,
  WorldState,
} from '../types'
import { calculateReadinessScore } from '../store/progression'
import {
  appendLedgerTransaction,
  calculateSubmissionXp,
  computeSubmissionSouls,
  createApprovalIdempotencyKey,
  type LedgerTransactionInput,
  type SoulsBreakdown,
} from '../store/souls'
import { summarizeExercises } from '../store/analytics'
import { detectNewPersonalRecords } from '../store/prs'
import {
  addColossusContribution,
  computeNutritionAdherence,
  createEcho,
  evaluateRelics,
} from '../store/rewards'
import { getMonthKey } from '../utils/date'
import {
  CLASSES,
  COSMETIC_ITEMS,
  EXERCISE_CODEX,
  REWARD_CATALOG,
  TIERS,
  TRAINERS,
  WEEKLY_CHALLENGES,
} from './catalog'

export const WORLD_SCHEMA_VERSION = 2

const DAY_MS = 86_400_000

function timestampDaysAgo(now: Date, daysAgo: number, utcHour = 18): string {
  const date = new Date(now.getTime() - daysAgo * DAY_MS)
  date.setUTCHours(utcHour, 0, 0, 0)
  return date.toISOString()
}

function dateDaysAgo(now: Date, daysAgo: number): string {
  return new Date(now.getTime() - daysAgo * DAY_MS).toISOString().slice(0, 10)
}

function sets(
  prefix: string,
  count: number,
  preset: Omit<WorkoutSet, 'id'>,
): WorkoutSet[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index + 1}`,
    ...preset,
  }))
}

function buildStrengthExercise(
  id: string,
  exerciseId: string,
  name: string,
  setsList: WorkoutSet[],
  notes?: string,
): WorkoutExercise {
  return {
    id,
    exerciseId,
    name,
    sets: setsList,
    ...(notes ? { notes } : {}),
  }
}

type RecoverySeed = Omit<
  RecoveryLog,
  | 'date'
  | 'readinessScore'
  | 'createdAt'
  | 'painNotes'
  | 'fatigue'
  | 'sleepQuality'
  | 'isRestDay'
> & {
  daysAgo: number
  painNotes?: string | null
  fatigue?: number
  sleepQuality?: number
  isRestDay?: boolean
}

function buildRecoveryLog(now: Date, seed: RecoverySeed): RecoveryLog {
  const { daysAgo, ...rest } = seed
  const date = dateDaysAgo(now, daysAgo)
  const fatigue = Math.max(1, Math.min(10, seed.fatigue ?? 11 - rest.energy))
  const sleepQuality = Math.max(
    1,
    Math.min(10, seed.sleepQuality ?? Math.round(rest.sleepHours * 1.1)),
  )
  const isRestDay = seed.isRestDay ?? false
  return {
    ...rest,
    fatigue,
    sleepQuality,
    isRestDay,
    date,
    readinessScore: calculateReadinessScore({
      ...rest,
      fatigue,
      sleepQuality,
    }),
    painNotes: rest.painNotes ?? null,
    createdAt: `${date}T07:30:00.000Z`,
  }
}

interface SeedSetDef {
  weightKg?: number
  reps?: number
  durationMinutes?: number
  distanceKm?: number
  rpe?: number
  isWarmup?: boolean
  label?: string
  restSeconds?: number
  completed?: boolean
}

interface SeedLogExerciseDef {
  exerciseId: string
  exerciseName: string
  sets: SeedSetDef[]
}

interface SeedLogArgs {
  id: string
  characterId: string
  programId: string | null
  sessionId: string | null
  submissionId?: string | null
  title: string
  workoutType: WorkoutLog['workoutType']
  source: WorkoutLog['source']
  status: WorkoutLog['status']
  performedAt: string
  exercises: SeedLogExerciseDef[]
  notes?: string
  evidenceVideoUrl?: string | null
  baseSouls?: number
  soulsAwarded?: number
  xpAwarded?: number
  reviewStatus?: WorkoutLog['reviewStatus']
  trainerFeedback?: WorkoutLog['trainerFeedback']
  rejectionReason?: string | null
  reviewedAt?: string | null
  lowHpWarning?: boolean
  hpAtWorkout?: number
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step
}

function inferRestSeconds(session: WorkoutSession, set: WorkoutSet): number {
  if (set.restSeconds != null) return set.restSeconds
  if (set.isWarmup) return 75
  if (session.workoutType === 'hypertrophy') return 75
  if (session.workoutType === 'endurance') return 60
  if (session.workoutType === 'mobility') return 30
  if (set.label === 'Top Set') return 240
  if (set.label === 'Back-off') return 180
  if (session.workoutType === 'strength') return 150
  return 90
}

function attachRestSeconds(program: WorkoutProgram): WorkoutProgram {
  return {
    ...program,
    sessions: program.sessions.map((session) => ({
      ...session,
      exercises: session.exercises.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({
          ...set,
          restSeconds: inferRestSeconds(session, set),
        })),
      })),
    })),
  }
}

function buildNutritionCheckInSeed(
  now: Date,
  plan: NutritionPlan,
  id: string,
  daysAgo: number,
  actual: {
    calories: number
    proteinG: number
    carbsG: number
    fatG: number
    waterMl: number
  },
  notes: string,
): NutritionCheckIn {
  const date = dateDaysAgo(now, daysAgo)
  const adherencePercent = computeNutritionAdherence(plan, actual)
  return {
    id,
    characterId: plan.characterId,
    date,
    ...actual,
    adherencePercent,
    compliant: adherencePercent >= 75,
    notes,
    createdAt: `${date}T18:30:00.000Z`,
    xpAwarded: 0,
    soulsAwarded: 0,
  }
}

function buildSeedLog(args: SeedLogArgs): WorkoutLog {
  const exercises: WorkoutLogExercise[] = args.exercises.map((exercise, exerciseIndex) => ({
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.exerciseName,
    sets: exercise.sets.map((set, setIndex): PerformedSet => ({
      id: `${args.id}-ex${exerciseIndex}-set${setIndex}`,
      setIndex,
      weightKg: set.weightKg,
      reps: set.reps,
      durationMinutes: set.durationMinutes,
      distanceKm: set.distanceKm,
      rpe: set.rpe,
      isWarmup: set.isWarmup,
      label: set.label,
      restSeconds: set.restSeconds,
      completed: set.completed ?? true,
    })),
  }))
  const summary = summarizeExercises(exercises)
  return {
    id: args.id,
    characterId: args.characterId,
    programId: args.programId,
    sessionId: args.sessionId,
    submissionId: args.submissionId ?? null,
    idempotencyKey: `seed:${args.id}`,
    title: args.title,
    workoutType: args.workoutType,
    source: args.source,
    status: args.status,
    performedAt: args.performedAt,
    createdAt: args.performedAt,
    exercises,
    totalVolumeKg: summary.totalVolumeKg,
    totalSets: summary.totalSets,
    totalDistanceKm: summary.totalDistanceKm,
    durationMinutes: summary.durationMinutes,
    evidenceVideoUrl: args.evidenceVideoUrl ?? null,
    notes: args.notes ?? '',
    baseSouls: args.baseSouls ?? 0,
    soulsAwarded: args.soulsAwarded ?? 0,
    xpAwarded: args.xpAwarded ?? 0,
    reviewStatus: args.reviewStatus ?? null,
    trainerFeedback: args.trainerFeedback ?? null,
    rejectionReason: args.rejectionReason ?? null,
    reviewedAt: args.reviewedAt ?? null,
    ...(args.hpAtWorkout != null ? { hpAtWorkout: args.hpAtWorkout } : {}),
    ...(args.lowHpWarning ? { lowHpWarning: true } : {}),
  }
}

function sessionToSeedDefs(
  session: WorkoutSession,
  weightScale: number,
  enduranceScale: number,
): SeedLogExerciseDef[] {
  return session.exercises.map((exercise) => ({
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.name,
    sets: exercise.sets.map((set) => ({
      weightKg:
        set.weightKg != null
          ? roundToStep(set.weightKg * weightScale, 2.5)
          : undefined,
      reps: set.reps,
      durationMinutes:
        set.durationMinutes != null
          ? Math.max(1, Math.round(set.durationMinutes * enduranceScale))
          : undefined,
      distanceKm:
        set.distanceKm != null
          ? Math.round(set.distanceKm * enduranceScale * 10) / 10
          : undefined,
      rpe: set.rpe,
      isWarmup: set.isWarmup,
      label: set.label,
      restSeconds: set.restSeconds,
      completed: true,
    })),
  }))
}

function buildLedger(
  now: Date,
  approvedBreakdown: SoulsBreakdown,
): PointTransaction[] {
  const entries: Array<LedgerTransactionInput & { daysAgo: number }> = [
    {
      id: 'TX-KAEL-001',
      characterId: 'char-kael',
      amount: 100,
      type: 'milestone',
      description: 'Awakened — Oath of the Ironbound sworn',
      sourceType: 'milestone',
      sourceId: 'char-kael',
      idempotencyKey: 'seed:char-kael:awakening',
      daysAgo: 96,
    },
    {
      id: 'TX-KAEL-002',
      characterId: 'char-kael',
      amount: 216,
      type: 'workout_approval',
      description: 'Deadlift 130 kg × 5 approved',
      sourceType: 'system',
      sourceId: 'seed-kael-deadlift-130',
      idempotencyKey: 'seed:kael:deadlift-130',
      approvedBy: 'trainer-gunnar',
      daysAgo: 44,
    },
    {
      id: 'TX-KAEL-003',
      characterId: 'char-kael',
      amount: 81,
      type: 'consistency',
      description: 'Consistency tithe — 3-week streak',
      sourceType: 'milestone',
      sourceId: 'seed-kael-streak-3w',
      idempotencyKey: 'seed:kael:streak-3w',
      daysAgo: 30,
    },
    {
      id: 'TX-KAEL-007',
      characterId: 'char-kael',
      amount: -180,
      type: 'cosmetic_purchase',
      description: 'Shrine purchase — Crimson Penitent Robe',
      sourceType: 'cosmetic',
      sourceId: 'robe-crimson',
      idempotencyKey: 'cosmetic-purchase:char-kael:robe-crimson',
      reason: 'Cosmetic purchase',
      daysAgo: 21,
    },
    {
      id: 'TX-KAEL-004',
      characterId: 'char-kael',
      amount: 45,
      type: 'recovery',
      description: 'Recovery ritual — 7 nights of 7+ hours sleep',
      sourceType: 'recovery',
      sourceId: 'seed-kael-recovery-7',
      idempotencyKey: 'seed:kael:recovery-7',
      daysAgo: 17,
    },
    {
      id: 'TX-KAEL-005',
      characterId: 'char-kael',
      amount: approvedBreakdown.total,
      type: 'workout_approval',
      description: 'Workout approved — Back Squat 120 kg — Depth Check',
      sourceType: 'workout_submission',
      sourceId: 'sub-kael-squat-approved',
      idempotencyKey: createApprovalIdempotencyKey('sub-kael-squat-approved'),
      approvedBy: 'trainer-gunnar',
      metadata: {
        baseSouls: approvedBreakdown.base,
        affinityTier: approvedBreakdown.affinityTier,
        affinityPercent: approvedBreakdown.affinityPercent,
        affinityMultiplier: approvedBreakdown.affinityMultiplier,
        trainerPercent: approvedBreakdown.trainerPercent,
        approvedMultiplier: approvedBreakdown.approvedMultiplier,
        bonusSouls: approvedBreakdown.bonusSouls,
        xpAwarded: calculateSubmissionXp(approvedBreakdown.base),
      },
      daysAgo: 4,
    },
    {
      id: 'TX-KAEL-006',
      characterId: 'char-kael',
      amount: 60,
      type: 'quest',
      description: 'Technique block — paused bench press completed',
      sourceType: 'milestone',
      sourceId: 'seed-kael-bench-block',
      idempotencyKey: 'seed:kael:bench-block',
      daysAgo: 2,
    },
    {
      id: 'TX-KAEL-008',
      characterId: 'char-kael',
      amount: -120,
      type: 'reward',
      description: 'Reward redeemed — Protein Shake on the House',
      sourceType: 'reward',
      sourceId: 'red-kael-protein',
      idempotencyKey: 'seed:kael:redemption-protein',
      reason: 'Reward redemption',
      daysAgo: 2,
    },
    {
      id: 'TX-SERA-001',
      characterId: 'char-sera',
      amount: 100,
      type: 'milestone',
      description: 'Awakened — Oath of the Forgeborn sworn',
      sourceType: 'milestone',
      sourceId: 'char-sera',
      idempotencyKey: 'seed:char-sera:awakening',
      daysAgo: 64,
    },
    {
      id: 'TX-SERA-002',
      characterId: 'char-sera',
      amount: 196,
      type: 'workout_approval',
      description: 'Push day — Gilded Delts approved',
      sourceType: 'system',
      sourceId: 'seed-sera-push-1',
      idempotencyKey: 'seed:sera:push-1',
      approvedBy: 'trainer-lyra',
      daysAgo: 33,
    },
    {
      id: 'TX-SERA-003',
      characterId: 'char-sera',
      amount: 72,
      type: 'consistency',
      description: 'Consistency tithe — 4-week forge streak',
      sourceType: 'milestone',
      sourceId: 'seed-sera-streak-4w',
      idempotencyKey: 'seed:sera:streak-4w',
      daysAgo: 19,
    },
    {
      id: 'TX-SERA-004',
      characterId: 'char-sera',
      amount: 54,
      type: 'recovery',
      description: 'Recovery ritual — deload week honored',
      sourceType: 'recovery',
      sourceId: 'seed-sera-deload',
      idempotencyKey: 'seed:sera:deload',
      daysAgo: 6,
    },
    {
      id: 'TX-SERA-005',
      characterId: 'char-sera',
      amount: -200,
      type: 'reward',
      description: 'Reward redeemed — Guest Pass for a Friend',
      sourceType: 'reward',
      sourceId: 'red-sera-guest',
      idempotencyKey: 'seed:sera:redemption-guest',
      reason: 'Reward redemption',
      daysAgo: 1,
    },
    {
      id: 'TX-REN-001',
      characterId: 'char-ren',
      amount: 100,
      type: 'milestone',
      description: 'Awakened — Oath of the Windsworn sworn',
      sourceType: 'milestone',
      sourceId: 'char-ren',
      idempotencyKey: 'seed:char-ren:awakening',
      daysAgo: 140,
    },
    {
      id: 'TX-REN-002',
      characterId: 'char-ren',
      amount: 218,
      type: 'workout_approval',
      description: 'Long Trail 16 km — The Long Road approved',
      sourceType: 'system',
      sourceId: 'seed-ren-long-trail',
      idempotencyKey: 'seed:ren:long-trail',
      approvedBy: 'trainer-kaze',
      daysAgo: 46,
    },
    {
      id: 'TX-REN-003',
      characterId: 'char-ren',
      amount: 150,
      type: 'workout_approval',
      description: 'Interval Ladder 6 × 800 m approved',
      sourceType: 'system',
      sourceId: 'seed-ren-intervals',
      idempotencyKey: 'seed:ren:intervals',
      approvedBy: 'trainer-kaze',
      daysAgo: 27,
    },
    {
      id: 'TX-REN-006',
      characterId: 'char-ren',
      amount: -240,
      type: 'cosmetic_purchase',
      description: 'Shrine purchase — Tidewoven Shroud',
      sourceType: 'cosmetic',
      sourceId: 'robe-tide',
      idempotencyKey: 'cosmetic-purchase:char-ren:robe-tide',
      reason: 'Cosmetic purchase',
      daysAgo: 18,
    },
    {
      id: 'TX-REN-004',
      characterId: 'char-ren',
      amount: 90,
      type: 'consistency',
      description: 'Consistency tithe — 30-day streak',
      sourceType: 'milestone',
      sourceId: 'seed-ren-streak-30',
      idempotencyKey: 'seed:ren:streak-30',
      daysAgo: 12,
    },
    {
      id: 'TX-REN-007',
      characterId: 'char-ren',
      amount: -120,
      type: 'reward',
      description: 'Reward redeemed — Protein Shake on the House',
      sourceType: 'reward',
      sourceId: 'red-ren-shake',
      idempotencyKey: 'seed:ren:redemption-shake',
      reason: 'Reward redemption',
      daysAgo: 5,
    },
    {
      id: 'TX-REN-005',
      characterId: 'char-ren',
      amount: 48,
      type: 'recovery',
      description: 'Recovery ritual — mobility week',
      sourceType: 'recovery',
      sourceId: 'seed-ren-mobility-week',
      idempotencyKey: 'seed:ren:mobility-week',
      daysAgo: 3,
    },
  ]

  return entries.reduce<PointTransaction[]>((ledger, entry) => {
    const { daysAgo, ...input } = entry
    const transaction = appendLedgerTransaction(ledger, {
      ...input,
      createdAt: timestampDaysAgo(now, daysAgo, 16),
    })
    return [...ledger, transaction]
  }, [])
}

export function buildSeedWorld(referenceDate: Date = new Date()): WorldState {
  const now = referenceDate

  let programs: WorkoutProgram[] = [
    {
      id: 'prog-iron-covenant',
      title: 'Covenant of Iron — 5/3/1 Ascent',
      archetype: 'powerlifting',
      description:
        'A four-day strength covenant built around slow warm-up ramps, one honest top set, and patient back-off work.',
      weeks: 8,
      sessionsPerWeek: 4,
      characterId: 'char-kael',
      isTemplate: false,
      createdAt: timestampDaysAgo(now, 90, 9),
      sessions: [
        {
          id: 'sess-iron-deadlift',
          dayLabel: 'Day 1',
          title: 'Deadlift — The Ascent',
          focus: 'Posterior Chain',
          workoutType: 'strength',
          estimatedMinutes: 75,
          soulsReward: 200,
          exercises: [
            buildStrengthExercise(
              'wex-iron-deadlift',
              'ex-deadlift',
              'Deadlift',
              [
                {
                  id: 'set-dl-90',
                  weightKg: 90,
                  reps: 5,
                  rpe: 5,
                  isWarmup: true,
                  label: 'Warm-up 1',
                },
                {
                  id: 'set-dl-100',
                  weightKg: 100,
                  reps: 3,
                  rpe: 6,
                  isWarmup: true,
                  label: 'Warm-up 2',
                },
                {
                  id: 'set-dl-120',
                  weightKg: 120,
                  reps: 2,
                  rpe: 7,
                  isWarmup: true,
                  label: 'Warm-up 3',
                },
                {
                  id: 'set-dl-140',
                  weightKg: 140,
                  reps: 5,
                  rpe: 8.5,
                  label: 'Top Set',
                },
                {
                  id: 'set-dl-backoff-1',
                  weightKg: 125,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
                {
                  id: 'set-dl-backoff-2',
                  weightKg: 125,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
              ],
              'Progressive warm-up ramp: 90 → 100 → 120 → 140 kg. Belt on from 120 kg. Brace hard before every pull.',
            ),
            buildStrengthExercise(
              'wex-iron-row',
              'ex-barbell-row',
              'Barbell Row',
              sets('set-row', 4, { weightKg: 70, reps: 8, rpe: 8 }),
              'Strict torso angle — no jerking the bar.',
            ),
            buildStrengthExercise(
              'wex-iron-plank',
              'ex-plank',
              'Plank',
              sets('set-dl-plank', 3, {
                durationMinutes: 1,
                rpe: 7,
                label: '60 s hold',
              }),
              'Ribs tucked, glutes tight. Stop when the low back sags.',
            ),
          ],
        },
        {
          id: 'sess-iron-bench',
          dayLabel: 'Day 2',
          title: 'Bench Press — The Anvil',
          focus: 'Chest & Triceps',
          workoutType: 'strength',
          estimatedMinutes: 65,
          soulsReward: 170,
          exercises: [
            buildStrengthExercise(
              'wex-iron-bench',
              'ex-bench-press',
              'Bench Press',
              [
                {
                  id: 'set-bench-60',
                  weightKg: 60,
                  reps: 5,
                  rpe: 5,
                  isWarmup: true,
                  label: 'Warm-up 1',
                },
                {
                  id: 'set-bench-85',
                  weightKg: 85,
                  reps: 3,
                  rpe: 6.5,
                  isWarmup: true,
                  label: 'Warm-up 2',
                },
                {
                  id: 'set-bench-100',
                  weightKg: 100,
                  reps: 5,
                  rpe: 8.5,
                  label: 'Top Set',
                },
                {
                  id: 'set-bench-backoff-1',
                  weightKg: 90,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
                {
                  id: 'set-bench-backoff-2',
                  weightKg: 90,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
              ],
              'Paused on the chest for one count on every rep.',
            ),
            buildStrengthExercise(
              'wex-iron-incline-db',
              'ex-incline-dumbbell-press',
              'Incline Dumbbell Press',
              sets('set-bench-db', 3, { weightKg: 28, reps: 8, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-iron-pushdown',
              'ex-triceps-pushdown',
              'Triceps Pushdown',
              sets('set-bench-pushdown', 3, { weightKg: 30, reps: 12, rpe: 8 }),
            ),
          ],
        },
        {
          id: 'sess-iron-squat',
          dayLabel: 'Day 3',
          title: 'Back Squat — The Pillar',
          focus: 'Quads & Core',
          workoutType: 'strength',
          estimatedMinutes: 70,
          soulsReward: 200,
          exercises: [
            buildStrengthExercise(
              'wex-iron-squat',
              'ex-back-squat',
              'Back Squat',
              [
                {
                  id: 'set-squat-60',
                  weightKg: 60,
                  reps: 5,
                  rpe: 5,
                  isWarmup: true,
                  label: 'Warm-up 1',
                },
                {
                  id: 'set-squat-90',
                  weightKg: 90,
                  reps: 3,
                  rpe: 6.5,
                  isWarmup: true,
                  label: 'Warm-up 2',
                },
                {
                  id: 'set-squat-105',
                  weightKg: 105,
                  reps: 2,
                  rpe: 7,
                  isWarmup: true,
                  label: 'Warm-up 3',
                },
                {
                  id: 'set-squat-120',
                  weightKg: 120,
                  reps: 5,
                  rpe: 8.5,
                  label: 'Top Set',
                },
                {
                  id: 'set-squat-backoff-1',
                  weightKg: 105,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
                {
                  id: 'set-squat-backoff-2',
                  weightKg: 105,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
              ],
              'Ramp: 60 → 90 → 105 → 120 kg. Sit down between the hips and drive up evenly.',
            ),
            buildStrengthExercise(
              'wex-iron-rdl',
              'ex-romanian-deadlift',
              'Romanian Deadlift',
              sets('set-squat-rdl', 3, { weightKg: 80, reps: 8, rpe: 7.5 }),
            ),
            buildStrengthExercise(
              'wex-iron-squat-plank',
              'ex-plank',
              'Plank',
              sets('set-squat-plank', 3, {
                durationMinutes: 1,
                rpe: 7,
                label: '60 s hold',
              }),
            ),
          ],
        },
        {
          id: 'sess-iron-press',
          dayLabel: 'Day 4',
          title: 'Overhead Press — The Standard',
          focus: 'Shoulders & Back',
          workoutType: 'strength',
          estimatedMinutes: 55,
          soulsReward: 150,
          exercises: [
            buildStrengthExercise(
              'wex-iron-ohp',
              'ex-overhead-press',
              'Overhead Press',
              [
                {
                  id: 'set-ohp-40',
                  weightKg: 40,
                  reps: 5,
                  rpe: 5,
                  isWarmup: true,
                  label: 'Warm-up 1',
                },
                {
                  id: 'set-ohp-50',
                  weightKg: 50,
                  reps: 3,
                  rpe: 6.5,
                  isWarmup: true,
                  label: 'Warm-up 2',
                },
                {
                  id: 'set-ohp-60',
                  weightKg: 60,
                  reps: 5,
                  rpe: 8.5,
                  label: 'Top Set',
                },
                {
                  id: 'set-ohp-backoff-1',
                  weightKg: 52.5,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
                {
                  id: 'set-ohp-backoff-2',
                  weightKg: 52.5,
                  reps: 5,
                  rpe: 7.5,
                  label: 'Back-off',
                },
              ],
            ),
            buildStrengthExercise(
              'wex-iron-pulldown',
              'ex-lat-pulldown',
              'Lat Pulldown',
              sets('set-press-pulldown', 4, { weightKg: 60, reps: 10, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-iron-press-row',
              'ex-barbell-row',
              'Barbell Row',
              sets('set-press-row', 3, { weightKg: 60, reps: 10, rpe: 7.5 }),
            ),
          ],
        },
      ],
    },
    {
      id: 'prog-gilded-forge',
      title: 'The Gilded Forge — Push · Pull · Legs',
      archetype: 'bodybuilding',
      description:
        'A four-day hypertrophy split chasing tension, tempo, and symmetry with deliberate accessory volume.',
      weeks: 6,
      sessionsPerWeek: 4,
      characterId: 'char-sera',
      isTemplate: false,
      createdAt: timestampDaysAgo(now, 60, 9),
      sessions: [
        {
          id: 'sess-forge-push',
          dayLabel: 'Day 1',
          title: 'Push — Gilded Delts',
          focus: 'Chest · Shoulders · Triceps',
          workoutType: 'hypertrophy',
          estimatedMinutes: 60,
          soulsReward: 140,
          exercises: [
            buildStrengthExercise(
              'wex-forge-incline',
              'ex-incline-dumbbell-press',
              'Incline Dumbbell Press',
              sets('set-forge-incline', 4, { weightKg: 26, reps: 10, rpe: 8 }),
              'Two-second eccentric on every rep.',
            ),
            buildStrengthExercise(
              'wex-forge-bench',
              'ex-bench-press',
              'Bench Press',
              sets('set-forge-bench', 3, { weightKg: 60, reps: 8, rpe: 7.5 }),
            ),
            buildStrengthExercise(
              'wex-forge-lateral-push',
              'ex-lateral-raise',
              'Lateral Raise',
              sets('set-forge-lateral-push', 4, { weightKg: 10, reps: 15, rpe: 8 }),
              'Slight forward lean, lead with the elbow.',
            ),
            buildStrengthExercise(
              'wex-forge-pushdown',
              'ex-triceps-pushdown',
              'Triceps Pushdown',
              sets('set-forge-pushdown', 3, { weightKg: 25, reps: 12, rpe: 8 }),
            ),
          ],
        },
        {
          id: 'sess-forge-pull',
          dayLabel: 'Day 2',
          title: 'Pull — Broad Back',
          focus: 'Back · Biceps',
          workoutType: 'hypertrophy',
          estimatedMinutes: 55,
          soulsReward: 135,
          exercises: [
            buildStrengthExercise(
              'wex-forge-pulldown',
              'ex-lat-pulldown',
              'Lat Pulldown',
              sets('set-forge-pulldown', 4, { weightKg: 55, reps: 10, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-row',
              'ex-barbell-row',
              'Barbell Row',
              sets('set-forge-row', 4, { weightKg: 60, reps: 8, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-curl',
              'ex-cable-curl',
              'Cable Curl',
              sets('set-forge-curl', 4, { weightKg: 18, reps: 12, rpe: 8 }),
              'Elbows pinned — no swinging.',
            ),
          ],
        },
        {
          id: 'sess-forge-legs',
          dayLabel: 'Day 3',
          title: 'Legs — Sculpted Foundation',
          focus: 'Glutes · Quads · Hamstrings',
          workoutType: 'hypertrophy',
          estimatedMinutes: 70,
          soulsReward: 150,
          exercises: [
            buildStrengthExercise(
              'wex-forge-hipthrust',
              'ex-hip-thrust',
              'Hip Thrust',
              sets('set-forge-hipthrust', 4, { weightKg: 110, reps: 10, rpe: 8 }),
              'One-second squeeze at the top of each rep.',
            ),
            buildStrengthExercise(
              'wex-forge-rdl',
              'ex-romanian-deadlift',
              'Romanian Deadlift',
              sets('set-forge-rdl', 3, { weightKg: 70, reps: 10, rpe: 7.5 }),
            ),
            buildStrengthExercise(
              'wex-forge-legpress',
              'ex-leg-press',
              'Leg Press',
              sets('set-forge-legpress', 4, { weightKg: 140, reps: 12, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-legs-plank',
              'ex-plank',
              'Plank',
              sets('set-forge-legs-plank', 3, {
                durationMinutes: 1,
                rpe: 7,
                label: '60 s hold',
              }),
            ),
          ],
        },
        {
          id: 'sess-forge-arms',
          dayLabel: 'Day 4',
          title: 'Shoulders & Arms — Finisher',
          focus: 'Delts · Arms · Pump',
          workoutType: 'hypertrophy',
          estimatedMinutes: 45,
          soulsReward: 120,
          exercises: [
            buildStrengthExercise(
              'wex-forge-lateral-arms',
              'ex-lateral-raise',
              'Lateral Raise',
              sets('set-forge-lateral-arms', 4, { weightKg: 10, reps: 15, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-curl-arms',
              'ex-cable-curl',
              'Cable Curl',
              sets('set-forge-curl-arms', 4, { weightKg: 20, reps: 12, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-pushdown-arms',
              'ex-triceps-pushdown',
              'Triceps Pushdown',
              sets('set-forge-pushdown-arms', 4, { weightKg: 28, reps: 12, rpe: 8 }),
            ),
            buildStrengthExercise(
              'wex-forge-incline-arms',
              'ex-incline-dumbbell-press',
              'Incline Dumbbell Press',
              sets('set-forge-incline-arms', 3, { weightKg: 22, reps: 12, rpe: 7.5 }),
            ),
          ],
        },
      ],
    },
    {
      id: 'prog-windsworn-trail',
      title: 'Windsworn Trail Protocol',
      archetype: 'running',
      description:
        'A five-day running block balancing easy aerobic miles, honest intervals, a long trail effort, and deliberate recovery.',
      weeks: 10,
      sessionsPerWeek: 5,
      characterId: 'char-ren',
      isTemplate: false,
      createdAt: timestampDaysAgo(now, 120, 9),
      sessions: [
        {
          id: 'sess-run-easy',
          dayLabel: 'Day 1',
          title: 'Easy Aerobic — Ember Flow',
          focus: 'Zone 2 Base',
          workoutType: 'endurance',
          estimatedMinutes: 45,
          soulsReward: 110,
          exercises: [
            buildStrengthExercise(
              'wex-run-easy',
              'ex-easy-run',
              'Easy Run',
              [
                {
                  id: 'set-run-easy-45',
                  durationMinutes: 45,
                  distanceKm: 7.5,
                  rpe: 4,
                  label: 'Zone 2',
                },
              ],
              'Conversational pace. If you cannot speak a full sentence, slow down.',
            ),
          ],
        },
        {
          id: 'sess-run-intervals',
          dayLabel: 'Day 2',
          title: 'Interval Ladder — 6 × 800 m',
          focus: 'VO2 Max',
          workoutType: 'endurance',
          estimatedMinutes: 55,
          soulsReward: 160,
          exercises: [
            buildStrengthExercise(
              'wex-run-intervals',
              'ex-interval-800',
              '800 m Intervals',
              [
                {
                  id: 'set-int-warmup',
                  durationMinutes: 15,
                  rpe: 3,
                  label: 'Warm-up jog',
                },
                ...Array.from({ length: 6 }, (_, index) => ({
                  id: `set-int-rep-${index + 1}`,
                  distanceKm: 0.8,
                  durationMinutes: 3.5,
                  rpe: 8,
                  label: `800 m rep ${index + 1}`,
                })),
                {
                  id: 'set-int-cooldown',
                  durationMinutes: 10,
                  rpe: 3,
                  label: 'Cool-down jog',
                },
              ],
              'Equal-jog recovery between reps. Hold back on rep one.',
            ),
          ],
        },
        {
          id: 'sess-run-long',
          dayLabel: 'Day 3',
          title: 'Long Trail — The Long Road',
          focus: 'Aerobic Endurance',
          workoutType: 'endurance',
          estimatedMinutes: 95,
          soulsReward: 190,
          exercises: [
            buildStrengthExercise(
              'wex-run-long',
              'ex-long-trail-run',
              'Long Trail Run',
              [
                {
                  id: 'set-run-long-16',
                  durationMinutes: 95,
                  distanceKm: 16,
                  rpe: 6,
                  label: 'Trail effort',
                },
              ],
              'Fuel early, walk the steep pitches, finish with something left.',
            ),
          ],
        },
        {
          id: 'sess-run-tempo',
          dayLabel: 'Day 4',
          title: 'Tempo — Threshold Keep',
          focus: 'Lactate Threshold',
          workoutType: 'endurance',
          estimatedMinutes: 50,
          soulsReward: 150,
          exercises: [
            buildStrengthExercise(
              'wex-run-tempo',
              'ex-easy-run',
              'Easy Run',
              [
                {
                  id: 'set-tempo-warmup',
                  durationMinutes: 10,
                  rpe: 3,
                  label: 'Warm-up',
                },
                {
                  id: 'set-tempo-block',
                  durationMinutes: 20,
                  distanceKm: 5.2,
                  rpe: 7.5,
                  label: 'Tempo block',
                },
                {
                  id: 'set-tempo-cooldown',
                  durationMinutes: 10,
                  rpe: 3,
                  label: 'Cool-down',
                },
              ],
              'Comfortably hard — controlled breathing, steady stride.',
            ),
          ],
        },
        {
          id: 'sess-run-strides',
          dayLabel: 'Day 5',
          title: 'Strides & Mobility — Recovery',
          focus: 'Mobility',
          workoutType: 'mobility',
          estimatedMinutes: 30,
          soulsReward: 80,
          exercises: [
            buildStrengthExercise(
              'wex-run-strides',
              'ex-strides-mobility',
              'Strides & Mobility',
              [
                {
                  id: 'set-run-strides-30',
                  durationMinutes: 30,
                  rpe: 3,
                  label: 'Strides + mobility flow',
                },
              ],
            ),
          ],
        },
      ],
    },
  ]

  programs = programs.map(attachRestSeconds)

  const characters: Character[] = [
    {
      id: 'char-kael',
      accountEmail: 'kael.varen@ashen.demo',
      name: 'Kael Varen',
      classId: 'ironbound',
      tierId: 'veteran',
      trainerId: 'trainer-gunnar',
      sprite: { kind: 'preset', presetId: 'iron-warden' },
      hp: { current: 132, max: 150 },
      attributes: { STR: 34, END: 26, AGI: 18, GRIP: 31, POSTURE: 22 },
      xp: 2480,
      streakDays: 12,
      programId: 'prog-iron-covenant',
      joinedAt: timestampDaysAgo(now, 96, 10),
      isDemo: true,
      ownedCosmeticIds: ['robe-crimson', 'title-kindled'],
      equippedCosmetics: {
        robeId: 'robe-crimson',
        gearId: null,
        titleId: null,
        effectId: null,
      },
    },
    {
      id: 'char-sera',
      accountEmail: 'sera.voss@ashen.demo',
      name: 'Sera Voss',
      classId: 'forgeborn',
      tierId: 'intermediate',
      trainerId: 'trainer-lyra',
      sprite: { kind: 'preset', presetId: 'gilded-sculptor' },
      hp: { current: 118, max: 120 },
      attributes: { STR: 24, END: 22, AGI: 20, GRIP: 19, POSTURE: 26 },
      xp: 1420,
      streakDays: 7,
      programId: 'prog-gilded-forge',
      joinedAt: timestampDaysAgo(now, 64, 10),
      isDemo: true,
      ownedCosmeticIds: ['title-ashwalker', 'title-kindled'],
      equippedCosmetics: {
        robeId: null,
        gearId: null,
        titleId: 'title-ashwalker',
        effectId: null,
      },
    },
    {
      id: 'char-ren',
      accountEmail: 'ren.ishikawa@ashen.demo',
      name: 'Ren Ishikawa',
      classId: 'windsworn',
      tierId: 'athlete',
      trainerId: 'trainer-kaze',
      sprite: { kind: 'preset', presetId: 'wind-runner' },
      hp: { current: 50, max: 180 },
      attributes: { STR: 16, END: 38, AGI: 35, GRIP: 14, POSTURE: 28 },
      xp: 3920,
      streakDays: 31,
      programId: 'prog-windsworn-trail',
      joinedAt: timestampDaysAgo(now, 140, 10),
      isDemo: true,
      ownedCosmeticIds: ['robe-tide', 'title-unbroken', 'title-kindled'],
      equippedCosmetics: {
        robeId: 'robe-tide',
        gearId: 'gear-lantern',
        titleId: 'title-unbroken',
        effectId: null,
      },
    },
  ]

  const kael = characters[0]
  const approvedBase: WorkoutSubmission = {
    id: 'sub-kael-squat-approved',
    characterId: 'char-kael',
    programId: 'prog-iron-covenant',
    sessionId: 'sess-iron-squat',
    workoutLogId: 'log-kael-squat-approved',
    workoutTitle: 'Back Squat 120 kg — Depth Check',
    workoutType: 'strength',
    submittedAt: timestampDaysAgo(now, 5, 17),
    status: 'approved',
    evidenceVideoUrl: 'https://www.youtube.com/watch?v=ultWZbUMPL8',
    notes: 'Working set 120 kg × 5, focusing on depth and a steady brace out of the hole.',
    baseSouls: 170,
    trainerFeedback: {
      trainerId: 'trainer-gunnar',
      trainerName: 'Gunnar Halvorsen',
      comment:
        'Depth is clean below parallel and your brace holds out of the hole. Keep the bar over mid-foot on the last rep and this weight is yours for a triple next block.',
      verdict: 'approved',
      reviewedAt: timestampDaysAgo(now, 4, 9),
    },
    approvedSouls: null,
    rejectionReason: null,
    reviewTransactionId: 'TX-KAEL-005',
  }

  const approvedBreakdown = computeSubmissionSouls(
    approvedBase,
    kael,
    CLASSES,
    TRAINERS,
  )

  const workoutSubmissions: WorkoutSubmission[] = [
    {
      id: 'sub-kael-deadlift-pending',
      characterId: 'char-kael',
      programId: 'prog-iron-covenant',
      sessionId: 'sess-iron-deadlift',
      workoutLogId: 'log-kael-deadlift-pending',
      workoutTitle: 'Deadlift 140 kg — Top Set Form Check',
      workoutType: 'strength',
      submittedAt: timestampDaysAgo(now, 1, 19),
      status: 'pending',
      evidenceVideoUrl: 'https://www.youtube.com/watch?v=op9kVnSso6Q',
      notes:
        'Side angle for bracing and lockout. Ramp 90 → 100 → 120 → 140 kg felt strong; top set was a clean five.',
      baseSouls: 200,
      trainerFeedback: null,
      approvedSouls: null,
      rejectionReason: null,
      reviewTransactionId: null,
    },
    {
      ...approvedBase,
      approvedSouls: approvedBreakdown.total,
    },
  ]

  const recoveryLogs: RecoveryLog[] = [
    buildRecoveryLog(now, {
      id: 'rec-kael-1',
      characterId: 'char-kael',
      daysAgo: 6,
      sleepHours: 7.4,
      restingHeartRate: 59,
      soreness: 5,
      stress: 4,
      energy: 7,
      notes: 'Squat depth felt crisp; hips a little tight in the morning.',
      painNotes: null,
    }),
    buildRecoveryLog(now, {
      id: 'rec-kael-2',
      characterId: 'char-kael',
      daysAgo: 5,
      sleepHours: 7.9,
      restingHeartRate: 58,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Strong session. Ramp weights moved fast.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-kael-3',
      characterId: 'char-kael',
      daysAgo: 4,
      sleepHours: 6.5,
      restingHeartRate: 61,
      soreness: 6,
      stress: 5,
      energy: 6,
      notes: 'Work ran late. Kept accessories short and went to bed early.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-kael-4',
      characterId: 'char-kael',
      daysAgo: 3,
      sleepHours: 8.1,
      restingHeartRate: 57,
      soreness: 4,
      stress: 3,
      energy: 9,
      notes: 'Best sleep of the week. Deadlift setup clicked.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-kael-5',
      characterId: 'char-kael',
      daysAgo: 2,
      sleepHours: 7.2,
      restingHeartRate: 60,
      soreness: 6,
      stress: 4,
      energy: 7,
      notes: 'Mild hamstring tightness after pulls — mobility done in the evening.',
      painNotes: null,
    }),
    buildRecoveryLog(now, {
      id: 'rec-kael-6',
      characterId: 'char-kael',
      daysAgo: 1,
      sleepHours: 7.6,
      restingHeartRate: 58,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Ready for the top set. Submitted deadlift form check.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-1',
      characterId: 'char-sera',
      daysAgo: 6,
      sleepHours: 7.2,
      restingHeartRate: 62,
      soreness: 5,
      stress: 4,
      energy: 7,
      notes: 'Solid push day. Delts full, elbows happy.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-2',
      characterId: 'char-sera',
      daysAgo: 5,
      sleepHours: 7.6,
      restingHeartRate: 61,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Pull day tempo work felt controlled.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-3',
      characterId: 'char-sera',
      daysAgo: 4,
      sleepHours: 6.8,
      restingHeartRate: 63,
      soreness: 6,
      stress: 5,
      energy: 6,
      notes: 'Glutes sore from hip thrusts. Kept the walk easy.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-4',
      characterId: 'char-sera',
      daysAgo: 3,
      sleepHours: 7.9,
      restingHeartRate: 60,
      soreness: 4,
      stress: 3,
      energy: 9,
      notes: 'Legs felt springy after a proper warm-up.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-5',
      characterId: 'char-sera',
      daysAgo: 2,
      sleepHours: 7.4,
      restingHeartRate: 61,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Arm finisher pump was unreal. Hydration on point.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-sera-6',
      characterId: 'char-sera',
      daysAgo: 1,
      sleepHours: 7.1,
      restingHeartRate: 62,
      soreness: 5,
      stress: 4,
      energy: 7,
      notes: 'Ready for push day. Shoulders loose.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-1',
      characterId: 'char-ren',
      daysAgo: 6,
      sleepHours: 7.8,
      restingHeartRate: 48,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Easy miles at sunrise. Legs light.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-2',
      characterId: 'char-ren',
      daysAgo: 5,
      sleepHours: 8.2,
      restingHeartRate: 47,
      soreness: 3,
      stress: 2,
      energy: 9,
      notes: 'Intervals felt smooth. Held back on rep one like planned.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-3',
      characterId: 'char-ren',
      daysAgo: 4,
      sleepHours: 7.5,
      restingHeartRate: 50,
      soreness: 6,
      stress: 4,
      energy: 7,
      notes: 'Calves heavy after the ladder. Mobility session helped.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-4',
      characterId: 'char-ren',
      daysAgo: 3,
      sleepHours: 8.0,
      restingHeartRate: 46,
      soreness: 3,
      stress: 2,
      energy: 9,
      notes: 'Long trail felt effortless. Fueled every 40 minutes.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-5',
      characterId: 'char-ren',
      daysAgo: 2,
      sleepHours: 7.7,
      restingHeartRate: 47,
      soreness: 4,
      stress: 3,
      energy: 8,
      notes: 'Tempo block held steady. Breathing under control.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-6',
      characterId: 'char-ren',
      daysAgo: 1,
      sleepHours: 7.9,
      restingHeartRate: 48,
      soreness: 3,
      stress: 2,
      energy: 9,
      notes: 'Restorative strides and hips. Ready for easy miles.',
    }),
    buildRecoveryLog(now, {
      id: 'rec-ren-7',
      characterId: 'char-ren',
      daysAgo: 0,
      sleepHours: 5,
      sleepQuality: 3,
      restingHeartRate: 58,
      soreness: 8,
      fatigue: 8,
      stress: 7,
      energy: 3,
      notes: 'Rough night with barely five hours of sleep. Legs heavy and sore from stacked mileage — clearly overcooked.',
    }),
  ]

  const exerciseCodex = EXERCISE_CODEX.map((entry) => ({ ...entry }))

  const getProgram = (id: string): WorkoutProgram => {
    const program = programs.find((entry) => entry.id === id)
    if (!program) throw new Error(`Seed program missing: ${id}`)
    return program
  }
  const getSession = (program: WorkoutProgram, id: string): WorkoutSession => {
    const session = program.sessions.find((entry) => entry.id === id)
    if (!session) throw new Error(`Seed session missing: ${id}`)
    return session
  }

  const ironProgram = getProgram('prog-iron-covenant')
  const forgeProgram = getProgram('prog-gilded-forge')
  const trailProgram = getProgram('prog-windsworn-trail')

  const workoutLogs: WorkoutLog[] = []

  workoutLogs.push(
    buildSeedLog({
      id: 'log-kael-squat-approved',
      characterId: 'char-kael',
      programId: ironProgram.id,
      sessionId: 'sess-iron-squat',
      submissionId: 'sub-kael-squat-approved',
      title: 'Back Squat 120 kg — Depth Check',
      workoutType: 'strength',
      source: 'assigned',
      status: 'verified',
      performedAt: timestampDaysAgo(now, 5, 16),
      exercises: sessionToSeedDefs(getSession(ironProgram, 'sess-iron-squat'), 1, 1),
      notes: approvedBase.notes,
      evidenceVideoUrl: approvedBase.evidenceVideoUrl,
      baseSouls: approvedBase.baseSouls,
      soulsAwarded: approvedBreakdown.total,
      xpAwarded: calculateSubmissionXp(approvedBase.baseSouls),
    }),
  )

  workoutLogs.push(
    buildSeedLog({
      id: 'log-kael-deadlift-pending',
      characterId: 'char-kael',
      programId: ironProgram.id,
      sessionId: 'sess-iron-deadlift',
      submissionId: 'sub-kael-deadlift-pending',
      title: 'Deadlift 140 kg — Top Set Form Check',
      workoutType: 'strength',
      source: 'assigned',
      status: 'awaiting_judgment',
      performedAt: timestampDaysAgo(now, 1, 18),
      exercises: sessionToSeedDefs(getSession(ironProgram, 'sess-iron-deadlift'), 1, 1),
      notes:
        'Side angle for bracing and lockout. Ramp 90 → 100 → 120 → 140 kg felt strong; top set was a clean five.',
      evidenceVideoUrl: 'https://www.youtube.com/watch?v=op9kVnNso6Q',
      baseSouls: 200,
      soulsAwarded: 0,
      xpAwarded: 0,
    }),
  )

  const pushHistoryLogs = (
    characterId: string,
    program: WorkoutProgram,
    sessionIds: string[],
    days: number[],
    startScale: number,
    endScale: number,
    prefix: string,
  ) => {
    days.forEach((daysAgo, index) => {
      const session = getSession(program, sessionIds[index % sessionIds.length])
      const ratio = days.length > 1 ? index / (days.length - 1) : 1
      const weightScale = startScale + (endScale - startScale) * ratio
      const enduranceScale =
        session.workoutType === 'endurance' || session.workoutType === 'mobility'
          ? 0.78 + 0.22 * ratio
          : 1
      workoutLogs.push(
        buildSeedLog({
          id: `${prefix}-${index + 1}`,
          characterId,
          programId: program.id,
          sessionId: session.id,
          title: session.title,
          workoutType: session.workoutType,
          source: 'seed',
          status: 'verified',
          performedAt: timestampDaysAgo(now, daysAgo, 17),
          exercises: sessionToSeedDefs(session, weightScale, enduranceScale),
          notes: 'Historical training log from the Ashen Codex.',
          baseSouls: session.soulsReward,
        }),
      )
    })
  }

  pushHistoryLogs(
    'char-kael',
    ironProgram,
    ['sess-iron-press', 'sess-iron-bench', 'sess-iron-squat', 'sess-iron-deadlift'],
    [84, 74, 66, 58, 50, 42, 36, 31, 26, 22, 18, 14, 11],
    0.82,
    0.98,
    'log-seed-kael',
  )
  pushHistoryLogs(
    'char-sera',
    forgeProgram,
    ['sess-forge-push', 'sess-forge-pull', 'sess-forge-legs', 'sess-forge-arms'],
    [72, 62, 54, 46, 39, 33, 28, 23, 19, 15, 11, 8],
    0.84,
    1,
    'log-seed-sera',
  )
  pushHistoryLogs(
    'char-ren',
    trailProgram,
    [
      'sess-run-easy',
      'sess-run-intervals',
      'sess-run-long',
      'sess-run-tempo',
      'sess-run-strides',
    ],
    [75, 64, 55, 47, 40, 34, 29, 24, 20, 16, 12, 9, 7, 4, 2],
    1,
    1,
    'log-seed-ren',
  )

  ;[
    { daysAgo: 58, squat: 72.5, rdl: 60 },
    { daysAgo: 41, squat: 75, rdl: 62.5 },
    { daysAgo: 25, squat: 77.5, rdl: 65 },
    { daysAgo: 11, squat: 80, rdl: 67.5 },
  ].forEach((entry, index) => {
    workoutLogs.push(
      buildSeedLog({
        id: `log-seed-ren-strength-${index + 1}`,
        characterId: 'char-ren',
        programId: null,
        sessionId: null,
        title: 'Strength Maintenance — Squat & Hinge',
        workoutType: 'strength',
        source: 'independent',
        status: 'forged',
        performedAt: timestampDaysAgo(now, entry.daysAgo, 7),
        exercises: [
          {
            exerciseId: 'ex-back-squat',
            exerciseName: 'Back Squat',
            sets: Array.from({ length: 3 }, (_, setIndex) => ({
              weightKg: entry.squat,
              reps: 5,
              rpe: 7.5,
              label: `Set ${setIndex + 1}`,
              restSeconds: 180,
              completed: true,
            })),
          },
          {
            exerciseId: 'ex-romanian-deadlift',
            exerciseName: 'Romanian Deadlift',
            sets: Array.from({ length: 3 }, (_, setIndex) => ({
              weightKg: entry.rdl,
              reps: 8,
              rpe: 7.5,
              label: `Set ${setIndex + 1}`,
              restSeconds: 120,
              completed: true,
            })),
          },
        ],
        notes: 'Independent maintenance session on the trail protocol.',
        baseSouls: 90,
        reviewStatus: index === 3 ? 'pending' : 'approved',
        trainerFeedback:
          index === 3
            ? null
            : {
                trainerId: 'trainer-kaze',
                trainerName: 'Kaze Ren',
                comment:
                  'Maintenance strength work verified — keep the hinge smooth and do not steal from your long-run recovery.',
                verdict: 'approved',
                reviewedAt: timestampDaysAgo(now, entry.daysAgo, 12),
              },
        reviewedAt: index === 3 ? null : timestampDaysAgo(now, entry.daysAgo, 12),
        ...(index === 3 ? { hpAtWorkout: 28, lowHpWarning: true } : {}),
      }),
    )
  })

  let personalRecords: PersonalRecord[] = []
  const logsChronological = [...workoutLogs].sort(
    (left, right) =>
      new Date(left.performedAt).getTime() - new Date(right.performedAt).getTime(),
  )
  for (const log of logsChronological) {
    const forged = detectNewPersonalRecords(log, personalRecords, exerciseCodex)
    if (forged.length > 0) {
      personalRecords = [...personalRecords, ...forged]
    }
  }

  const nutritionPlans: NutritionPlan[] = [
    {
      id: 'plan-kael',
      characterId: 'char-kael',
      calories: 3200,
      proteinG: 190,
      carbsG: 380,
      fatG: 95,
      waterMl: 3500,
      dietaryRestrictions: ['No shellfish'],
      updatedAt: timestampDaysAgo(now, 96, 10),
    },
    {
      id: 'plan-sera',
      characterId: 'char-sera',
      calories: 2300,
      proteinG: 140,
      carbsG: 250,
      fatG: 75,
      waterMl: 2800,
      dietaryRestrictions: ['Lactose intolerant'],
      updatedAt: timestampDaysAgo(now, 64, 10),
    },
    {
      id: 'plan-ren',
      characterId: 'char-ren',
      calories: 2900,
      proteinG: 120,
      carbsG: 420,
      fatG: 80,
      waterMl: 3200,
      dietaryRestrictions: ['No red meat'],
      updatedAt: timestampDaysAgo(now, 140, 10),
    },
  ]

  const kaelPlan = nutritionPlans[0]
  const seraPlan = nutritionPlans[1]
  const renPlan = nutritionPlans[2]

  const nutritionCheckIns: NutritionCheckIn[] = [
    buildNutritionCheckInSeed(now, kaelPlan, 'nut-kael-1', 6, { calories: 3120, proteinG: 192, carbsG: 368, fatG: 96, waterMl: 3450 }, 'Strong day of eating. Protein hit before bed.'),
    buildNutritionCheckInSeed(now, kaelPlan, 'nut-kael-2', 5, { calories: 3240, proteinG: 188, carbsG: 386, fatG: 94, waterMl: 3600 }, 'Big carb day before heavy pulls.'),
    buildNutritionCheckInSeed(now, kaelPlan, 'nut-kael-3', 4, { calories: 3050, proteinG: 184, carbsG: 350, fatG: 92, waterMl: 3150 }, 'Work ran late; still hit protein.'),
    buildNutritionCheckInSeed(now, kaelPlan, 'nut-kael-4', 2, { calories: 3180, proteinG: 194, carbsG: 378, fatG: 96, waterMl: 3550 }, 'Clean fuel for the deadlift ramp.'),
    buildNutritionCheckInSeed(now, kaelPlan, 'nut-kael-5', 1, { calories: 3150, proteinG: 190, carbsG: 370, fatG: 95, waterMl: 3500 }, 'Dialed in. Ready for the top set.'),
    buildNutritionCheckInSeed(now, seraPlan, 'nut-sera-1', 6, { calories: 2260, proteinG: 142, carbsG: 246, fatG: 74, waterMl: 2750 }, 'Meal prep kept everything on target.'),
    buildNutritionCheckInSeed(now, seraPlan, 'nut-sera-2', 5, { calories: 2340, proteinG: 138, carbsG: 256, fatG: 76, waterMl: 2850 }, 'Slightly over on carbs, right around target.'),
    buildNutritionCheckInSeed(now, seraPlan, 'nut-sera-3', 4, { calories: 2210, proteinG: 136, carbsG: 238, fatG: 72, waterMl: 2600 }, 'Light appetite day, still compliant.'),
    buildNutritionCheckInSeed(now, seraPlan, 'nut-sera-4', 2, { calories: 2290, proteinG: 141, carbsG: 249, fatG: 75, waterMl: 2800 }, 'Hydration steady all day.'),
    buildNutritionCheckInSeed(now, seraPlan, 'nut-sera-5', 1, { calories: 2280, proteinG: 143, carbsG: 245, fatG: 74, waterMl: 2780 }, 'Push day fueled properly.'),
    buildNutritionCheckInSeed(now, renPlan, 'nut-ren-1', 6, { calories: 2860, proteinG: 122, carbsG: 414, fatG: 82, waterMl: 3180 }, 'Long run fuel sorted.'),
    buildNutritionCheckInSeed(now, renPlan, 'nut-ren-2', 5, { calories: 2930, proteinG: 119, carbsG: 425, fatG: 80, waterMl: 3300 }, 'Carbs high for interval day.'),
    buildNutritionCheckInSeed(now, renPlan, 'nut-ren-3', 4, { calories: 2810, proteinG: 118, carbsG: 402, fatG: 78, waterMl: 3050 }, 'Easy day, lighter plate.'),
    buildNutritionCheckInSeed(now, renPlan, 'nut-ren-4', 2, { calories: 2880, proteinG: 124, carbsG: 418, fatG: 81, waterMl: 3220 }, 'Electrolytes and water on point.'),
    buildNutritionCheckInSeed(now, renPlan, 'nut-ren-5', 1, { calories: 2910, proteinG: 121, carbsG: 422, fatG: 79, waterMl: 3250 }, 'Trail-ready provisions.'),
  ]

  const bodyWeightLogs: BodyWeightLog[] = []
  const weightSeries: Array<{ characterId: string; values: number[] }> = [
    { characterId: 'char-kael', values: [94.2, 93.9, 94.0, 93.4, 93.1, 92.8, 92.6, 92.4] },
    { characterId: 'char-sera', values: [63.8, 63.5, 63.6, 63.2, 63.0, 62.8, 62.6, 62.5] },
    { characterId: 'char-ren', values: [61.4, 61.1, 61.2, 60.9, 60.8, 60.6, 60.7, 60.5] },
  ]
  for (const series of weightSeries) {
    series.values.forEach((weightKg, index) => {
      const daysAgo = (series.values.length - 1 - index) * 7
      const date = dateDaysAgo(now, daysAgo)
      bodyWeightLogs.push({
        id: `bw-${series.characterId}-${index + 1}`,
        characterId: series.characterId,
        date,
        weightKg,
        createdAt: `${date}T06:45:00.000Z`,
      })
    })
  }

  const cosmeticItems = COSMETIC_ITEMS.map((entry) => ({ ...entry }))
  const weeklyChallenges = WEEKLY_CHALLENGES.map((entry) => ({ ...entry }))
  const challengeClaims: WorldState['challengeClaims'] = []

  const rewards: Reward[] = REWARD_CATALOG.map((entry) => ({ ...entry }))
  const rewardRedemptions: RewardRedemption[] = [
    {
      id: 'red-kael-protein',
      rewardId: 'reward-protein-shake',
      characterId: 'char-kael',
      status: 'PROCESSED',
      redeemedAt: timestampDaysAgo(now, 2, 15),
      processedAt: timestampDaysAgo(now, 1, 10),
      claimedAt: null,
      soulsSpent: 120,
      transactionId: 'TX-KAEL-008',
      notes: 'Trainer prepared your shake — confirm at the counter.',
    },
    {
      id: 'red-sera-guest',
      rewardId: 'reward-guest-pass',
      characterId: 'char-sera',
      status: 'PENDING',
      redeemedAt: timestampDaysAgo(now, 1, 14),
      processedAt: null,
      claimedAt: null,
      soulsSpent: 200,
      transactionId: 'TX-SERA-005',
      notes: 'Awaiting trainer processing.',
    },
    {
      id: 'red-ren-shake',
      rewardId: 'reward-protein-shake',
      characterId: 'char-ren',
      status: 'CLAIMED',
      redeemedAt: timestampDaysAgo(now, 7, 16),
      processedAt: timestampDaysAgo(now, 6, 10),
      claimedAt: timestampDaysAgo(now, 5, 19),
      soulsSpent: 120,
      transactionId: 'TX-REN-007',
      notes: 'Claimed after the long trail run.',
    },
  ]

  const colossusMonth = getMonthKey(now)
  let colossus: MonthlyColossus[] = [
    {
      id: `colossus-${colossusMonth}`,
      month: colossusMonth,
      name: 'The Cinderbound Colossus',
      title: 'Monthly Colossus',
      lore: 'A mountain of slag and oath-iron has risen beneath the Ashen Peaks. Every honest rep, mile, and set chips away at its hide.',
      maxHp: 5000,
      damageDealt: 0,
      rewardSouls: 120,
      rewardXp: 150,
      defeatedAt: null,
      claimedByCharacterIds: [],
    },
  ]
  let colossusContributions: ColossusContribution[] = []

  const currentMonthLogs = logsChronological.filter(
    (log) =>
      log.status !== 'needs_revision' &&
      getMonthKey(new Date(log.performedAt)) === colossusMonth,
  )
  for (const log of currentMonthLogs) {
    const update = addColossusContribution(
      colossus,
      colossusContributions,
      log,
      log.performedAt,
    )
    colossus = update.colossus
    colossusContributions = update.contributions
  }

  let relics: Relic[] = []
  for (const character of characters) {
    const unlocked = evaluateRelics(
      {
        relics,
        personalRecords,
        workoutLogs,
        recoveryLogs,
        nutritionCheckIns,
        colossus,
        colossusContributions,
      },
      character.id,
      now.toISOString(),
    )
    if (unlocked.length > 0) relics = [...relics, ...unlocked]
  }

  const echoMessages: EchoMessage[] = [
    createEcho('pr', 'char-kael', 'seed-kael-deadlift', timestampDaysAgo(now, 4, 9)),
    createEcho('milestone', 'char-kael', 'seed-kael-streak', timestampDaysAgo(now, 2, 8)),
    createEcho('recovery', 'char-kael', 'seed-kael-recovery', timestampDaysAgo(now, 1, 7)),
    createEcho('pr', 'char-sera', 'seed-sera-incline', timestampDaysAgo(now, 3, 9)),
    createEcho('recovery', 'char-sera', 'seed-sera-rest', timestampDaysAgo(now, 1, 8)),
    createEcho('pr', 'char-ren', 'seed-ren-long', timestampDaysAgo(now, 4, 10)),
    createEcho('colossus', null, 'seed-colossus', timestampDaysAgo(now, 2, 12)),
    {
      id: 'echo-post-kael-pr-global',
      characterId: 'char-kael',
      tone: 'pr',
      text: 'Deadlift 140 kg × 5 locked out clean — the 90 → 100 → 120 → 140 kg ramp finally feels like a proper warm-up. Side angle is attached, tell me what to tighten.',
      createdAt: timestampDaysAgo(now, 1, 20),
      authorName: 'Kael Varen',
      authorClassId: 'ironbound',
      trainerId: 'trainer-gunnar',
      category: 'pr',
      visibility: 'global',
      videoUrl: 'https://www.youtube.com/watch?v=op9kVnSso6Q',
      reactions: {
        ember: ['char-sera', 'char-ren'],
        respect: ['char-sera'],
      },
      isSystem: false,
    },
    {
      id: 'echo-post-sera-progress-coach',
      characterId: 'char-sera',
      tone: 'milestone',
      text: 'Week three of meal prep: every protein target hit and shoulders are finally filling out the frame. Small wins stack.',
      createdAt: timestampDaysAgo(now, 2, 16),
      authorName: 'Sera Voss',
      authorClassId: 'forgeborn',
      trainerId: 'trainer-lyra',
      category: 'progress',
      visibility: 'coach',
      reactions: {
        hype: ['char-kael'],
      },
      isSystem: false,
    },
    {
      id: 'echo-post-ren-progress-global',
      characterId: 'char-ren',
      tone: 'milestone',
      text: '20 km trail long run banked before sunrise. Legs are cooked now, but the pacing stayed honest the whole way.',
      createdAt: timestampDaysAgo(now, 3, 8),
      authorName: 'Ren Ishikawa',
      authorClassId: 'windsworn',
      trainerId: 'trainer-kaze',
      category: 'progress',
      visibility: 'global',
      reactions: {
        ember: ['char-sera'],
        respect: ['char-kael', 'char-sera'],
      },
      isSystem: false,
    },
    {
      id: 'echo-post-kael-relic-global',
      characterId: 'char-kael',
      tone: 'milestone',
      text: 'Strength Relic unlocked on the forge board — proof that the slow ramp works. Next stop: a cleaner lockout at 150.',
      createdAt: timestampDaysAgo(now, 4, 12),
      authorName: 'Kael Varen',
      authorClassId: 'ironbound',
      trainerId: 'trainer-gunnar',
      category: 'relic',
      visibility: 'global',
      reactions: {
        hype: ['char-ren'],
      },
      isSystem: false,
    },
  ]

  return {
    meta: {
      schemaVersion: WORLD_SCHEMA_VERSION,
      seededAt: now.toISOString(),
      lastResetAt: null,
    },
    characters,
    classes: CLASSES.map((entry) => ({ ...entry })),
    tiers: TIERS.map((entry) => ({ ...entry })),
    trainers: TRAINERS.map((entry) => ({ ...entry })),
    exerciseCodex,
    workoutPrograms: programs,
    workoutSubmissions,
    pointTransactions: buildLedger(now, approvedBreakdown),
    recoveryLogs,
    workoutLogs,
    personalRecords,
    relics,
    echoMessages,
    nutritionPlans,
    nutritionCheckIns,
    bodyWeightLogs,
    cosmeticItems,
    rewards,
    rewardRedemptions,
    colossus,
    colossusContributions,
    weeklyChallenges,
    challengeClaims,
    activeCharacterId: null,
    role: 'client',
    screen: 'gate',
    onboarding: null,
  }
}
