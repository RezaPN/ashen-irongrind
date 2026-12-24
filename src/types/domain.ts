export type CharacterClassId = 'ironbound' | 'forgeborn' | 'windsworn'

export type ExperienceTierId = 'beginner' | 'intermediate' | 'veteran' | 'athlete'

export type TrainerId =
  | 'trainer-gunnar'
  | 'trainer-lyra'
  | 'trainer-kaze'
  | 'lone-wanderer'

export type TrainingFocus = 'powerlifting' | 'bodybuilding' | 'running' | 'hybrid'

export type WorkoutType =
  | 'strength'
  | 'hypertrophy'
  | 'endurance'
  | 'mobility'
  | 'hybrid'

export type AttributeKey = 'STR' | 'END' | 'AGI' | 'GRIP' | 'POSTURE'

export type Role = 'client' | 'coach'

export type Screen = 'gate' | 'onboarding' | 'client'

export interface SpritePreset {
  id: string
  name: string
  description: string
  palette: Record<string, string>
  map: string[]
}

export type SpriteConfig =
  | { kind: 'preset'; presetId: string }
  | { kind: 'custom'; dataUrl: string; fileName: string }

export interface CharacterAttributes {
  STR: number
  END: number
  AGI: number
  GRIP: number
  POSTURE: number
}

export interface HpState {
  current: number
  max: number
}

export interface SoulsAffinity {
  workoutType: WorkoutType
  label: string
  bonusPercent: number
  summary: string
}

export interface CharacterClass {
  id: CharacterClassId
  name: string
  oathTitle: string
  focus: TrainingFocus
  focusLabel: string
  tagline: string
  description: string
  spritePresetId: string
  accent: string
  affinity: SoulsAffinity
  startingAttributes: CharacterAttributes
  recommendedTrainerId: TrainerId
  icon: 'anvil' | 'flame' | 'wind'
}

export interface ExperienceTier {
  id: ExperienceTierId
  name: string
  subtitle: string
  description: string
  hpMax: number
  sessionsPerWeek: number
  experienceRange: string
  perks: string[]
  icon: 'sprout' | 'flame' | 'swords' | 'crown'
}

export interface Trainer {
  id: TrainerId
  name: string
  title: string
  specialty: WorkoutType | null
  specialtyLabel: string
  recommendedClasses: CharacterClassId[]
  description: string
  quote: string
  yearsExperience: number
  clientsCoached: number
  soulsBonusPercent: number
  accent: string
  isLoneWanderer: boolean
}

export type ExerciseCategory =
  | 'barbell'
  | 'dumbbell'
  | 'bodyweight'
  | 'machine'
  | 'cable'
  | 'cardio'
  | 'mobility'

export type ExerciseDifficulty = 'beginner' | 'intermediate' | 'advanced'

export interface Exercise {
  id: string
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
  videoUrl?: string
  isCustom: boolean
}

export interface WorkoutSet {
  id: string
  weightKg?: number
  reps?: number
  durationMinutes?: number
  distanceKm?: number
  rpe?: number
  restSeconds?: number
  isWarmup?: boolean
  label?: string
}

export interface WorkoutExercise {
  id: string
  exerciseId: string
  name: string
  notes?: string
  sets: WorkoutSet[]
}

export interface WorkoutSession {
  id: string
  dayLabel: string
  title: string
  focus: string
  workoutType: WorkoutType
  estimatedMinutes: number
  soulsReward: number
  exercises: WorkoutExercise[]
}

export interface WorkoutProgram {
  id: string
  title: string
  archetype: TrainingFocus
  description: string
  weeks: number
  sessionsPerWeek: number
  characterId: string | null
  isTemplate: boolean
  createdAt: string
  sessions: WorkoutSession[]
}

export type SubmissionStatus = 'pending' | 'approved' | 'rejected'

export interface TrainerFeedback {
  trainerId: string
  trainerName: string
  comment: string
  verdict: 'approved' | 'rejected'
  reviewedAt: string
}

export interface WorkoutSubmission {
  id: string
  characterId: string
  programId: string | null
  sessionId: string | null
  workoutLogId: string | null
  workoutTitle: string
  workoutType: WorkoutType
  submittedAt: string
  status: SubmissionStatus
  evidenceVideoUrl: string | null
  notes: string
  baseSouls: number
  trainerFeedback: TrainerFeedback | null
  approvedSouls: number | null
  rejectionReason: string | null
  reviewTransactionId: string | null
  lowHpWarning?: boolean
  hpAtWorkout?: number
}

export type PointTransactionType =
  | 'workout_approval'
  | 'independent_workout'
  | 'quest'
  | 'milestone'
  | 'consistency'
  | 'recovery'
  | 'nutrition'
  | 'challenge'
  | 'rest'
  | 'cosmetic_purchase'
  | 'reward'
  | 'bonus'
  | 'penalty'
  | 'adjustment'

export type PointTransactionSourceType =
  | 'workout_submission'
  | 'independent_workout'
  | 'onboarding'
  | 'manual'
  | 'milestone'
  | 'recovery'
  | 'nutrition'
  | 'challenge'
  | 'cosmetic'
  | 'reward'
  | 'colossus'
  | 'system'

export interface PointTransaction {
  id: string
  characterId: string
  amount: number
  type: PointTransactionType
  description: string
  sourceType: PointTransactionSourceType
  sourceId: string
  idempotencyKey: string
  createdAt: string
  balanceAfter: number
  approvedBy: string | null
  reason: string | null
  metadata: Record<string, string | number | boolean> | null
}

export interface RecoveryLog {
  id: string
  characterId: string
  date: string
  sleepHours: number
  sleepQuality: number
  restingHeartRate: number
  soreness: number
  fatigue: number
  stress: number
  energy: number
  isRestDay: boolean
  readinessScore: number
  painNotes: string | null
  notes: string
  createdAt: string
}

export type CosmeticSlot = 'robe' | 'gear' | 'title' | 'effect'

export interface CosmeticItem {
  id: string
  name: string
  slot: CosmeticSlot
  description: string
  priceSouls: number
  unlockLevel: number | null
  accent: string
  visualKey: string
}

export interface EquippedCosmetics {
  robeId: string | null
  gearId: string | null
  titleId: string | null
  effectId: string | null
}

export interface Character {
  id: string
  accountEmail: string
  name: string
  classId: CharacterClassId
  tierId: ExperienceTierId
  trainerId: TrainerId
  sprite: SpriteConfig
  hp: HpState
  attributes: CharacterAttributes
  xp: number
  streakDays: number
  programId: string | null
  joinedAt: string
  isDemo: boolean
  ownedCosmeticIds: string[]
  equippedCosmetics: EquippedCosmetics
}

export interface PerformedSet {
  id: string
  setIndex: number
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

export interface WorkoutLogExercise {
  exerciseId: string
  exerciseName: string
  sets: PerformedSet[]
  evidenceVideoUrl?: string
}

export type WorkoutLogSource = 'assigned' | 'independent' | 'seed'

export type WorkoutLogStatus =
  | 'awaiting_judgment'
  | 'verified'
  | 'needs_revision'
  | 'forged'

export interface WorkoutLog {
  id: string
  characterId: string
  programId: string | null
  sessionId: string | null
  submissionId: string | null
  idempotencyKey: string
  title: string
  workoutType: WorkoutType
  source: WorkoutLogSource
  status: WorkoutLogStatus
  performedAt: string
  createdAt: string
  exercises: WorkoutLogExercise[]
  totalVolumeKg: number
  totalSets: number
  totalDistanceKm: number
  durationMinutes: number
  evidenceVideoUrl: string | null
  notes: string
  baseSouls: number
  soulsAwarded: number
  xpAwarded: number
  reviewStatus?: 'pending' | 'approved' | 'rejected' | null
  trainerFeedback?: TrainerFeedback | null
  rejectionReason?: string | null
  reviewedAt?: string | null
  lowHpWarning?: boolean
  hpAtWorkout?: number
}

export type PersonalRecordType =
  | 'e1rm'
  | 'max_weight'
  | 'volume'
  | 'distance'
  | 'pace'

export interface PersonalRecord {
  id: string
  characterId: string
  exerciseId: string
  exerciseName: string
  recordType: PersonalRecordType
  value: number
  previousValue: number | null
  unit: string
  weightKg: number | null
  reps: number | null
  achievedAt: string
  sourceId: string
  sourceType: 'workout_log' | 'workout_submission' | 'seed'
}

export type RelicCategory =
  | 'strength'
  | 'consistency'
  | 'volume'
  | 'recovery'
  | 'nutrition'
  | 'colossus'

export interface Relic {
  id: string
  characterId: string
  relicId: string
  name: string
  description: string
  category: RelicCategory
  tier: 'bronze' | 'silver' | 'gold'
  unlockedAt: string
}

export type EchoTone =
  | 'pr'
  | 'milestone'
  | 'recovery'
  | 'nutrition'
  | 'colossus'
  | 'oath'
  | 'warning'

export type EchoCategory = 'progress' | 'pr' | 'relic' | 'general'

export type EchoVisibility = 'global' | 'coach'

export interface EchoMessage {
  id: string
  characterId: string | null
  tone: EchoTone
  text: string
  createdAt: string
  authorName?: string
  authorClassId?: CharacterClassId
  trainerId?: TrainerId
  category?: EchoCategory
  visibility?: EchoVisibility
  videoUrl?: string
  photoDataUrl?: string
  reactions?: Record<string, string[]>
  isSystem?: boolean
}

export interface NutritionPlan {
  id: string
  characterId: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
  dietaryRestrictions: string[]
  updatedAt: string
}

export type MealSlot = 'breakfast' | 'lunch' | 'dinner' | 'snack'

export interface MealEntry {
  slot?: MealSlot
  label?: string
  name: string
  serving: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  photoDataUrl?: string
  photoClearedAt?: string
}

export type NutritionReviewStatus = 'pending' | 'approved' | 'needs_revision'

export interface NutritionCheckIn {
  id: string
  characterId: string
  date: string
  calories: number
  proteinG: number
  carbsG: number
  fatG: number
  waterMl: number
  adherencePercent: number
  compliant: boolean
  notes: string
  createdAt: string
  xpAwarded: number
  soulsAwarded: number
  meals?: MealEntry[]
  mealPhotoDataUrl?: string
  reviewStatus?: NutritionReviewStatus
  coachFeedback?: string
  photoClearedAt?: string
}

export interface BodyWeightLog {
  id: string
  characterId: string
  date: string
  weightKg: number
  createdAt: string
}

export interface Reward {
  id: string
  title: string
  description: string
  costSouls: number
  createdByTrainerId: string
  category: 'food' | 'gear' | 'recovery' | 'experience'
  isActive: boolean
  stock: number | null
}

export type RewardRedemptionStatus = 'PENDING' | 'PROCESSED' | 'CLAIMED'

export interface RewardRedemption {
  id: string
  rewardId: string
  characterId: string
  status: RewardRedemptionStatus
  redeemedAt: string
  processedAt: string | null
  claimedAt: string | null
  soulsSpent: number
  transactionId: string | null
  notes: string
}

export interface MonthlyColossus {
  id: string
  month: string
  name: string
  title: string
  lore: string
  maxHp: number
  damageDealt: number
  rewardSouls: number
  rewardXp: number
  defeatedAt: string | null
  claimedByCharacterIds: string[]
}

export interface ColossusContribution {
  id: string
  colossusId: string
  characterId: string
  sourceId: string
  sourceType: WorkoutLogSource
  volumeKg: number
  distanceKm: number
  sets: number
  damage: number
  createdAt: string
}

export type WeeklyChallengeMetric =
  | 'workouts'
  | 'sets'
  | 'recovery_logs'
  | 'nutrition_checkins'

export interface WeeklyChallenge {
  id: string
  title: string
  description: string
  metric: WeeklyChallengeMetric
  target: number
  unit: string
  rewardXp: number
  rewardSouls: number
  icon: 'swords' | 'flame' | 'moon' | 'apple'
}

export interface ChallengeClaim {
  id: string
  characterId: string
  weekKey: string
  challengeId: string
  claimedAt: string
}

export interface OnboardingDraft {
  step: number
  accountEmail: string
  characterName: string
  sprite: SpriteConfig
  tierId: ExperienceTierId | null
  classId: CharacterClassId | null
  trainerId: TrainerId | null
}

export interface WorldMeta {
  schemaVersion: number
  seededAt: string
  lastResetAt: string | null
}

export interface WorldData {
  meta: WorldMeta
  characters: Character[]
  classes: CharacterClass[]
  tiers: ExperienceTier[]
  trainers: Trainer[]
  exerciseCodex: Exercise[]
  workoutPrograms: WorkoutProgram[]
  workoutSubmissions: WorkoutSubmission[]
  pointTransactions: PointTransaction[]
  recoveryLogs: RecoveryLog[]
  workoutLogs: WorkoutLog[]
  personalRecords: PersonalRecord[]
  relics: Relic[]
  echoMessages: EchoMessage[]
  nutritionPlans: NutritionPlan[]
  nutritionCheckIns: NutritionCheckIn[]
  bodyWeightLogs: BodyWeightLog[]
  cosmeticItems: CosmeticItem[]
  rewards: Reward[]
  rewardRedemptions: RewardRedemption[]
  colossus: MonthlyColossus[]
  colossusContributions: ColossusContribution[]
  weeklyChallenges: WeeklyChallenge[]
  challengeClaims: ChallengeClaim[]
}

export interface WorldState extends WorldData {
  activeCharacterId: string | null
  role: Role
  screen: Screen
  onboarding: OnboardingDraft | null
}
