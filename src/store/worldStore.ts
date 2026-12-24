import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  AttributeKey,
  Character,
  CharacterClassId,
  CosmeticSlot,
  EchoCategory,
  EchoMessage,
  EchoVisibility,
  EquippedCosmetics,
  Exercise,
  ExerciseCategory,
  ExerciseDifficulty,
  MealEntry,
  MealSlot,
  NutritionCheckIn,
  NutritionPlan,
  OnboardingDraft,
  PerformedSet,
  PersonalRecord,
  RecoveryLog,
  Relic,
  Reward,
  Role,
  Screen,
  SpriteConfig,
  TrainerId,
  TrainingFocus,
  WorkoutExercise,
  WorkoutLog,
  WorkoutLogExercise,
  WorkoutProgram,
  WorkoutSession,
  WorkoutSet,
  WorkoutSubmission,
  WorkoutType,
  WorldState,
} from '../types'
import { buildSeedWorld, WORLD_SCHEMA_VERSION } from '../data/seed'
import { DEFAULT_SPRITE_PRESET_ID, getSpritePreset } from '../data/sprites'
import { createId } from '../utils/id'
import { getMonthKey, getWeekKey, toDateKey } from '../utils/date'
import { getSafeVideoLink } from '../utils/video'
import { isMealPhotoDataUrl } from '../utils/image'
import {
  appendLedgerTransaction,
  applyWorkoutApproval,
  calculateEffortBaseSouls,
  calculateSouls,
  calculateSubmissionXp,
  computeSubmissionSouls,
  WANDERING_GRIND_SOULS_RATE,
  type ApprovalInput,
  type ApprovalResult,
} from './souls'
import {
  applyHpDelta,
  calculateReadinessScore,
  calculateRecoveryHpDelta,
  calculateTrainingHpCost,
  getLevelInfo,
  getOverworkedStatus,
  type OverworkedStatus,
} from './progression'
import { summarizeExercises, summarizeSets } from './analytics'
import { detectNewPersonalRecords } from './prs'
import {
  addColossusContribution,
  applyAttributeGains,
  computeNutritionAdherence,
  createEcho,
  evaluateRelics,
  getAttributeGainsForExercises,
  getChallengeMetricValue,
  getCosmeticLockReason,
  isCosmeticUnlocked,
} from './rewards'

export const WORLD_STORAGE_KEY = 'ashen-world-state'

export interface CompleteOnboardingSuccess {
  ok: true
  characterId: string
}

export interface CompleteOnboardingFailure {
  ok: false
  error: string
}

export type CompleteOnboardingResult =
  | CompleteOnboardingSuccess
  | CompleteOnboardingFailure

export interface ActionOutcome {
  ok: boolean
  duplicate?: boolean
  error?: string
  message?: string
}

export interface PerformedSetInput {
  weightKg?: number
  reps?: number
  durationMinutes?: number
  distanceKm?: number
  rpe?: number
  isWarmup?: boolean
  label?: string
  restSeconds?: number
  completed: boolean
}

export interface WorkoutExerciseInput {
  exerciseId: string
  sets: PerformedSetInput[]
  evidenceVideoUrl?: string | null
}

export interface BattleWorkoutInput {
  characterId: string
  programId: string
  sessionId: string
  requestId: string
  exercises: WorkoutExerciseInput[]
  evidenceVideoUrl?: string | null
  notes?: string
  performedAt?: string
}

export interface BattleWorkoutResult extends ActionOutcome {
  submissionId?: string
  logId?: string
  prsForged?: PersonalRecord[]
  relicsUnlocked?: Relic[]
  xpAwarded?: number
  hpCost?: number
  echoes?: EchoMessage[]
}

export interface IndependentWorkoutInput {
  characterId: string
  requestId: string
  exercises: WorkoutExerciseInput[]
  evidenceVideoUrl?: string | null
  notes?: string
  performedAt?: string
}

export interface IndependentWorkoutResult extends ActionOutcome {
  logId?: string
  transactionId?: string
  soulsAwarded?: number
  xpAwarded?: number
  prsForged?: PersonalRecord[]
  relicsUnlocked?: Relic[]
  hpCost?: number
  echoes?: EchoMessage[]
  colossusDamage?: number
}

export interface RecoveryLogInput {
  characterId: string
  sleepHours: number
  sleepQuality: number
  soreness: number
  fatigue: number
  painNotes?: string
  notes?: string
  isRestDay?: boolean
  restingHeartRate?: number
  date?: string
}

export interface RecoveryLogResult extends ActionOutcome {
  logId?: string
  readinessScore?: number
  hpDelta?: number
  xpAwarded?: number
  relicsUnlocked?: Relic[]
  echoes?: EchoMessage[]
  overworked?: OverworkedStatus
}

export interface NutritionCheckInInput {
  characterId: string
  date?: string
  calories?: number
  proteinG?: number
  carbsG?: number
  fatG?: number
  waterMl: number
  notes?: string
  meals?: MealEntry[]
  mealPhotoDataUrl?: string | null
}

export interface NutritionCheckInResult extends ActionOutcome {
  checkInId?: string
  adherencePercent?: number
  compliant?: boolean
  xpAwarded?: number
  soulsAwarded?: number
  relicsUnlocked?: Relic[]
  echoes?: EchoMessage[]
}

export interface EchoPostInput {
  characterId: string
  text: string
  category: EchoCategory
  visibility: EchoVisibility
  videoUrl?: string | null
  photoDataUrl?: string | null
}

export interface CharacterMutationResult extends ActionOutcome {
  transactionId?: string
  redemptionId?: string
  soulsSpent?: number
  soulsAwarded?: number
  xpAwarded?: number
  relicsUnlocked?: Relic[]
  echoes?: EchoMessage[]
}

export interface WorkoutSetSaveInput {
  id?: string | null
  weightKg?: number
  reps?: number
  durationMinutes?: number
  distanceKm?: number
  rpe?: number
  restSeconds?: number
  isWarmup?: boolean
  label?: string
}

export interface WorkoutExerciseSaveInput {
  id?: string | null
  exerciseId: string
  notes?: string
  sets: WorkoutSetSaveInput[]
}

export interface WorkoutSessionSaveInput {
  id?: string | null
  dayLabel: string
  title: string
  focus: string
  workoutType: WorkoutType
  estimatedMinutes: number
  soulsReward: number
  exercises: WorkoutExerciseSaveInput[]
}

export interface WorkoutProgramSaveInput {
  id?: string | null
  title: string
  archetype: TrainingFocus
  description: string
  weeks: number
  sessionsPerWeek: number
  characterId: string | null
  isTemplate?: boolean
  createdAt?: string
  sessions: WorkoutSessionSaveInput[]
}

export interface SaveProgramResult extends ActionOutcome {
  programId?: string
  program?: WorkoutProgram
}

export interface ExerciseCodexInput {
  id?: string | null
  name: string
  loreName: string
  category: ExerciseCategory
  primaryMuscle: string
  secondaryMuscles: string[]
  pattern: string
  attributes: AttributeKey[]
  workoutType: WorkoutType
  difficulty: ExerciseDifficulty
  description: string
  baseSouls: number
  videoUrl?: string | null
}

export interface SaveExerciseCodexResult extends ActionOutcome {
  item?: Exercise
}

export interface NutritionPlanInput {
  characterId: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
  dietaryRestrictions: string[]
}

export interface RewardInput {
  id?: string | null
  title: string
  description: string
  costSouls: number
  createdByTrainerId: string
  category: Reward['category']
  isActive: boolean
  stock: number | null
}

export interface SaveRewardResult extends ActionOutcome {
  reward?: Reward
}

export interface WorldActions {
  startOnboarding: () => void
  resumeOnboarding: () => void
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void
  setOnboardingStep: (step: number) => void
  completeOnboarding: () => CompleteOnboardingResult
  startQuickDemo: (characterId?: string) => boolean
  selectCharacter: (characterId: string) => boolean
  enterCoachConsole: () => void
  switchRole: () => void
  goToGate: () => void
  approveWorkoutSubmission: (input: ApprovalInput) => ApprovalResult
  requestSubmissionRevision: (input: {
    submissionId: string
    trainerId: string
    trainerName: string
    reason: string
    feedback?: string
  }) => ActionOutcome
  reviewIndependentWorkout: (input: {
    logId: string
    decision: 'approve' | 'reject'
    trainerId: string
    trainerName: string
    feedback: string
    reason?: string
  }) => ActionOutcome
  processRewardRedemption: (input: { redemptionId: string }) => ActionOutcome
  markRedemptionClaimed: (input: { redemptionId: string }) => ActionOutcome
  saveWorkoutProgram: (input: WorkoutProgramSaveInput) => SaveProgramResult
  saveExerciseCodexItem: (
    input: ExerciseCodexInput,
  ) => SaveExerciseCodexResult
  saveNutritionPlan: (input: NutritionPlanInput) => ActionOutcome
  saveReward: (input: RewardInput) => SaveRewardResult
  submitBattleWorkout: (input: BattleWorkoutInput) => BattleWorkoutResult
  logIndependentWorkout: (
    input: IndependentWorkoutInput,
  ) => IndependentWorkoutResult
  logRecovery: (input: RecoveryLogInput) => RecoveryLogResult
  logNutritionCheckIn: (
    input: NutritionCheckInInput,
  ) => NutritionCheckInResult
  reviewNutritionCheckIn: (
    checkInId: string,
    action: 'approve' | 'needs_revision',
    feedback?: string,
  ) => ActionOutcome
  createEchoPost: (input: EchoPostInput) => ActionOutcome
  toggleEchoReaction: (
    echoId: string,
    characterId: string,
    reactionKey: string,
  ) => ActionOutcome
  deleteEchoPost: (echoId: string, characterId: string) => ActionOutcome
  updateCharacterSprite: (input: {
    characterId: string
    sprite: SpriteConfig
  }) => ActionOutcome
  purchaseCosmetic: (input: {
    characterId: string
    itemId: string
  }) => CharacterMutationResult
  equipCosmetic: (input: {
    characterId: string
    itemId: string
  }) => ActionOutcome
  unequipCosmetic: (input: {
    characterId: string
    slot: CosmeticSlot
  }) => ActionOutcome
  redeemReward: (input: {
    characterId: string
    rewardId: string
  }) => CharacterMutationResult
  claimRewardRedemption: (input: {
    characterId: string
    redemptionId: string
  }) => ActionOutcome
  claimWeeklyChallenge: (input: {
    characterId: string
    challengeId: string
  }) => CharacterMutationResult
  claimColossusReward: (input: {
    characterId: string
  }) => CharacterMutationResult
  respecClass: (input: {
    characterId: string
    classId: CharacterClassId
  }) => CharacterMutationResult
  changeTrainer: (input: {
    characterId: string
    trainerId: TrainerId
  }) => CharacterMutationResult
  logBodyWeight: (input: {
    characterId: string
    weightKg: number
    date?: string
  }) => ActionOutcome
  resetDemoData: () => void
}

function setEquippedSlot(
  equipped: EquippedCosmetics,
  slot: CosmeticSlot,
  itemId: string | null,
): EquippedCosmetics {
  if (slot === 'robe') return { ...equipped, robeId: itemId }
  if (slot === 'gear') return { ...equipped, gearId: itemId }
  if (slot === 'title') return { ...equipped, titleId: itemId }
  return { ...equipped, effectId: itemId }
}

function defaultSetRestSeconds(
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

function normalizeEvidenceUrl(
  raw: string | null | undefined,
): { ok: true; url: string | null } | { ok: false; error: string } {
  if (!raw || raw.trim().length === 0) return { ok: true, url: null }
  const safe = getSafeVideoLink(raw)
  if (!safe) {
    return {
      ok: false,
      error:
        'Enter a valid http(s) link or YouTube watch / youtu.be / shorts URL, or leave it blank.',
    }
  }
  return { ok: true, url: safe.url }
}

const VALID_MEAL_SLOTS: readonly MealSlot[] = [
  'breakfast',
  'lunch',
  'dinner',
  'snack',
]

const VALID_ECHO_CATEGORIES: readonly EchoCategory[] = [
  'progress',
  'pr',
  'relic',
  'general',
]

const VALID_ECHO_VISIBILITIES: readonly EchoVisibility[] = ['global', 'coach']

const VALID_ECHO_REACTIONS: readonly string[] = ['ember', 'respect', 'hype']

function normalizeMealEntries(
  raw: readonly MealEntry[] | undefined,
): { ok: true; meals: MealEntry[] } | { ok: false; error: string } {
  if (!raw || raw.length === 0) return { ok: true, meals: [] }
  if (raw.length > 60) {
    return { ok: false, error: 'Too many meal entries (max 60 per day).' }
  }
  const meals: MealEntry[] = []
  for (const entry of raw) {
    if (entry.slot !== undefined && !VALID_MEAL_SLOTS.includes(entry.slot)) {
      return {
        ok: false,
        error: 'Meal slot must be breakfast, lunch, dinner, or snack when provided.',
      }
    }
    const label = (entry.label ?? entry.name ?? '').trim()
    const name = (entry.name ?? entry.label ?? '').trim()
    if (!label && !name) {
      return { ok: false, error: 'Every meal entry needs a name or label.' }
    }
    const numbers = [entry.calories, entry.proteinG, entry.carbsG, entry.fatG]
    if (numbers.some((value) => !Number.isFinite(value) || value < 0)) {
      return {
        ok: false,
        error: `${label || name}: enter non-negative numbers for calories and macros.`,
      }
    }
    if (entry.photoDataUrl && !isMealPhotoDataUrl(entry.photoDataUrl)) {
      return {
        ok: false,
        error: 'Meal photo must be a compressed JPEG/PNG/WebP image data URL under 200 KB.',
      }
    }
    meals.push({
      ...(entry.slot !== undefined ? { slot: entry.slot } : {}),
      label: (label || name).slice(0, 80),
      name: (name || label).slice(0, 80),
      serving: (entry.serving ?? '').trim().slice(0, 60),
      calories: Math.round(entry.calories),
      proteinG: Math.round(entry.proteinG),
      carbsG: Math.round(entry.carbsG),
      fatG: Math.round(entry.fatG),
      ...(entry.photoDataUrl ? { photoDataUrl: entry.photoDataUrl } : {}),
    })
  }
  return { ok: true, meals }
}

function buildLogExercises(
  inputs: readonly WorkoutExerciseInput[],
  codex: WorldState['exerciseCodex'],
):
  | { ok: true; exercises: WorkoutLogExercise[] }
  | { ok: false; error: string } {
  if (inputs.length === 0) {
    return { ok: false, error: 'Select at least one Codex exercise.' }
  }

  const exercises: WorkoutLogExercise[] = []
  for (const input of inputs) {
    const codexEntry = codex.find((entry) => entry.id === input.exerciseId)
    if (!codexEntry) {
      return {
        ok: false,
        error: 'Exercises must be chosen from the Codex of Techniques.',
      }
    }
    if (input.sets.length === 0) {
      return {
        ok: false,
        error: `${codexEntry.name} needs at least one set before it can be logged.`,
      }
    }
    const sets: PerformedSet[] = input.sets.map((set, index) => ({
      id: createId('PS'),
      setIndex: index,
      weightKg:
        typeof set.weightKg === 'number' && Number.isFinite(set.weightKg)
          ? Math.max(0, set.weightKg)
          : undefined,
      reps:
        typeof set.reps === 'number' && Number.isFinite(set.reps)
          ? Math.max(0, Math.round(set.reps))
          : undefined,
      durationMinutes:
        typeof set.durationMinutes === 'number' && Number.isFinite(set.durationMinutes)
          ? Math.max(0, set.durationMinutes)
          : undefined,
      distanceKm:
        typeof set.distanceKm === 'number' && Number.isFinite(set.distanceKm)
          ? Math.max(0, set.distanceKm)
          : undefined,
      rpe:
        typeof set.rpe === 'number' && Number.isFinite(set.rpe)
          ? set.rpe
          : undefined,
      isWarmup: set.isWarmup,
      label: set.label,
      restSeconds: set.restSeconds,
      completed: set.completed,
    }))
    const exerciseEvidence = normalizeEvidenceUrl(input.evidenceVideoUrl)
    if (!exerciseEvidence.ok) {
      return {
        ok: false,
        error: `${codexEntry.name}: ${exerciseEvidence.error}`,
      }
    }
    exercises.push({
      exerciseId: codexEntry.id,
      exerciseName: codexEntry.name,
      sets,
      ...(exerciseEvidence.url ? { evidenceVideoUrl: exerciseEvidence.url } : {}),
    })
  }

  const hasWorkingSet = exercises.some((exercise) =>
    exercise.sets.some((set) => set.completed && !set.isWarmup),
  )
  if (!hasWorkingSet) {
    return {
      ok: false,
      error: 'Complete at least one working set before forging this log.',
    }
  }

  return { ok: true, exercises }
}

export type WorldStore = WorldState & WorldActions

export function createOnboardingDraft(): OnboardingDraft {
  return {
    step: 1,
    accountEmail: '',
    characterName: '',
    sprite: { kind: 'preset', presetId: DEFAULT_SPRITE_PRESET_ID },
    tierId: null,
    classId: null,
    trainerId: null,
  }
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function initialWorld(): WorldState {
  return buildSeedWorld()
}

const REQUIRED_ARRAY_KEYS = [
  'characters',
  'classes',
  'tiers',
  'trainers',
  'exerciseCodex',
  'workoutPrograms',
  'workoutSubmissions',
  'pointTransactions',
  'recoveryLogs',
  'workoutLogs',
  'personalRecords',
  'relics',
  'echoMessages',
  'nutritionPlans',
  'nutritionCheckIns',
  'bodyWeightLogs',
  'cosmeticItems',
  'rewards',
  'rewardRedemptions',
  'colossus',
  'colossusContributions',
  'weeklyChallenges',
  'challengeClaims',
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function restorePersistedWorld(
  persistedState: unknown,
  currentState: WorldStore,
): WorldStore {
  if (!isRecord(persistedState)) return currentState

  const persisted = persistedState as Partial<WorldState>
  const meta = persisted.meta
  if (!isRecord(meta) || meta.schemaVersion !== WORLD_SCHEMA_VERSION) {
    return currentState
  }

  for (const key of REQUIRED_ARRAY_KEYS) {
    if (!Array.isArray(persisted[key])) return currentState
  }

  const characters = persisted.characters as Character[]
  const activeCharacterId =
    typeof persisted.activeCharacterId === 'string' &&
    characters.some((character) => character.id === persisted.activeCharacterId)
      ? persisted.activeCharacterId
      : null

  const onboarding = isRecord(persisted.onboarding)
    ? (persisted.onboarding as unknown as OnboardingDraft)
    : null

  let screen: Screen = 'gate'
  if (persisted.screen === 'onboarding' && onboarding) {
    screen = 'onboarding'
  } else if (persisted.screen === 'client' && activeCharacterId) {
    screen = 'client'
  }

  const role: Role = persisted.role === 'coach' ? 'coach' : 'client'
  const exerciseCodex = (persisted.exerciseCodex as Exercise[]).map((exercise) => ({
    ...exercise,
    baseSouls:
      typeof exercise.baseSouls === 'number' && Number.isFinite(exercise.baseSouls)
        ? exercise.baseSouls
        : 40,
  }))
  const rewards = (persisted.rewards as Reward[]).map((reward) => ({
    ...reward,
    stock:
      reward.stock === undefined || reward.stock === null
        ? null
        : typeof reward.stock === 'number' && reward.stock >= 0
          ? Math.round(reward.stock)
          : null,
  }))

  return {
    ...currentState,
    ...persisted,
    characters,
    exerciseCodex,
    rewards,
    activeCharacterId,
    onboarding: onboarding as OnboardingDraft | null,
    screen,
    role,
  } as WorldStore
}

export const useWorldStore = create<WorldStore>()(
  persist(
    (set, get) => ({
      ...initialWorld(),

      startOnboarding: () => {
        set({
          screen: 'onboarding',
          role: 'client',
          onboarding: createOnboardingDraft(),
        })
      },

      resumeOnboarding: () => {
        const existing = get().onboarding
        set({
          screen: 'onboarding',
          role: 'client',
          onboarding: existing ?? createOnboardingDraft(),
        })
      },

      updateOnboardingDraft: (patch) => {
        set((state) => {
          if (!state.onboarding) return state
          return { onboarding: { ...state.onboarding, ...patch } }
        })
      },

      setOnboardingStep: (step) => {
        set((state) => {
          if (!state.onboarding) return state
          const clamped = Math.min(5, Math.max(1, Math.round(step)))
          return { onboarding: { ...state.onboarding, step: clamped } }
        })
      },

      completeOnboarding: () => {
        const state = get()
        const draft = state.onboarding

        if (!draft) {
          return { ok: false, error: 'No awakening ritual is in progress.' }
        }

        const email = draft.accountEmail.trim().toLowerCase()
        if (!EMAIL_PATTERN.test(email)) {
          return {
            ok: false,
            error: 'Return to Stage 1 and enter a valid email address.',
          }
        }

        const name = draft.characterName.trim()
        if (name.length < 2) {
          return {
            ok: false,
            error: 'Return to Stage 2 and give your character a name (2+ characters).',
          }
        }
        if (name.length > 28) {
          return {
            ok: false,
            error: 'Character names must be 28 characters or fewer.',
          }
        }

        const tier = state.tiers.find((entry) => entry.id === draft.tierId)
        if (!tier) {
          return { ok: false, error: 'Return to Stage 3 and choose an experience tier.' }
        }

        const characterClass = state.classes.find((entry) => entry.id === draft.classId)
        if (!characterClass) {
          return { ok: false, error: 'Return to Stage 4 and swear a class oath.' }
        }

        const trainer = state.trainers.find((entry) => entry.id === draft.trainerId)
        if (!trainer) {
          return { ok: false, error: 'Return to Stage 5 and choose a trainer or walk alone.' }
        }

        const presetSprite = getSpritePreset(
          draft.sprite?.kind === 'preset'
            ? draft.sprite.presetId
            : DEFAULT_SPRITE_PRESET_ID,
        )
        const sprite: SpriteConfig =
          draft.sprite?.kind === 'custom' && draft.sprite.dataUrl
            ? {
                kind: 'custom',
                dataUrl: draft.sprite.dataUrl,
                fileName: draft.sprite.fileName,
              }
            : {
                kind: 'preset',
                presetId: presetSprite?.id ?? DEFAULT_SPRITE_PRESET_ID,
              }

        const characterId = createId('CHR')
        const nowIso = new Date().toISOString()

        const character: Character = {
          id: characterId,
          accountEmail: email,
          name,
          classId: characterClass.id,
          tierId: tier.id,
          trainerId: trainer.id,
          sprite,
          hp: { current: tier.hpMax, max: tier.hpMax },
          attributes: { ...characterClass.startingAttributes },
          xp: 0,
          streakDays: 0,
          programId: null,
          joinedAt: nowIso,
          isDemo: false,
          ownedCosmeticIds: [],
          equippedCosmetics: {
            robeId: null,
            gearId: null,
            titleId: null,
            effectId: null,
          },
        }

        const nutritionDefaults =
          characterClass.id === 'ironbound'
            ? { calories: 3000, proteinG: 180, carbsG: 350, fatG: 90, waterMl: 3400 }
            : characterClass.id === 'forgeborn'
              ? { calories: 2400, proteinG: 150, carbsG: 260, fatG: 75, waterMl: 2900 }
              : { calories: 2800, proteinG: 125, carbsG: 380, fatG: 80, waterMl: 3100 }

        const nutritionPlan = {
          id: `plan-${characterId}`,
          characterId,
          ...nutritionDefaults,
          dietaryRestrictions: [],
          updatedAt: nowIso,
        }

        const welcomeTransaction = appendLedgerTransaction(state.pointTransactions, {
          characterId,
          amount: 100,
          type: 'bonus',
          description: 'First Awakening — Oath sworn at the Bonfire',
          sourceType: 'onboarding',
          sourceId: characterId,
          idempotencyKey: `onboarding:${characterId}`,
          createdAt: nowIso,
          metadata: {
            tierId: tier.id,
            classId: characterClass.id,
            trainerId: trainer.id,
          },
        })

        set({
          characters: [...state.characters, character],
          nutritionPlans: [...state.nutritionPlans, nutritionPlan],
          pointTransactions: [...state.pointTransactions, welcomeTransaction],
          activeCharacterId: characterId,
          onboarding: null,
          screen: 'client',
          role: 'client',
        })

        return { ok: true, characterId }
      },

      startQuickDemo: (characterId) => {
        const state = get()
        const target = characterId
          ? state.characters.find((character) => character.id === characterId)
          : (state.characters.find((character) => character.isDemo) ??
            state.characters[0])

        if (!target) return false

        set({
          activeCharacterId: target.id,
          screen: 'client',
          role: 'client',
        })
        return true
      },

      selectCharacter: (characterId) => {
        const state = get()
        if (!state.characters.some((character) => character.id === characterId)) {
          return false
        }
        set({
          activeCharacterId: characterId,
          screen: 'client',
          role: 'client',
        })
        return true
      },

      enterCoachConsole: () => {
        set({ role: 'coach' })
      },

      switchRole: () => {
        const state = get()
        if (state.role === 'coach') {
          const canStayOnClient =
            state.screen === 'client' &&
            state.activeCharacterId !== null &&
            state.characters.some(
              (character) => character.id === state.activeCharacterId,
            )
          set({
            role: 'client',
            screen: canStayOnClient ? 'client' : state.screen === 'onboarding' && state.onboarding ? 'onboarding' : 'gate',
          })
          return
        }
        set({ role: 'coach' })
      },

      goToGate: () => {
        set({ screen: 'gate', role: 'client' })
      },

      approveWorkoutSubmission: (input) => {
        const state = get()
        const { world, result } = applyWorkoutApproval(
          {
            characters: state.characters,
            classes: state.classes,
            trainers: state.trainers,
            workoutSubmissions: state.workoutSubmissions,
            pointTransactions: state.pointTransactions,
          },
          input,
        )

        if (result.status !== 'approved') return result

        const submission = world.workoutSubmissions.find(
          (entry) => entry.id === input.submissionId,
        )
        if (!submission) return result

        const reviewTime =
          submission.trainerFeedback?.reviewedAt ?? new Date().toISOString()
        const sourceLog = submission.workoutLogId
          ? state.workoutLogs.find((log) => log.id === submission.workoutLogId)
          : state.workoutLogs.find((log) => log.submissionId === submission.id)

        let workoutLogs = state.workoutLogs
        let verifiedLog: WorkoutLog | null = null
        if (sourceLog) {
          verifiedLog = {
            ...sourceLog,
            status: 'verified',
            soulsAwarded: result.soulsAwarded,
            xpAwarded: sourceLog.xpAwarded + result.xpAwarded,
          }
          workoutLogs = state.workoutLogs.map((log) =>
            log.id === sourceLog.id ? verifiedLog! : log,
          )
        }

        let characters = world.characters
        if (verifiedLog) {
          const gains = getAttributeGainsForExercises(
            verifiedLog.exercises,
            state.exerciseCodex,
          )
          characters = characters.map((character) =>
            character.id === submission.characterId
              ? {
                  ...character,
                  attributes: applyAttributeGains(character.attributes, gains),
                }
              : character,
          )
        }

        const newEchoes: EchoMessage[] = []
        let colossus = state.colossus
        let colossusContributions = state.colossusContributions
        if (verifiedLog) {
          const update = addColossusContribution(
            colossus,
            colossusContributions,
            verifiedLog,
            reviewTime,
          )
          colossus = update.colossus
          colossusContributions = update.contributions
          if (update.defeatedNow) {
            newEchoes.push(createEcho('colossus', null, 'colossus', reviewTime))
          }
        }

        const beforeChar = state.characters.find(
          (character) => character.id === submission.characterId,
        )
        const afterChar = characters.find(
          (character) => character.id === submission.characterId,
        )
        if (
          beforeChar &&
          afterChar &&
          getLevelInfo(afterChar.xp).level > getLevelInfo(beforeChar.xp).level
        ) {
          newEchoes.push(
            createEcho(
              'milestone',
              afterChar.id,
              `level:${getLevelInfo(afterChar.xp).level}`,
              reviewTime,
            ),
          )
        }

        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: state.personalRecords,
            workoutLogs,
            recoveryLogs: state.recoveryLogs,
            nutritionCheckIns: state.nutritionCheckIns,
            colossus,
            colossusContributions,
          },
          submission.characterId,
          reviewTime,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho(
              'milestone',
              submission.characterId,
              `relic:${relicsNew[0].relicId}`,
              reviewTime,
            ),
          )
        }

        set({
          characters,
          workoutSubmissions: world.workoutSubmissions,
          pointTransactions: world.pointTransactions,
          workoutLogs,
          colossus,
          colossusContributions,
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })

        return result
      },

      requestSubmissionRevision: (input) => {
        const state = get()
        const submission = state.workoutSubmissions.find(
          (entry) => entry.id === input.submissionId,
        )
        if (!submission) return { ok: false, error: 'Submission not found.' }

        if (submission.status === 'rejected') {
          return {
            ok: true,
            duplicate: true,
            message: 'Revision was already requested for this submission.',
          }
        }
        if (submission.status !== 'pending') {
          return {
            ok: false,
            error: 'Only pending submissions can be sent back for revision.',
          }
        }

        const reason = input.reason.trim()
        if (!reason) {
          return { ok: false, error: 'A revision reason is required.' }
        }
        const feedback = (input.feedback ?? input.reason).trim() || reason
        const nowIso = new Date().toISOString()

        const updatedSubmission: WorkoutSubmission = {
          ...submission,
          status: 'rejected',
          rejectionReason: reason,
          trainerFeedback: {
            trainerId: input.trainerId,
            trainerName: input.trainerName,
            comment: feedback,
            verdict: 'rejected',
            reviewedAt: nowIso,
          },
          approvedSouls: null,
          reviewTransactionId: null,
        }
        const workoutLogs = state.workoutLogs.map((log) =>
          log.submissionId === submission.id ||
          (submission.workoutLogId !== null && log.id === submission.workoutLogId)
            ? {
                ...log,
                status: 'needs_revision' as const,
                reviewStatus: 'rejected' as const,
                trainerFeedback: updatedSubmission.trainerFeedback,
                rejectionReason: reason,
                reviewedAt: nowIso,
              }
            : log,
        )
        const echo = createEcho(
          'warning',
          submission.characterId,
          `revision:${submission.id}`,
          nowIso,
        )

        set({
          workoutSubmissions: state.workoutSubmissions.map((entry) =>
            entry.id === submission.id ? updatedSubmission : entry,
          ),
          workoutLogs,
          echoMessages: [...state.echoMessages, echo],
        })
        return {
          ok: true,
          message:
            'Revision requested. No Souls or XP were granted; the client can re-enter Battle Mode.',
        }
      },

      reviewIndependentWorkout: (input) => {
        const state = get()
        const log = state.workoutLogs.find((entry) => entry.id === input.logId)
        if (!log || log.source !== 'independent') {
          return { ok: false, error: 'Independent Wandering Grind log not found.' }
        }

        const currentReview =
          log.reviewStatus ?? (log.status === 'needs_revision' ? 'rejected' : 'approved')
        if (input.decision === 'approve' && currentReview === 'approved') {
          return {
            ok: true,
            duplicate: true,
            message:
              'Already verified — no extra Souls, XP, stats, or PRs were granted.',
          }
        }
        if (input.decision === 'reject' && currentReview === 'rejected') {
          return {
            ok: true,
            duplicate: true,
            message: 'Revision was already requested for this independent log.',
          }
        }
        if (currentReview !== 'pending') {
          return {
            ok: false,
            error:
              currentReview === 'approved'
                ? 'This log is already verified and cannot be sent back.'
                : 'This log was already sent back for revision; wait for a new log.',
          }
        }

        const feedback = input.feedback.trim()
        const reason = (input.reason ?? input.feedback).trim()
        if (input.decision === 'approve' && !feedback) {
          return { ok: false, error: 'Trainer feedback is required to verify.' }
        }
        if (input.decision === 'reject' && !reason) {
          return { ok: false, error: 'A revision reason is required.' }
        }

        const nowIso = new Date().toISOString()
        const updatedLog: WorkoutLog = {
          ...log,
          reviewStatus: input.decision === 'approve' ? 'approved' : 'rejected',
          trainerFeedback: {
            trainerId: input.trainerId,
            trainerName: input.trainerName,
            comment: input.decision === 'approve' ? feedback : feedback || reason,
            verdict: input.decision === 'approve' ? 'approved' : 'rejected',
            reviewedAt: nowIso,
          },
          rejectionReason: input.decision === 'reject' ? reason : null,
          reviewedAt: nowIso,
          status: input.decision === 'approve' ? 'forged' : 'needs_revision',
        }
        const echoes =
          input.decision === 'reject'
            ? [createEcho('warning', log.characterId, `grind-revision:${log.id}`, nowIso)]
            : []

        set({
          workoutLogs: state.workoutLogs.map((entry) =>
            entry.id === log.id ? updatedLog : entry,
          ),
          echoMessages: [...state.echoMessages, ...echoes],
        })
        return {
          ok: true,
          message:
            input.decision === 'approve'
              ? 'Wandering Grind verified. Rewards were already forged at log time — no duplicate grants.'
              : 'Revision requested for the independent log. No rewards were removed.',
        }
      },

      processRewardRedemption: (input) => {
        const state = get()
        const redemption = state.rewardRedemptions.find(
          (entry) => entry.id === input.redemptionId,
        )
        if (!redemption) return { ok: false, error: 'Redemption not found.' }
        if (redemption.status === 'CLAIMED') {
          return {
            ok: true,
            duplicate: true,
            message: 'Redemption was already claimed by the client.',
          }
        }
        if (redemption.status === 'PROCESSED') {
          return {
            ok: true,
            duplicate: true,
            message: 'Redemption is already processed and ready for client claim.',
          }
        }
        const nowIso = new Date().toISOString()
        set({
          rewardRedemptions: state.rewardRedemptions.map((entry) =>
            entry.id === redemption.id
              ? {
                  ...entry,
                  status: 'PROCESSED' as const,
                  processedAt: nowIso,
                  notes: 'Processed by trainer — ready for client claim.',
                }
              : entry,
          ),
        })
        return {
          ok: true,
          message: 'Redemption processed — the client can now claim it.',
        }
      },

      markRedemptionClaimed: (input) => {
        const state = get()
        const redemption = state.rewardRedemptions.find(
          (entry) => entry.id === input.redemptionId,
        )
        if (!redemption) return { ok: false, error: 'Redemption not found.' }
        if (redemption.status === 'CLAIMED') {
          return { ok: true, duplicate: true, message: 'Redemption is already claimed.' }
        }
        if (redemption.status !== 'PROCESSED') {
          return {
            ok: false,
            error: 'Process this redemption before marking it claimed.',
          }
        }
        const nowIso = new Date().toISOString()
        set({
          rewardRedemptions: state.rewardRedemptions.map((entry) =>
            entry.id === redemption.id
              ? {
                  ...entry,
                  status: 'CLAIMED' as const,
                  claimedAt: nowIso,
                  notes: 'Claimed — marked by the Coach Console.',
                }
              : entry,
          ),
        })
        return { ok: true, message: 'Redemption marked as CLAIMED.' }
      },

      saveExerciseCodexItem: (input) => {
        const state = get()
        const existing = input.id
          ? state.exerciseCodex.find((entry) => entry.id === input.id)
          : undefined
        if (input.id && !existing) {
          return { ok: false, error: 'Codex exercise not found.' }
        }

        const name = input.name.trim()
        const loreName = input.loreName.trim()
        const primaryMuscle = input.primaryMuscle.trim()
        if (!name) return { ok: false, error: 'Official name is required.' }
        if (!loreName) return { ok: false, error: 'Lore name is required.' }
        if (!primaryMuscle) {
          return { ok: false, error: 'Primary muscle is required.' }
        }
        const attributes = [...new Set(input.attributes)]
        if (attributes.length === 0) {
          return { ok: false, error: 'Map at least one RPG attribute.' }
        }
        if (!Number.isFinite(input.baseSouls) || input.baseSouls < 0) {
          return { ok: false, error: 'Base Souls must be zero or positive.' }
        }

        let videoUrl: string | undefined
        const rawVideo = input.videoUrl?.trim() ?? ''
        if (rawVideo) {
          const safe = getSafeVideoLink(rawVideo)
          if (!safe) {
            return {
              ok: false,
              error:
                'Enter a valid form-guide URL (YouTube watch / youtu.be / shorts or another safe http(s) link).',
            }
          }
          videoUrl = safe.url
        }

        const lowerName = name.toLowerCase()
        const lowerLore = loreName.toLowerCase()
        const duplicate = state.exerciseCodex.find(
          (entry) =>
            entry.id !== input.id &&
            (entry.name.trim().toLowerCase() === lowerName ||
              entry.loreName.trim().toLowerCase() === lowerLore),
        )
        if (duplicate) {
          return {
            ok: false,
            error: `Duplicate technique: “${duplicate.name}” already exists in the Codex.`,
          }
        }

        const secondaryMuscles = [
          ...new Set(
            input.secondaryMuscles
              .map((muscle) => muscle.trim())
              .filter((muscle) => muscle.length > 0 && muscle.toLowerCase() !== primaryMuscle.toLowerCase()),
          ),
        ]
        const pattern = input.pattern.trim() || 'General'
        const description =
          input.description.trim() ||
          'Custom technique added by the Coach Console.'

        const item: Exercise = {
          id: existing?.id ?? createId('EX'),
          name,
          loreName,
          category: input.category,
          primaryMuscle,
          secondaryMuscles,
          pattern,
          attributes,
          workoutType: input.workoutType,
          difficulty: input.difficulty,
          description,
          baseSouls: Math.round(input.baseSouls),
          ...(videoUrl ? { videoUrl } : {}),
          isCustom: existing?.isCustom ?? true,
        }

        const exerciseCodex = existing
          ? state.exerciseCodex.map((entry) => (entry.id === item.id ? item : entry))
          : [...state.exerciseCodex, item]
        set({ exerciseCodex })
        return {
          ok: true,
          item,
          message: existing
            ? 'Codex technique updated — client form guides and Wandering Grind update instantly.'
            : 'Custom technique added to the Codex.',
        }
      },

      saveNutritionPlan: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Client not found.' }
        const targets = [
          input.calories,
          input.proteinG,
          input.carbsG,
          input.fatG,
          input.waterMl,
        ]
        if (targets.some((value) => !Number.isFinite(value) || value <= 0)) {
          return {
            ok: false,
            error: 'All daily targets must be positive numbers.',
          }
        }
        const dietaryRestrictions = [
          ...new Set(
            input.dietaryRestrictions
              .map((entry) => entry.trim())
              .filter((entry) => entry.length > 0),
          ),
        ]
        const existing = state.nutritionPlans.find(
          (entry) => entry.characterId === character.id,
        )
        const plan: NutritionPlan = {
          id: existing?.id ?? `plan-${character.id}`,
          characterId: character.id,
          calories: Math.round(input.calories),
          proteinG: Math.round(input.proteinG),
          carbsG: Math.round(input.carbsG),
          fatG: Math.round(input.fatG),
          waterMl: Math.round(input.waterMl),
          dietaryRestrictions,
          updatedAt: new Date().toISOString(),
        }
        set({
          nutritionPlans: existing
            ? state.nutritionPlans.map((entry) =>
                entry.id === existing.id ? plan : entry,
              )
            : [...state.nutritionPlans, plan],
        })
        return {
          ok: true,
          message: `Daily targets saved for ${character.name}. Client Provisions updates instantly.`,
        }
      },

      saveReward: (input) => {
        const state = get()
        const title = input.title.trim()
        if (!title) return { ok: false, error: 'Reward title is required.' }
        if (!Number.isFinite(input.costSouls) || input.costSouls < 0) {
          return { ok: false, error: 'Cost in Souls must be zero or positive.' }
        }
        if (
          input.stock !== null &&
          (!Number.isFinite(input.stock) || input.stock < 0)
        ) {
          return { ok: false, error: 'Stock must be zero or positive, or unlimited.' }
        }
        const existing = input.id
          ? state.rewards.find((entry) => entry.id === input.id)
          : undefined
        if (input.id && !existing) {
          return { ok: false, error: 'Reward not found.' }
        }
        const reward: Reward = {
          id: existing?.id ?? createId('REWARD'),
          title,
          description:
            input.description.trim() ||
            'A real-world reward forged by the Coach Console.',
          costSouls: Math.round(input.costSouls),
          createdByTrainerId: input.createdByTrainerId.trim() || 'coach-console',
          category: input.category,
          isActive: Boolean(input.isActive),
          stock: input.stock === null ? null : Math.round(input.stock),
        }
        set({
          rewards: existing
            ? state.rewards.map((entry) => (entry.id === reward.id ? reward : entry))
            : [...state.rewards, reward],
        })
        return {
          ok: true,
          reward,
          message: existing
            ? 'Reward updated — client Shrine Merchant refreshes instantly.'
            : 'New reward added to the Shrine Merchant.',
        }
      },

      saveWorkoutProgram: (input) => {
        const state = get()
        const title = input.title.trim()
        if (!title) return { ok: false, error: 'Program title is required.' }
        if (input.sessions.length === 0) {
          return { ok: false, error: 'Add at least one weekly session.' }
        }
        if (
          input.characterId !== null &&
          !state.characters.some((character) => character.id === input.characterId)
        ) {
          return { ok: false, error: 'Assigned client was not found.' }
        }

        const nowIso = new Date().toISOString()
        const sessions: WorkoutSession[] = []

        for (let sessionIndex = 0; sessionIndex < input.sessions.length; sessionIndex += 1) {
          const sessionInput = input.sessions[sessionIndex]
          const sessionTitle = sessionInput.title.trim()
          if (!sessionTitle) {
            return {
              ok: false,
              error: `Session ${sessionIndex + 1} needs a title.`,
            }
          }
          const exercises: WorkoutExercise[] = []
          for (const exerciseInput of sessionInput.exercises) {
            const codexEntry = state.exerciseCodex.find(
              (entry) => entry.id === exerciseInput.exerciseId,
            )
            if (!codexEntry) {
              return {
                ok: false,
                error:
                  'Exercises must be selected from the Codex of Techniques.',
              }
            }
            const sets: WorkoutSet[] = []
            for (const setInput of exerciseInput.sets) {
              const weightKg = setInput.weightKg
              const reps = setInput.reps
              const durationMinutes = setInput.durationMinutes
              const distanceKm = setInput.distanceKm
              const hasValue =
                (typeof weightKg === 'number' && weightKg > 0) ||
                (typeof reps === 'number' && reps > 0) ||
                (typeof durationMinutes === 'number' && durationMinutes > 0) ||
                (typeof distanceKm === 'number' && distanceKm > 0)
              if (!hasValue) continue
              const isWarmup = Boolean(setInput.isWarmup)
              const label = setInput.label?.trim() || undefined
              sets.push({
                id: setInput.id || createId('SET'),
                weightKg:
                  typeof weightKg === 'number' && weightKg > 0 ? weightKg : undefined,
                reps: typeof reps === 'number' && reps > 0 ? Math.round(reps) : undefined,
                durationMinutes:
                  typeof durationMinutes === 'number' && durationMinutes > 0
                    ? durationMinutes
                    : undefined,
                distanceKm:
                  typeof distanceKm === 'number' && distanceKm > 0 ? distanceKm : undefined,
                rpe:
                  typeof setInput.rpe === 'number' && setInput.rpe > 0
                    ? setInput.rpe
                    : undefined,
                restSeconds:
                  typeof setInput.restSeconds === 'number' && setInput.restSeconds > 0
                    ? Math.round(setInput.restSeconds)
                    : defaultSetRestSeconds(
                        sessionInput.workoutType,
                        isWarmup,
                        label ?? '',
                      ),
                isWarmup,
                label,
              })
            }
            exercises.push({
              id: exerciseInput.id || createId('WEX'),
              exerciseId: codexEntry.id,
              name: codexEntry.name,
              sets,
              ...(exerciseInput.notes?.trim()
                ? { notes: exerciseInput.notes.trim() }
                : {}),
            })
          }

          sessions.push({
            id: sessionInput.id || createId('SESS'),
            dayLabel: sessionInput.dayLabel.trim() || `Day ${sessionIndex + 1}`,
            title: sessionTitle,
            focus: sessionInput.focus.trim() || 'General Training',
            workoutType: sessionInput.workoutType,
            estimatedMinutes: Math.max(5, Math.round(sessionInput.estimatedMinutes || 45)),
            soulsReward: Math.max(0, Math.round(sessionInput.soulsReward || 0)),
            exercises,
          })
        }

        const programId = input.id?.trim() || createId('PROG')
        const existing = state.workoutPrograms.find((entry) => entry.id === programId)
        const program: WorkoutProgram = {
          id: programId,
          title,
          archetype: input.archetype,
          description: input.description.trim(),
          weeks: Math.max(1, Math.round(input.weeks || 1)),
          sessionsPerWeek: Math.max(
            1,
            Math.round(input.sessionsPerWeek || sessions.length),
          ),
          characterId: input.characterId,
          isTemplate: input.isTemplate ?? false,
          createdAt: existing?.createdAt ?? input.createdAt ?? nowIso,
          sessions,
        }

        const workoutPrograms = existing
          ? state.workoutPrograms.map((entry) =>
              entry.id === programId ? program : entry,
            )
          : [...state.workoutPrograms, program]

        const characters = state.characters.map((character) => {
          if (input.characterId === character.id) {
            return { ...character, programId }
          }
          if (character.programId === programId) {
            return { ...character, programId: null }
          }
          return character
        })

        set({ workoutPrograms, characters })
        return {
          ok: true,
          programId,
          program,
          message: 'Program saved to WorldState.',
        }
      },

      submitBattleWorkout: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }

        const requestId = input.requestId.trim()
        if (!requestId) {
          return { ok: false, error: 'Missing battle request id.' }
        }
        const idempotencyKey = `battle:${character.id}:${requestId}`
        const existingLog = state.workoutLogs.find(
          (log) => log.idempotencyKey === idempotencyKey,
        )
        if (existingLog) {
          return {
            ok: true,
            duplicate: true,
            submissionId: existingLog.submissionId ?? undefined,
            logId: existingLog.id,
            prsForged: [],
            relicsUnlocked: [],
            xpAwarded: 0,
            hpCost: 0,
            echoes: [],
            message: 'This battle was already sent for judgment.',
          }
        }

        const program = state.workoutPrograms.find(
          (entry) =>
            entry.id === input.programId &&
            (entry.characterId === character.id || entry.characterId === null),
        )
        if (!program) {
          return { ok: false, error: 'Assigned program not found for this character.' }
        }
        const session = program.sessions.find((entry) => entry.id === input.sessionId)
        if (!session) {
          return { ok: false, error: 'Oath Contract session not found.' }
        }
        if (
          state.workoutSubmissions.some(
            (submission) =>
              submission.characterId === character.id &&
              submission.sessionId === session.id &&
              submission.status === 'pending',
          )
        ) {
          return {
            ok: false,
            error:
              'This Oath Contract already awaits judgment. Wait for your trainer to review it.',
          }
        }

        const evidence = normalizeEvidenceUrl(input.evidenceVideoUrl)
        if (!evidence.ok) return { ok: false, error: evidence.error }
        const built = buildLogExercises(input.exercises, state.exerciseCodex)
        if (!built.ok) return { ok: false, error: built.error }

        const nowIso = input.performedAt ?? new Date().toISOString()
        const summary = summarizeExercises(built.exercises)
        const logId = createId('LOG')
        const submissionId = createId('SUB')
        const hpAtWorkout = character.hp.current
        const hpPercentBefore =
          character.hp.max > 0 ? character.hp.current / character.hp.max : 1
        const lowHpWarning =
          hpPercentBefore <= 0.35 ||
          getOverworkedStatus(character, state.recoveryLogs).level === 'critical'

        const log: WorkoutLog = {
          id: logId,
          characterId: character.id,
          programId: program.id,
          sessionId: session.id,
          submissionId,
          idempotencyKey,
          title: session.title,
          workoutType: session.workoutType,
          source: 'assigned',
          status: 'awaiting_judgment',
          performedAt: nowIso,
          createdAt: nowIso,
          exercises: built.exercises,
          totalVolumeKg: summary.totalVolumeKg,
          totalSets: summary.totalSets,
          totalDistanceKm: summary.totalDistanceKm,
          durationMinutes: summary.durationMinutes,
          evidenceVideoUrl: evidence.url,
          notes: (input.notes ?? '').trim(),
          baseSouls: session.soulsReward,
          soulsAwarded: 0,
          xpAwarded: 0,
          hpAtWorkout,
          ...(lowHpWarning ? { lowHpWarning: true } : {}),
        }

        const submission: WorkoutSubmission = {
          id: submissionId,
          characterId: character.id,
          programId: program.id,
          sessionId: session.id,
          workoutLogId: logId,
          workoutTitle: session.title,
          workoutType: session.workoutType,
          submittedAt: nowIso,
          status: 'pending',
          evidenceVideoUrl: evidence.url,
          notes: log.notes,
          baseSouls: session.soulsReward,
          trainerFeedback: null,
          approvedSouls: null,
          rejectionReason: null,
          reviewTransactionId: null,
          hpAtWorkout,
          ...(lowHpWarning ? { lowHpWarning: true } : {}),
        }

        const prs = detectNewPersonalRecords(
          log,
          state.personalRecords,
          state.exerciseCodex,
        )
        const prXp = prs.length * 50
        const hpCost = calculateTrainingHpCost(summary)
        const nextLogs = [...state.workoutLogs, log]
        const nextPrs = [...state.personalRecords, ...prs]
        const nextChar: Character = {
          ...character,
          hp: applyHpDelta(character.hp, -hpCost),
          xp: character.xp + prXp,
        }
        const newEchoes: EchoMessage[] = []
        if (prs.length > 0) {
          newEchoes.push(createEcho('pr', character.id, submissionId, nowIso))
        }
        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: nextPrs,
            workoutLogs: nextLogs,
            recoveryLogs: state.recoveryLogs,
            nutritionCheckIns: state.nutritionCheckIns,
            colossus: state.colossus,
            colossusContributions: state.colossusContributions,
          },
          character.id,
          nowIso,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho('milestone', character.id, `relic:${relicsNew[0].relicId}`, nowIso),
          )
        }
        if (getOverworkedStatus(nextChar, state.recoveryLogs).level === 'critical') {
          newEchoes.push(
            createEcho('warning', character.id, `battle:${submissionId}`, nowIso),
          )
        }

        set({
          workoutLogs: nextLogs,
          workoutSubmissions: [...state.workoutSubmissions, submission],
          personalRecords: nextPrs,
          characters: state.characters.map((entry) =>
            entry.id === character.id ? nextChar : entry,
          ),
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })

        return {
          ok: true,
          duplicate: false,
          submissionId,
          logId,
          prsForged: prs,
          relicsUnlocked: relicsNew,
          xpAwarded: prXp,
          hpCost,
          echoes: newEchoes,
          message:
            prs.length > 0
              ? 'NEW RECORD FORGED — battle sent for judgment.'
              : 'Battle sent for judgment.',
        }
      },

      logIndependentWorkout: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }

        const requestId = input.requestId.trim()
        if (!requestId) {
          return { ok: false, error: 'Missing grind request id.' }
        }
        const idempotencyKey = `independent:${character.id}:${requestId}`
        const existingLog = state.workoutLogs.find(
          (log) => log.idempotencyKey === idempotencyKey,
        )
        if (existingLog) {
          return {
            ok: true,
            duplicate: true,
            logId: existingLog.id,
            transactionId: state.pointTransactions.find(
              (transaction) => transaction.idempotencyKey === idempotencyKey,
            )?.id,
            soulsAwarded: 0,
            xpAwarded: 0,
            prsForged: [],
            relicsUnlocked: [],
            hpCost: 0,
            echoes: [],
            message: 'This Wandering Grind was already forged.',
          }
        }

        const evidence = normalizeEvidenceUrl(input.evidenceVideoUrl)
        if (!evidence.ok) return { ok: false, error: evidence.error }
        const built = buildLogExercises(input.exercises, state.exerciseCodex)
        if (!built.ok) return { ok: false, error: built.error }

        const nowIso = input.performedAt ?? new Date().toISOString()
        const summary = summarizeExercises(built.exercises)
        const workoutTypes = new Set(
          built.exercises.map(
            (exercise) =>
              state.exerciseCodex.find((entry) => entry.id === exercise.exerciseId)
                ?.workoutType ?? 'hybrid',
          ),
        )
        const workoutType = workoutTypes.size === 1 ? [...workoutTypes][0] : 'hybrid'

        let reducedBaseTotal = 0
        let effortBaseTotal = 0
        let soulsAwarded = 0
        let xpBase = 0
        for (const exercise of built.exercises) {
          const codexEntry = state.exerciseCodex.find(
            (entry) => entry.id === exercise.exerciseId,
          )
          if (!codexEntry) continue
          const exerciseSummary = summarizeSets(exercise.sets)
          const baseSoulsFloor =
            typeof codexEntry.baseSouls === 'number' && codexEntry.baseSouls > 0
              ? codexEntry.baseSouls
              : 35
          const effortBase = Math.max(
            baseSoulsFloor,
            calculateEffortBaseSouls(exerciseSummary),
          )
          const reducedBase = Math.max(
            10,
            Math.round(effortBase * WANDERING_GRIND_SOULS_RATE),
          )
          const breakdown = computeSubmissionSouls(
            { workoutType: codexEntry.workoutType, baseSouls: reducedBase },
            character,
            state.classes,
            state.trainers,
          )
          effortBaseTotal += effortBase
          reducedBaseTotal += reducedBase
          soulsAwarded += breakdown.total
          xpBase += calculateSubmissionXp(effortBase)
        }

        const logId = createId('LOG')
        const hpAtWorkout = character.hp.current
        const hpPercentBefore =
          character.hp.max > 0 ? character.hp.current / character.hp.max : 1
        const lowHpWarning =
          hpPercentBefore <= 0.35 ||
          getOverworkedStatus(character, state.recoveryLogs).level === 'critical'
        const names = built.exercises.map((exercise) => exercise.exerciseName)
        const title = `Wandering Grind — ${names.slice(0, 3).join(', ')}${
          names.length > 3 ? ` +${names.length - 3}` : ''
        }`
        const log: WorkoutLog = {
          id: logId,
          characterId: character.id,
          programId: null,
          sessionId: null,
          submissionId: null,
          idempotencyKey,
          title,
          workoutType,
          source: 'independent',
          status: 'forged',
          performedAt: nowIso,
          createdAt: nowIso,
          exercises: built.exercises,
          totalVolumeKg: summary.totalVolumeKg,
          totalSets: summary.totalSets,
          totalDistanceKm: summary.totalDistanceKm,
          durationMinutes: summary.durationMinutes,
          evidenceVideoUrl: evidence.url,
          notes: (input.notes ?? '').trim(),
          baseSouls: reducedBaseTotal,
          soulsAwarded,
          xpAwarded: 0,
          reviewStatus: 'pending',
          trainerFeedback: null,
          rejectionReason: null,
          reviewedAt: null,
          hpAtWorkout,
          ...(lowHpWarning ? { lowHpWarning: true } : {}),
        }

        const prs = detectNewPersonalRecords(
          log,
          state.personalRecords,
          state.exerciseCodex,
        )
        const prXp = prs.length * 50
        const totalXp = xpBase + prXp
        log.xpAwarded = totalXp

        const transaction = appendLedgerTransaction(state.pointTransactions, {
          characterId: character.id,
          amount: soulsAwarded,
          type: 'independent_workout',
          description: title,
          sourceType: 'independent_workout',
          sourceId: logId,
          idempotencyKey,
          createdAt: nowIso,
          metadata: {
            effortBaseSouls: effortBaseTotal,
            baseSouls: reducedBaseTotal,
            rate: WANDERING_GRIND_SOULS_RATE,
            xpAwarded: totalXp,
          },
        })

        const nextLogs = [...state.workoutLogs, log]
        const nextPrs = [...state.personalRecords, ...prs]
        const gains = getAttributeGainsForExercises(
          built.exercises,
          state.exerciseCodex,
        )
        const hpCost = calculateTrainingHpCost(summary)
        const updatedChar: Character = {
          ...character,
          xp: character.xp + totalXp,
          attributes: applyAttributeGains(character.attributes, gains),
          hp: applyHpDelta(character.hp, -hpCost),
        }

        const colossusUpdate = addColossusContribution(
          state.colossus,
          state.colossusContributions,
          log,
          nowIso,
        )
        const colossus = colossusUpdate.colossus
        const colossusContributions = colossusUpdate.contributions
        const newEchoes: EchoMessage[] = []
        if (colossusUpdate.defeatedNow) {
          newEchoes.push(createEcho('colossus', null, 'colossus', nowIso))
        }
        if (prs.length > 0) {
          newEchoes.push(createEcho('pr', character.id, logId, nowIso))
        }
        if (getLevelInfo(updatedChar.xp).level > getLevelInfo(character.xp).level) {
          newEchoes.push(
            createEcho(
              'milestone',
              character.id,
              `level:${getLevelInfo(updatedChar.xp).level}`,
              nowIso,
            ),
          )
        }
        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: nextPrs,
            workoutLogs: nextLogs,
            recoveryLogs: state.recoveryLogs,
            nutritionCheckIns: state.nutritionCheckIns,
            colossus,
            colossusContributions,
          },
          character.id,
          nowIso,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho('milestone', character.id, `relic:${relicsNew[0].relicId}`, nowIso),
          )
        }

        set({
          workoutLogs: nextLogs,
          personalRecords: nextPrs,
          pointTransactions: [...state.pointTransactions, transaction],
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          colossus,
          colossusContributions,
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })

        return {
          ok: true,
          duplicate: false,
          logId,
          transactionId: transaction.id,
          soulsAwarded,
          xpAwarded: totalXp,
          prsForged: prs,
          relicsUnlocked: relicsNew,
          hpCost,
          echoes: newEchoes,
          colossusDamage: colossusUpdate.contribution?.damage ?? 0,
          message:
            prs.length > 0
              ? 'NEW RECORD FORGED — independent workout claimed.'
              : 'Wandering Grind forged.',
        }
      },

      logRecovery: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }

        const numbers = [
          input.sleepHours,
          input.sleepQuality,
          input.soreness,
          input.fatigue,
        ]
        if (numbers.some((value) => !Number.isFinite(value))) {
          return { ok: false, error: 'Recovery values must be valid numbers.' }
        }

        const sleepHours = Math.max(0, Math.min(16, Math.round(input.sleepHours * 10) / 10))
        const sleepQuality = Math.max(1, Math.min(10, Math.round(input.sleepQuality)))
        const soreness = Math.max(1, Math.min(10, Math.round(input.soreness)))
        const fatigue = Math.max(1, Math.min(10, Math.round(input.fatigue)))
        const isRestDay = Boolean(input.isRestDay)
        const painNotes = (input.painNotes ?? '').trim() || null
        const notes = (input.notes ?? '').trim()
        const date = input.date ?? toDateKey()
        const energy = Math.max(1, Math.min(10, 11 - Math.round(fatigue * 0.7)))
        const stress = Math.max(1, Math.min(10, 11 - sleepQuality))
        const latestLog = [...state.recoveryLogs]
          .filter((log) => log.characterId === character.id)
          .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
          .at(-1)
        const restingHeartRate =
          input.restingHeartRate ?? latestLog?.restingHeartRate ?? 60
        const readinessScore = calculateReadinessScore({
          sleepHours,
          sleepQuality,
          soreness,
          fatigue,
          stress,
          energy,
        })
        const hpDelta = calculateRecoveryHpDelta({
          sleepHours,
          sleepQuality,
          soreness,
          fatigue,
          readinessScore,
          isRestDay,
          painNotes: painNotes ?? '',
        })
        const hpBefore = character.hp.current
        const hpAfter = applyHpDelta(character.hp, hpDelta)
        const nowIso = new Date().toISOString()
        const hadLogToday = state.recoveryLogs.some(
          (log) => log.characterId === character.id && log.date === date,
        )
        const xpAwarded = hadLogToday ? 0 : 20

        const log: RecoveryLog = {
          id: createId('REC'),
          characterId: character.id,
          date,
          sleepHours,
          sleepQuality,
          restingHeartRate,
          soreness,
          fatigue,
          stress,
          energy,
          isRestDay,
          readinessScore,
          painNotes,
          notes,
          createdAt: nowIso,
        }
        const updatedChar: Character = {
          ...character,
          hp: hpAfter,
          xp: character.xp + xpAwarded,
        }
        const nextLogs = [...state.recoveryLogs, log]
        const overworked = getOverworkedStatus(updatedChar, nextLogs)
        const newEchoes: EchoMessage[] = []
        if (overworked.level !== 'none') {
          newEchoes.push(
            createEcho('warning', character.id, `${date}:${overworked.level}`, nowIso),
          )
        } else if (!hadLogToday) {
          newEchoes.push(createEcho('recovery', character.id, date, nowIso))
        }
        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: state.personalRecords,
            workoutLogs: state.workoutLogs,
            recoveryLogs: nextLogs,
            nutritionCheckIns: state.nutritionCheckIns,
            colossus: state.colossus,
            colossusContributions: state.colossusContributions,
          },
          character.id,
          nowIso,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho('milestone', character.id, `relic:${relicsNew[0].relicId}`, nowIso),
          )
        }

        set({
          recoveryLogs: nextLogs,
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })

        return {
          ok: true,
          logId: log.id,
          readinessScore,
          hpDelta: hpAfter.current - hpBefore,
          xpAwarded,
          relicsUnlocked: relicsNew,
          echoes: newEchoes,
          overworked,
          message:
            overworked.level === 'none'
              ? 'Recovery logged — the vessel mends.'
              : overworked.title,
        }
      },

      logNutritionCheckIn: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const plan = state.nutritionPlans.find(
          (entry) => entry.characterId === character.id,
        )
        if (!plan) {
          return { ok: false, error: 'No nutrition plan is assigned to this character.' }
        }
        const date = input.date ?? toDateKey()
        if (
          state.nutritionCheckIns.some(
            (checkIn) =>
              checkIn.characterId === character.id && checkIn.date === date,
          )
        ) {
          return {
            ok: false,
            error: 'Provisions for this date are already recorded. Return tomorrow.',
          }
        }

        const mealResult = normalizeMealEntries(input.meals)
        if (!mealResult.ok) return { ok: false, error: mealResult.error }
        const rawPhoto = input.mealPhotoDataUrl
        if (rawPhoto != null && rawPhoto.trim().length > 0 && !isMealPhotoDataUrl(rawPhoto)) {
          return {
            ok: false,
            error:
              'Meal photo must be a compressed JPEG/PNG/WebP image data URL under 200 KB.',
          }
        }
        const mealPhotoDataUrl =
          rawPhoto != null && rawPhoto.trim().length > 0 ? rawPhoto : undefined

        const mealTotals = mealResult.meals.reduce(
          (totals, meal) => ({
            calories: totals.calories + meal.calories,
            proteinG: totals.proteinG + meal.proteinG,
            carbsG: totals.carbsG + meal.carbsG,
            fatG: totals.fatG + meal.fatG,
          }),
          { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
        )
        const hasMeals = mealResult.meals.length > 0
        const actuals = {
          calories: hasMeals ? mealTotals.calories : (input.calories ?? Number.NaN),
          proteinG: hasMeals ? mealTotals.proteinG : (input.proteinG ?? Number.NaN),
          carbsG: hasMeals ? mealTotals.carbsG : (input.carbsG ?? Number.NaN),
          fatG: hasMeals ? mealTotals.fatG : (input.fatG ?? Number.NaN),
          waterMl: input.waterMl,
        }
        if (
          Object.values(actuals).some(
            (value) => !Number.isFinite(value) || value < 0,
          )
        ) {
          return {
            ok: false,
            error: hasMeals
              ? 'Enter a valid non-negative water amount.'
              : 'Enter valid non-negative numbers for every provision.',
          }
        }

        const adherencePercent = computeNutritionAdherence(plan, actuals)
        const compliant = adherencePercent >= 75
        const xpAwarded = compliant ? (adherencePercent >= 90 ? 40 : 25) : 0
        const soulsAwarded = compliant ? (adherencePercent >= 90 ? 15 : 10) : 0
        const nowIso = new Date().toISOString()
        const checkInId = createId('NUT')

        const checkIn: NutritionCheckIn = {
          id: checkInId,
          characterId: character.id,
          date,
          calories: Math.round(actuals.calories),
          proteinG: Math.round(actuals.proteinG),
          carbsG: Math.round(actuals.carbsG),
          fatG: Math.round(actuals.fatG),
          waterMl: Math.round(actuals.waterMl),
          adherencePercent,
          compliant,
          notes: (input.notes ?? '').trim(),
          createdAt: nowIso,
          xpAwarded,
          soulsAwarded,
          reviewStatus: 'pending',
          ...(mealResult.meals.length > 0 ? { meals: mealResult.meals } : {}),
          ...(mealPhotoDataUrl ? { mealPhotoDataUrl } : {}),
        }

        const nextCheckIns = [...state.nutritionCheckIns, checkIn]
        let nextTransactions = state.pointTransactions
        let transactionId: string | undefined
        if (soulsAwarded > 0) {
          const transaction = appendLedgerTransaction(nextTransactions, {
            characterId: character.id,
            amount: soulsAwarded,
            type: 'nutrition',
            description: `Provisions kept — ${date}`,
            sourceType: 'nutrition',
            sourceId: checkInId,
            idempotencyKey: `nutrition:${character.id}:${date}`,
            createdAt: nowIso,
            metadata: {
              adherencePercent,
              calories: checkIn.calories,
              proteinG: checkIn.proteinG,
              waterMl: checkIn.waterMl,
            },
          })
          transactionId = transaction.id
          nextTransactions = [...nextTransactions, transaction]
        }

        const updatedChar: Character = {
          ...character,
          xp: character.xp + xpAwarded,
        }
        const newEchoes: EchoMessage[] = []
        if (compliant) {
          newEchoes.push(createEcho('nutrition', character.id, checkInId, nowIso))
        }
        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: state.personalRecords,
            workoutLogs: state.workoutLogs,
            recoveryLogs: state.recoveryLogs,
            nutritionCheckIns: nextCheckIns,
            colossus: state.colossus,
            colossusContributions: state.colossusContributions,
          },
          character.id,
          nowIso,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho('milestone', character.id, `relic:${relicsNew[0].relicId}`, nowIso),
          )
        }

        set({
          nutritionCheckIns: nextCheckIns,
          pointTransactions: nextTransactions,
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })

        return {
          ok: true,
          checkInId,
          adherencePercent,
          compliant,
          xpAwarded,
          soulsAwarded,
          relicsUnlocked: relicsNew,
          echoes: newEchoes,
          transactionId,
          message: compliant
            ? `Provisions kept (${adherencePercent}%) — +${xpAwarded} XP, +${soulsAwarded} Souls.`
            : `Check-in saved at ${adherencePercent}% — reach 75% for provisions rewards.`,
        }
      },

      reviewNutritionCheckIn: (checkInId, action, feedback) => {
        const state = get()
        const checkIn = state.nutritionCheckIns.find(
          (entry) => entry.id === checkInId,
        )
        if (!checkIn) return { ok: false, error: 'Nutrition check-in not found.' }
        if (action !== 'approve' && action !== 'needs_revision') {
          return { ok: false, error: 'Unknown nutrition review action.' }
        }
        if (action === 'approve' && checkIn.reviewStatus === 'approved') {
          return {
            ok: true,
            duplicate: true,
            message:
              'Check-in already approved — no extra Souls or XP were granted, and the photo stays cleared.',
          }
        }

        const trimmedFeedback = (feedback ?? '').trim()
        const coachFeedback = trimmedFeedback.length > 0 ? trimmedFeedback : undefined
        const nowIso = new Date().toISOString()

        let updated: NutritionCheckIn
        if (action === 'approve') {
          const hadLegacyPhoto = Boolean(checkIn.mealPhotoDataUrl)
          const clearedMeals = checkIn.meals?.map((meal) => ({
            ...meal,
            photoDataUrl: undefined,
            photoClearedAt: meal.photoClearedAt ?? nowIso,
          }))
          updated = {
            ...checkIn,
            reviewStatus: 'approved',
            coachFeedback,
            mealPhotoDataUrl: undefined,
            photoClearedAt: hadLegacyPhoto ? nowIso : checkIn.photoClearedAt,
            ...(clearedMeals ? { meals: clearedMeals } : {}),
          }
        } else {
          updated = {
            ...checkIn,
            reviewStatus: 'needs_revision',
            coachFeedback,
          }
        }

        set({
          nutritionCheckIns: state.nutritionCheckIns.map((entry) =>
            entry.id === checkInId ? updated : entry,
          ),
        })

        return {
          ok: true,
          duplicate: false,
          message:
            action === 'approve'
              ? checkIn.mealPhotoDataUrl
                ? 'Check-in approved — meal photo deleted from storage.'
                : 'Check-in approved.'
              : 'Revision requested for this nutrition check-in.',
        }
      },

      createEchoPost: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }

        const text = (input.text ?? '').trim()
        if (!text) {
          return {
            ok: false,
            error: 'Write a message before sharing your Echo.',
          }
        }
        if (text.length > 600) {
          return {
            ok: false,
            error: 'Echo messages must be 600 characters or fewer.',
          }
        }
        if (!VALID_ECHO_CATEGORIES.includes(input.category)) {
          return { ok: false, error: 'Choose a valid Echo category.' }
        }
        if (!VALID_ECHO_VISIBILITIES.includes(input.visibility)) {
          return {
            ok: false,
            error: 'Choose Global or Same Coach only visibility.',
          }
        }

        const rawVideo = (input.videoUrl ?? '').trim()
        let videoUrl: string | undefined
        if (rawVideo.length > 0) {
          const safeVideo = getSafeVideoLink(rawVideo)
          if (!safeVideo) {
            return {
              ok: false,
              error:
                'Enter a valid YouTube watch / youtu.be / shorts link or another safe http(s) URL.',
            }
          }
          videoUrl = safeVideo.url
        }

        const rawPhoto = (input.photoDataUrl ?? '').trim()
        if (rawPhoto.length > 0 && !isMealPhotoDataUrl(rawPhoto)) {
          return {
            ok: false,
            error:
              'Echo photo must be a compressed JPEG/PNG/WebP image data URL under 200 KB.',
          }
        }
        const photoDataUrl = rawPhoto.length > 0 ? rawPhoto : undefined
        const tone =
          input.category === 'pr'
            ? 'pr'
            : input.category === 'general'
              ? 'oath'
              : 'milestone'
        const post: EchoMessage = {
          id: createId('ECHO'),
          characterId: character.id,
          tone,
          text,
          createdAt: new Date().toISOString(),
          authorName: character.name,
          authorClassId: character.classId,
          trainerId: character.trainerId,
          category: input.category,
          visibility: input.visibility,
          reactions: {},
          isSystem: false,
          ...(videoUrl ? { videoUrl } : {}),
          ...(photoDataUrl ? { photoDataUrl } : {}),
        }

        set({ echoMessages: [...state.echoMessages, post] })
        return {
          ok: true,
          message:
            input.visibility === 'coach'
              ? 'Echo shared with your coach circle.'
              : 'Echo shared across All Realms.',
        }
      },

      toggleEchoReaction: (echoId, characterId, reactionKey) => {
        const state = get()
        const echo = state.echoMessages.find((entry) => entry.id === echoId)
        if (!echo) return { ok: false, error: 'Echo post not found.' }
        const character = state.characters.find(
          (entry) => entry.id === characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        if (!VALID_ECHO_REACTIONS.includes(reactionKey)) {
          return { ok: false, error: 'Unknown reaction.' }
        }

        const reactions: Record<string, string[]> = { ...(echo.reactions ?? {}) }
        const current = reactions[reactionKey] ?? []
        const active = current.includes(characterId)
        const next = active
          ? current.filter((id) => id !== characterId)
          : [...current, characterId]
        if (next.length > 0) {
          reactions[reactionKey] = next
        } else {
          delete reactions[reactionKey]
        }

        set({
          echoMessages: state.echoMessages.map((entry) =>
            entry.id === echoId ? { ...entry, reactions } : entry,
          ),
        })
        return {
          ok: true,
          message: active ? 'Reaction removed.' : 'Reaction added.',
        }
      },

      deleteEchoPost: (echoId, characterId) => {
        const state = get()
        const echo = state.echoMessages.find((entry) => entry.id === echoId)
        if (!echo) return { ok: false, error: 'Echo post not found.' }
        const isSystem =
          echo.isSystem ?? (!echo.authorName && echo.category === undefined)
        if (isSystem) {
          return { ok: false, error: 'System echoes cannot be deleted.' }
        }
        if (echo.characterId !== characterId) {
          return {
            ok: false,
            error: 'You can only delete your own Echo posts.',
          }
        }
        set({
          echoMessages: state.echoMessages.filter((entry) => entry.id !== echoId),
        })
        return { ok: true, message: 'Echo post deleted.' }
      },

      updateCharacterSprite: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }

        let sprite: SpriteConfig
        if (input.sprite.kind === 'custom') {
          if (
            !input.sprite.dataUrl.startsWith('data:image/png;base64,') ||
            input.sprite.dataUrl.length > 1_500_000
          ) {
            return {
              ok: false,
              error: 'Custom sprites must be PNG data URLs under the storage limit.',
            }
          }
          sprite = {
            kind: 'custom',
            dataUrl: input.sprite.dataUrl,
            fileName: input.sprite.fileName,
          }
        } else {
          const preset = getSpritePreset(input.sprite.presetId)
          if (!preset) return { ok: false, error: 'Unknown sprite preset.' }
          sprite = { kind: 'preset', presetId: preset.id }
        }

        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id ? { ...entry, sprite } : entry,
          ),
        })
        return { ok: true, message: 'Sprite updated.' }
      },

      purchaseCosmetic: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const item = state.cosmeticItems.find((entry) => entry.id === input.itemId)
        if (!item) return { ok: false, error: 'Cosmetic relic not found.' }
        if (character.ownedCosmeticIds.includes(item.id)) {
          return { ok: true, duplicate: true, message: 'This relic is already yours.' }
        }
        const level = getLevelInfo(character.xp).level
        if (item.unlockLevel !== null && level < item.unlockLevel) {
          return {
            ok: false,
            error: `Unlocks at Level ${item.unlockLevel}. Keep training to earn it.`,
          }
        }
        if (isCosmeticUnlocked(item, character, level)) {
          return { ok: false, error: 'This relic is already unlocked — equip it freely.' }
        }
        const balance = calculateSouls(state.pointTransactions, character.id)
        if (balance < item.priceSouls) {
          return {
            ok: false,
            error: `Not enough Souls. Need ${item.priceSouls}, have ${balance}.`,
          }
        }
        const nowIso = new Date().toISOString()
        const transaction = appendLedgerTransaction(state.pointTransactions, {
          characterId: character.id,
          amount: -item.priceSouls,
          type: 'cosmetic_purchase',
          description: `Shrine purchase — ${item.name}`,
          sourceType: 'cosmetic',
          sourceId: item.id,
          idempotencyKey: `cosmetic-purchase:${character.id}:${item.id}`,
          createdAt: nowIso,
          reason: 'Cosmetic purchase',
          metadata: { slot: item.slot, visualKey: item.visualKey },
        })
        const updatedChar: Character = {
          ...character,
          ownedCosmeticIds: [...character.ownedCosmeticIds, item.id],
          equippedCosmetics: setEquippedSlot(
            character.equippedCosmetics,
            item.slot,
            item.id,
          ),
        }
        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          pointTransactions: [...state.pointTransactions, transaction],
        })
        return {
          ok: true,
          transactionId: transaction.id,
          soulsSpent: item.priceSouls,
          message: `${item.name} purchased and equipped.`,
        }
      },

      equipCosmetic: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const item = state.cosmeticItems.find((entry) => entry.id === input.itemId)
        if (!item) return { ok: false, error: 'Cosmetic relic not found.' }
        const level = getLevelInfo(character.xp).level
        const lockReason = getCosmeticLockReason(item, character, level)
        if (lockReason) return { ok: false, error: lockReason }
        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id
              ? {
                  ...entry,
                  equippedCosmetics: setEquippedSlot(
                    entry.equippedCosmetics,
                    item.slot,
                    item.id,
                  ),
                }
              : entry,
          ),
        })
        return { ok: true, message: `${item.name} equipped.` }
      },

      unequipCosmetic: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id
              ? {
                  ...entry,
                  equippedCosmetics: setEquippedSlot(
                    entry.equippedCosmetics,
                    input.slot,
                    null,
                  ),
                }
              : entry,
          ),
        })
        return { ok: true, message: 'Cosmetic unequipped.' }
      },

      redeemReward: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const reward = state.rewards.find((entry) => entry.id === input.rewardId)
        if (!reward) return { ok: false, error: 'Reward not found in the Shrine.' }
        if (!reward.isActive) {
          return { ok: false, error: 'This reward is currently paused by the trainer.' }
        }
        if (reward.stock !== null && reward.stock <= 0) {
          return { ok: false, error: 'This reward is currently out of stock.' }
        }
        const balance = calculateSouls(state.pointTransactions, character.id)
        if (balance < reward.costSouls) {
          return {
            ok: false,
            error: `Not enough Souls. Need ${reward.costSouls}, have ${balance}.`,
          }
        }
        const nowIso = new Date().toISOString()
        const redemptionId = createId('RED')
        const transaction = appendLedgerTransaction(state.pointTransactions, {
          characterId: character.id,
          amount: -reward.costSouls,
          type: 'reward',
          description: `Reward redeemed — ${reward.title}`,
          sourceType: 'reward',
          sourceId: redemptionId,
          idempotencyKey: `reward-redemption:${redemptionId}`,
          createdAt: nowIso,
          reason: 'Reward redemption',
          metadata: { rewardId: reward.id },
        })
        const redemption = {
          id: redemptionId,
          rewardId: reward.id,
          characterId: character.id,
          status: 'PENDING' as const,
          redeemedAt: nowIso,
          processedAt: null,
          claimedAt: null,
          soulsSpent: reward.costSouls,
          transactionId: transaction.id,
          notes: 'Awaiting trainer processing.',
        }
        set({
          rewardRedemptions: [...state.rewardRedemptions, redemption],
          pointTransactions: [...state.pointTransactions, transaction],
          rewards: state.rewards.map((entry) =>
            entry.id === reward.id && entry.stock !== null
              ? { ...entry, stock: Math.max(0, entry.stock - 1) }
              : entry,
          ),
        })
        return {
          ok: true,
          redemptionId,
          transactionId: transaction.id,
          soulsSpent: reward.costSouls,
          message: `Redeemed ${reward.title} — pending trainer processing.`,
        }
      },

      claimRewardRedemption: (input) => {
        const state = get()
        const redemption = state.rewardRedemptions.find(
          (entry) =>
            entry.id === input.redemptionId &&
            entry.characterId === input.characterId,
        )
        if (!redemption) return { ok: false, error: 'Redemption not found.' }
        if (redemption.status === 'CLAIMED') {
          return { ok: true, duplicate: true, message: 'Reward already claimed.' }
        }
        if (redemption.status !== 'PROCESSED') {
          return {
            ok: false,
            error: 'Awaiting trainer processing before this reward can be claimed.',
          }
        }
        const nowIso = new Date().toISOString()
        set({
          rewardRedemptions: state.rewardRedemptions.map((entry) =>
            entry.id === redemption.id
              ? {
                  ...entry,
                  status: 'CLAIMED' as const,
                  claimedAt: nowIso,
                  notes: 'Claimed by the client.',
                }
              : entry,
          ),
        })
        return { ok: true, message: 'Reward claimed. Enjoy it — you earned it.' }
      },

      claimWeeklyChallenge: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const challenge = state.weeklyChallenges.find(
          (entry) => entry.id === input.challengeId,
        )
        if (!challenge) return { ok: false, error: 'Weekly challenge not found.' }
        const weekKey = getWeekKey()
        const existing = state.challengeClaims.find(
          (claim) =>
            claim.characterId === character.id &&
            claim.weekKey === weekKey &&
            claim.challengeId === challenge.id,
        )
        if (existing) {
          return { ok: true, duplicate: true, message: 'Challenge already claimed this week.' }
        }
        const value = getChallengeMetricValue(
          challenge.metric,
          state,
          character.id,
          weekKey,
        )
        if (value < challenge.target) {
          return {
            ok: false,
            error: `Progress ${value}/${challenge.target} ${challenge.unit}. Keep going.`,
          }
        }
        const nowIso = new Date().toISOString()
        const claim = {
          id: createId('CHAL'),
          characterId: character.id,
          weekKey,
          challengeId: challenge.id,
          claimedAt: nowIso,
        }
        const transaction = appendLedgerTransaction(state.pointTransactions, {
          characterId: character.id,
          amount: challenge.rewardSouls,
          type: 'challenge',
          description: `Weekly challenge — ${challenge.title}`,
          sourceType: 'challenge',
          sourceId: `${weekKey}:${challenge.id}`,
          idempotencyKey: `weekly-challenge:${character.id}:${weekKey}:${challenge.id}`,
          createdAt: nowIso,
          metadata: { metric: challenge.metric, target: challenge.target },
        })
        const updatedChar: Character = {
          ...character,
          xp: character.xp + challenge.rewardXp,
        }
        const nextClaims = [...state.challengeClaims, claim]
        const newEchoes = [
          createEcho('milestone', character.id, `challenge:${challenge.id}`, nowIso),
        ]
        const relicsNew = evaluateRelics(
          {
            relics: state.relics,
            personalRecords: state.personalRecords,
            workoutLogs: state.workoutLogs,
            recoveryLogs: state.recoveryLogs,
            nutritionCheckIns: state.nutritionCheckIns,
            colossus: state.colossus,
            colossusContributions: state.colossusContributions,
          },
          character.id,
          nowIso,
        )
        if (relicsNew.length > 0) {
          newEchoes.push(
            createEcho('milestone', character.id, `relic:${relicsNew[0].relicId}`, nowIso),
          )
        }
        set({
          challengeClaims: nextClaims,
          pointTransactions: [...state.pointTransactions, transaction],
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          relics: [...state.relics, ...relicsNew],
          echoMessages: [...state.echoMessages, ...newEchoes],
        })
        return {
          ok: true,
          transactionId: transaction.id,
          soulsAwarded: challenge.rewardSouls,
          xpAwarded: challenge.rewardXp,
          relicsUnlocked: relicsNew,
          echoes: newEchoes,
          message: `${challenge.title} claimed — +${challenge.rewardXp} XP, +${challenge.rewardSouls} Souls.`,
        }
      },

      claimColossusReward: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const monthKey = getMonthKey(new Date())
        const colossus =
          state.colossus.find((entry) => entry.month === monthKey) ??
          [...state.colossus].sort((left, right) =>
            right.month.localeCompare(left.month),
          )[0]
        if (!colossus) return { ok: false, error: 'No Monthly Colossus is active.' }
        const isDefeated =
          colossus.defeatedAt !== null || colossus.damageDealt >= colossus.maxHp
        if (!isDefeated) {
          return {
            ok: false,
            error: 'The Colossus still stands. Keep landing verified training blows.',
          }
        }
        const contributed = state.colossusContributions.some(
          (entry) =>
            entry.colossusId === colossus.id && entry.characterId === character.id,
        )
        if (!contributed) {
          return {
            ok: false,
            error: 'Land at least one verified workout on the Colossus to claim spoils.',
          }
        }
        if (colossus.claimedByCharacterIds.includes(character.id)) {
          return { ok: true, duplicate: true, message: 'Colossus spoils already claimed.' }
        }
        const nowIso = new Date().toISOString()
        const transaction = appendLedgerTransaction(state.pointTransactions, {
          characterId: character.id,
          amount: colossus.rewardSouls,
          type: 'milestone',
          description: `Colossus spoils — ${colossus.name}`,
          sourceType: 'colossus',
          sourceId: `${colossus.id}:${character.id}`,
          idempotencyKey: `colossus-claim:${colossus.id}:${character.id}`,
          createdAt: nowIso,
          metadata: { colossusId: colossus.id, rewardXp: colossus.rewardXp },
        })
        const updatedChar: Character = {
          ...character,
          xp: character.xp + colossus.rewardXp,
        }
        const nextColossus = state.colossus.map((entry) =>
          entry.id === colossus.id
            ? {
                ...entry,
                claimedByCharacterIds: [...entry.claimedByCharacterIds, character.id],
              }
            : entry,
        )
        const newEchoes = [
          createEcho('colossus', character.id, `claim:${colossus.id}`, nowIso),
        ]
        set({
          colossus: nextColossus,
          pointTransactions: [...state.pointTransactions, transaction],
          characters: state.characters.map((entry) =>
            entry.id === character.id ? updatedChar : entry,
          ),
          echoMessages: [...state.echoMessages, ...newEchoes],
        })
        return {
          ok: true,
          transactionId: transaction.id,
          soulsAwarded: colossus.rewardSouls,
          xpAwarded: colossus.rewardXp,
          echoes: newEchoes,
          message: `Colossus spoils claimed — +${colossus.rewardXp} XP, +${colossus.rewardSouls} Souls.`,
        }
      },

      respecClass: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const nextClass = state.classes.find((entry) => entry.id === input.classId)
        if (!nextClass) return { ok: false, error: 'Class not found.' }
        if (character.classId === nextClass.id) {
          return {
            ok: true,
            duplicate: true,
            message: `Already sworn to ${nextClass.oathTitle}.`,
          }
        }
        const nowIso = new Date().toISOString()
        const echo = createEcho('oath', character.id, `respec:${nextClass.id}`, nowIso)
        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id ? { ...entry, classId: nextClass.id } : entry,
          ),
          echoMessages: [...state.echoMessages, echo],
        })
        return {
          ok: true,
          echoes: [echo],
          message: `Oath reforged — you now walk as ${nextClass.name}. Attributes kept.`,
        }
      },

      changeTrainer: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        const trainer = state.trainers.find((entry) => entry.id === input.trainerId)
        if (!trainer) return { ok: false, error: 'Trainer not found.' }
        if (character.trainerId === trainer.id) {
          return { ok: true, duplicate: true, message: 'Already bound to this guide.' }
        }
        const nowIso = new Date().toISOString()
        const echo = createEcho('oath', character.id, `trainer:${trainer.id}`, nowIso)
        set({
          characters: state.characters.map((entry) =>
            entry.id === character.id ? { ...entry, trainerId: trainer.id } : entry,
          ),
          echoMessages: [...state.echoMessages, echo],
        })
        return {
          ok: true,
          echoes: [echo],
          message: trainer.isLoneWanderer
            ? 'You now walk alone. The fire is enough.'
            : `${trainer.name} now guides your oath.`,
        }
      },

      logBodyWeight: (input) => {
        const state = get()
        const character = state.characters.find(
          (entry) => entry.id === input.characterId,
        )
        if (!character) return { ok: false, error: 'Character not found.' }
        if (!Number.isFinite(input.weightKg) || input.weightKg < 20 || input.weightKg > 400) {
          return { ok: false, error: 'Enter a body weight between 20 and 400 kg.' }
        }
        const date = input.date ?? toDateKey()
        const weightKg = Math.round(input.weightKg * 10) / 10
        const existing = state.bodyWeightLogs.find(
          (log) => log.characterId === character.id && log.date === date,
        )
        const nowIso = new Date().toISOString()
        if (existing) {
          set({
            bodyWeightLogs: state.bodyWeightLogs.map((log) =>
              log.id === existing.id ? { ...log, weightKg, createdAt: nowIso } : log,
            ),
          })
          return { ok: true, message: `Body weight for ${date} updated to ${weightKg} kg.` }
        }
        set({
          bodyWeightLogs: [
            ...state.bodyWeightLogs,
            {
              id: createId('BW'),
              characterId: character.id,
              date,
              weightKg,
              createdAt: nowIso,
            },
          ],
        })
        return { ok: true, message: `Body weight ${weightKg} kg recorded.` }
      },

      resetDemoData: () => {
        const fresh = buildSeedWorld()
        fresh.meta.lastResetAt = new Date().toISOString()
        set({ ...fresh })
      },
    }),
    {
      name: WORLD_STORAGE_KEY,
      version: WORLD_SCHEMA_VERSION,
      partialize: (state) => ({
        meta: state.meta,
        characters: state.characters,
        classes: state.classes,
        tiers: state.tiers,
        trainers: state.trainers,
        exerciseCodex: state.exerciseCodex,
        workoutPrograms: state.workoutPrograms,
        workoutSubmissions: state.workoutSubmissions,
        pointTransactions: state.pointTransactions,
        recoveryLogs: state.recoveryLogs,
        workoutLogs: state.workoutLogs,
        personalRecords: state.personalRecords,
        relics: state.relics,
        echoMessages: state.echoMessages,
        nutritionPlans: state.nutritionPlans,
        nutritionCheckIns: state.nutritionCheckIns,
        bodyWeightLogs: state.bodyWeightLogs,
        cosmeticItems: state.cosmeticItems,
        rewards: state.rewards,
        rewardRedemptions: state.rewardRedemptions,
        colossus: state.colossus,
        colossusContributions: state.colossusContributions,
        weeklyChallenges: state.weeklyChallenges,
        challengeClaims: state.challengeClaims,
        activeCharacterId: state.activeCharacterId,
        role: state.role,
        screen: state.screen,
        onboarding: state.onboarding,
      }),
      merge: (persistedState, currentState) =>
        restorePersistedWorld(persistedState, currentState),
    },
  ),
)

export function selectSoulsFor(state: WorldState, characterId: string): number {
  return calculateSouls(state.pointTransactions, characterId)
}
