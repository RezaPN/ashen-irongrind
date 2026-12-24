# ASHEN — Repository Code Map & Manual Editing Guide

> A practical map for editing **ASHEN** (dark-fantasy client realm + neutral light Coach Console) without breaking the shared `WorldState`, ledger integrity, theme isolation, or demo data.

---

## 1. High-Level Architecture & Data Flow

### 1.1 Stack & Entry Points

| Layer | Location | Notes |
|---|---|---|
| App bootstrap | `src/main.tsx`, `src/App.tsx` | Mounts React, chooses Client vs Trainer workspace from `role`. |
| Styling | `src/index.css` | Tailwind v4 CSS-first theme (`@theme`) with custom `ash`, `bone`, `ember`, `gold`, `crimson`, `tide`, `hex` tokens, fonts, animation utilities, `.pixelated`. Tailwind is wired through `@tailwindcss/vite` in `vite.config.ts`. |
| HTML/fonts | `index.html`, `public/favicon.svg` | Title, favicon, Google Fonts (`Cinzel`, `Inter`, `JetBrains Mono`). |
| Domain types | `src/types/domain.ts` (re-exported by `src/types/index.ts`) | Every normalized entity + `WorldState` shape. |
| Data & seed | `src/data/catalog.ts`, `src/data/seed.ts`, `src/data/sprites.ts` | Static catalogs, sprite pixel maps, and `buildSeedWorld()` demo state. |
| Store & calculations | `src/store/*.ts` | Zustand store, Souls/approval helpers, HP/level/readiness, PR rules, rewards/relics/colossus/nutrition math, analytics, toasts. |
| Utilities | `src/utils/*.ts` | IDs, dates/week keys, URL validation, CSV export, Web Audio chimes. |
| Client UI | `src/components/client/**` | Bonfire Gate, 5-stage onboarding wizard, 11 client tabs, dark-fantasy shared client helpers. |
| Trainer UI | `src/components/trainer/**` | Light SaaS Coach Console shell + 8 tabs + light-only modals/helpers. |
| Shared UI | `src/components/shared/**` | `TopBar` (persistent Switch Role + Reset), `ResetDemoModal`, `ConfirmDialog`, `ToastHost`, `Sprite`. |
| Repo tooling | `scripts/notify-sound.mjs`, `.kilo/plugin/notify-sound.ts` | Optional developer notification chime plugin; not part of the ASHEN runtime. |

### 1.2 Single Source of Truth: `useWorldStore`

All application state lives in `src/store/worldStore.ts` (`useWorldStore`), created with Zustand + `persist`.

- Persistence key: **`ashen-world-state`** (`WORLD_STORAGE_KEY`) in browser `localStorage`.
- Persisted version: **`WORLD_SCHEMA_VERSION = 2`** (defined in `src/data/seed.ts`).
- The store contains all `WorldData` slices plus UI/session fields:
  - Entities: `meta`, `characters`, `classes`, `tiers`, `trainers`, `exerciseCodex`, `workoutPrograms`, `workoutSubmissions`, `pointTransactions`, `recoveryLogs`, `workoutLogs`, `personalRecords`, `relics`, `echoMessages`, `nutritionPlans`, `nutritionCheckIns`, `bodyWeightLogs`, `cosmeticItems`, `rewards`, `rewardRedemptions`, `colossus`, `colossusContributions`, `weeklyChallenges`, `challengeClaims`.
  - Session/UI: `activeCharacterId`, `role` (`'client' | 'coach'`), `screen` (`'gate' | 'onboarding' | 'client'`), `onboarding` draft.
- `partialize` persists only state fields (never actions).
- `merge: restorePersistedWorld(...)`:
  - Rejects payloads whose `meta.schemaVersion` is missing/mismatched or whose required array slices (`REQUIRED_ARRAY_KEYS`) are missing, falling back to a fresh `buildSeedWorld()`.
  - Sanitizes `activeCharacterId`, `screen`, `role`, and `onboarding`.
  - Backfills/normalizes `Exercise.baseSouls` (default `40`) and `Reward.stock` (`null` if absent) for older persisted data without a version bump.
- Actions are implemented inline in the store creator (around lines 628–2760) and listed in the `WorldActions` interface (around lines 304–391). They validate inputs, return `{ ok, error?, message?, duplicate? }`-style results, and mutate state immutably.
- `resetDemoData()` replaces the data with a fresh `buildSeedWorld()` and sets `meta.lastResetAt`; it also resets `role: 'client'`, `screen: 'gate'`, `activeCharacterId: null`.

### 1.3 Read/Write Flow

```
Client UI (components/client/**) ─┐
                                   ├─ useWorldStore(selector)  ──►  WorldState + persisted localStorage
Trainer UI (components/trainer/**) ┘          │
                                              ▼
                     useWorldStore.getState().<action>(...)
                                              │
                     pure calculators/helpers (src/store/souls.ts, progression.ts, prs.ts, rewards.ts, analytics.ts)
                                              │
                                   immutable set({ slice: nextValue })
```

- Components subscribe with narrow selectors, e.g. `useWorldStore((s) => s.workoutLogs)`; derive arrays with `useMemo`/filter in render. Do not return freshly-created arrays from selectors.
- Client tabs get the active character context from `src/components/client/shared/useActiveCharacter.ts` (resolves character + class + tier + trainer + `getLevelInfo` + accent).
- Client/trainer cross-sync is automatic because both render from the same store; e.g. `approveWorkoutSubmission` in Coach immediately updates the client’s Oath Contract, Souls ledger, HP-adjacent side effects, PR/relic state, and training feed.
- Separate non-persisted UI stores:
  - `src/store/toastStore.ts` (`useToastStore`, `pushToast`) is **not** persisted; rendered by `ToastHost` (dark for client, `theme="light"` in coach).
  - Client tab selection, battle drafts/timers, wizard field focus, program-builder draft, filters, and modals are local React state. Program Builder auto-saves draft changes to the world store after a 450 ms debounce.

### 1.4 Theme Isolation (Client vs Coach)

- `src/App.tsx` is the hard boundary:
  - `role === 'coach'` → `<div data-theme="light" className="coach-theme min-h-screen bg-[#f6f5f2] font-sans text-slate-900 ...">` containing `TopBar`, `CoachConsole`, and `<ToastHost theme="light" />`.
  - Otherwise → `<div data-theme="dark" className="min-h-screen bg-ash-950 text-bone-100">` with `TopBar`, client screen, and dark `ToastHost`.
- `src/index.css` defines dark-fantasy tokens (`ash-*`, `bone-*`, `ember-*`, `gold-*`, `crimson-*`, `tide-*`, `hex-*`) and `.font-display` (Cinzel). Light focus ring override: `[data-theme="light"] :focus-visible`.
- `TopBar` (`src/components/shared/TopBar.tsx`) switches style with `const light = role === 'coach'`: light brand uses `font-sans`, dark brand uses `.font-display`; Reset modal receives `theme={light ? 'light' : 'dark'}`.
- Light-aware shared primitives:
  - `ResetDemoModal` (`theme?: 'dark' | 'light'`, default dark)
  - `ToastHost` (`theme?: 'dark' | 'light'`, default dark)
  - `VideoEmbedPreview` (`theme?: 'dark' | 'light'`, default dark; Coach passes `theme="light"`)
- Coach-only light primitives: `src/components/trainer/shared/CoachModal.tsx`, `CoachConfirmDialog.tsx`.
- Coach components must stay on Tailwind `white / slate-* / teal-* / amber-* / rose-* / emerald-* / indigo-*` classes; do **not** introduce `ash-*`, `bone-*`, `ember-*`, `.font-display`, or dark inputs into `src/components/trainer/**`.

### 1.5 Feature Sync Loops Worth Knowing

- **Client → Coach:** completing Battle Mode adds a `WorkoutSubmission` (`pending`) + `WorkoutLog` (`awaiting_judgment`), plus PRs/XP/HP effects; Wandering Grind adds a `WorkoutLog` (`forged`) with `reviewStatus: 'pending'`; nutrition check-ins, recovery logs, redemptions, and purchases mutate shared slices immediately.
- **Coach → Client:** approvals/revisions update submissions, logs, ledger, characters, Colossus, relics, echoes; program builder updates `workoutPrograms` + `character.programId`; Codex manager updates `exerciseCodex` (client Watch Form Guide + Grind picker); nutrition plans/rewards update client Provisions/Shrine; redemption processing/claiming updates status seen by both roles.
- **Idempotency keys (never double grant):**
  - Approval ledger + submission guard: `workout-approval:<submissionId>`
  - Battle submit request: `battle:<characterId>:<requestId>`
  - Independent log request: `independent:<characterId>:<requestId>`
  - Nutrition check-in: `nutrition:<characterId>:<date>`
  - Cosmetic purchase: `cosmetic-purchase:<characterId>:<itemId>`
  - Reward redemption: `reward-redemption:<redemptionId>`
  - Weekly challenge: `weekly-challenge:<characterId>:<weekKey>:<challengeId>`
  - Colossus claim: `colossus-claim:<colossusId>:<characterId>`
  - Onboarding welcome: `onboarding:<characterId>`

---

## 2. Feature-to-File Map

### 2.1 Shared / Platform

| Feature | Files | Main functions / actions | Store slices |
|---|---|---|---|
| App shell & routing by role/screen | `src/App.tsx`, `src/main.tsx` | `App`, `role` / `screen` conditionals | `role`, `screen` |
| Top bar, Switch Role, global Reset trigger | `src/components/shared/TopBar.tsx` | `TopBar`, `switchRole`, `goToGate`, opens `ResetDemoModal` | `role`, `screen`, `activeCharacterId`, `characters` |
| Demo reset confirmation | `src/components/shared/ResetDemoModal.tsx`, `src/components/trainer/tabs/LedgerExportTab.tsx` | `ResetDemoModal`, `resetDemoData` | all `WorldData` slices + session fields |
| Dark confirm dialog (client/profile) | `src/components/shared/ConfirmDialog.tsx` | `ConfirmDialog` | — (local open state) |
| Light confirm dialog (coach) | `src/components/trainer/shared/CoachConfirmDialog.tsx` | `CoachConfirmDialog` | — |
| Light modal shell (coach) | `src/components/trainer/shared/CoachModal.tsx` | `CoachModal` | — |
| Toasts | `src/store/toastStore.ts`, `src/components/shared/ToastHost.tsx` | `useToastStore`, `pushToast`, `ToastHost` | — (ephemeral) |
| Pixel sprites & custom PNG | `src/components/shared/Sprite.tsx`, `src/data/sprites.ts` | `Sprite`, `SPRITE_PRESETS`, `getSpritePreset`, `DEFAULT_SPRITE_PRESET_ID` | `character.sprite` |
| Shared formatting/helpers | `src/components/client/dashboard/format.ts`, `src/components/trainer/shared/coachHelpers.ts`, `src/components/client/shared/*`, `src/components/client/shared/relicMeta.ts` | `formatSetSummary`, `getExerciseRamp`, `getClientVitality`, `getLogReviewStatus`, `useActiveCharacter`, `getSessionContractStatus`, `CosmeticSprite`, `VideoEmbedPreview`, `NumberStepper`, `EmberParticles` | derived reads |
| URL safety | `src/utils/video.ts` | `getSafeVideoLink` (YouTube watch/youtu.be/shorts/embed + external http(s)) | used by store & UI |
| Dates / IDs / CSV / sound | `src/utils/date.ts`, `src/utils/id.ts`, `src/utils/csv.ts`, `src/utils/sound.ts` | `toDateKey`, `getWeekKey`, `getMonthKey`, `createId`, `buildCsv`, `downloadCsv`, `primeAudio`, `playRestChime` | — |

### 2.2 Client Realm (`src/components/client/`)

| Feature | Exact files | Main functions / actions | Store slices |
|---|---|---|---|
| Bonfire Gate landing | `src/components/client/BonfireGate.tsx` | `BonfireGate`; CTAs call `startOnboarding`, `resumeOnboarding`, `startQuickDemo`, `enterCoachConsole` | `characters`, `classes`, `workoutPrograms`, `workoutSubmissions`, `pointTransactions`, `onboarding` |
| 5-stage Onboarding Wizard | `src/components/client/OnboardingWizard.tsx`, `src/components/client/onboarding/StageAccount.tsx`, `StageCharacter.tsx`, `StageTier.tsx`, `StageClass.tsx`, `StageTrainer.tsx`, `CharacterPreview.tsx` | `OnboardingWizard`, `STAGES`, `validateStage`, `updateOnboardingDraft`, `setOnboardingStep`, `completeOnboarding` (creates character + default nutrition plan + +100 Souls tx) | `onboarding`, `classes`, `tiers`, `trainers`, `characters`, `nutritionPlans`, `pointTransactions` |
| Client shell / 11 tabs | `src/components/client/ClientDashboard.tsx`, `src/components/client/tabs/types.ts`, `src/components/client/shared/useActiveCharacter.ts` | `ClientDashboard` (tab bar, character switcher), `TABS` local config | `activeCharacterId`, `characters`, `classes`, `cosmeticItems`, `selectCharacter`, `goToGate` |
| 1. The Sanctum | `src/components/client/tabs/SanctumTab.tsx` | `SanctumTab`; sprite upload/reset → `updateCharacterSprite`; challenge claims → `claimWeeklyChallenge`; links to other tabs | `characters`, `classes`, `tiers`, `trainers`, `pointTransactions`, `recoveryLogs`, `workoutSubmissions`, `workoutPrograms`, `workoutLogs`, `relics`, `echoMessages`, `cosmeticItems`, `weeklyChallenges`, `challengeClaims`, `nutritionCheckIns` |
| 2. Oath Contracts | `src/components/client/tabs/OathContractsTab.tsx`, `src/components/client/shared/sessionStatus.ts`, `src/components/client/dashboard/format.ts`, `src/components/client/shared/VideoEmbedPreview.tsx` | `OathContractsTab`, `getSessionContractStatus`, `getExerciseRamp`, inline Watch Form Guide iframe | `workoutPrograms`, `workoutSubmissions`, `exerciseCodex`, characters/trainers/classes |
| 3. Battle Mode | `src/components/client/tabs/BattleModeTab.tsx`, `src/components/client/shared/NumberStepper.tsx`, `src/utils/sound.ts`, `src/store/analytics.ts` | `BattleModeTab`, `BattleSession`, `BattleSetRow`, `buildBattleDraft`, `submitBattleWorkout`; prefill via `getPreviousExerciseSets`; timer presets 60/90/120 + Web Audio chime | `workoutSubmissions`, `workoutLogs`, `exerciseCodex`, `personalRecords`, `relics`, `characters`, `echoMessages`, `recoveryLogs` |
| 4. Wandering Grind | `src/components/client/tabs/WanderingGrindTab.tsx`, `src/store/souls.ts`, `src/store/rewards.ts`, `src/store/prs.ts` | `WanderingGrindTab`; `logIndependentWorkout` (idempotent per `requestId`); `getWorkoutAffinity`, `computeSubmissionSouls`, `detectNewPersonalRecords`, `addColossusContribution` | `exerciseCodex`, `classes`, `trainers`, `workoutLogs`, `personalRecords`, `pointTransactions`, `characters`, `colossus`, `colossusContributions`, `relics`, `echoMessages` |
| 5. Provisions | `src/components/client/tabs/ProvisionsTab.tsx`, `src/store/rewards.ts` | `ProvisionsTab`; `logNutritionCheckIn`; `computeNutritionAdherence` | `nutritionPlans`, `nutritionCheckIns`, `pointTransactions`, `characters`, `relics`, `echoMessages` |
| 6. Vessel Fatigue | `src/components/client/tabs/VesselFatigueTab.tsx`, `src/store/analytics.ts`, `src/store/progression.ts` | `VesselFatigueTab`, `BodySilhouette`, `RegionShape`; `getBodyRegionLoads`; `logRecovery`; `calculateReadinessScore`, `calculateRecoveryHpDelta`, `getOverworkedStatus` | `workoutLogs`, `exerciseCodex`, `recoveryLogs`, `characters`, `echoMessages`, `relics` |
| 7. Chronicles / Statistics | `src/components/client/tabs/ChroniclesTab.tsx`, `src/components/client/dashboard/SoulsLedgerCard.tsx`, `src/store/analytics.ts`, `src/store/prs.ts` | `ChroniclesTab` (Recharts radar/line/bar/pie), `getE1rmSeries`, `getWeeklyVolumeSeries`, `getMuscleDistribution`, `getConsistencyCalendar`, `getBodyWeightSeries`, `getWeightedExerciseOptions`, `logBodyWeight`, `SoulsLedgerCard` | `workoutLogs`, `exerciseCodex`, `bodyWeightLogs`, `nutritionCheckIns`, `pointTransactions`, `personalRecords`, `characters` |
| 8. Legends & Relics | `src/components/client/tabs/LegendsTab.tsx`, `src/store/prs.ts`, `src/store/rewards.ts`, `src/components/client/shared/relicMeta.ts` | `LegendsTab`, `getCurrentPr`, `PR_TYPE_LABELS`, `formatPersonalRecordValue`, `RELIC_CATEGORY_ICONS`, `RELIC_TIER_CLASSES` | `personalRecords`, `relics`, `workoutLogs` |
| 9. Shrine Merchant | `src/components/client/tabs/ShrineMerchantTab.tsx`, `src/components/client/shared/CosmeticSprite.tsx`, `src/store/rewards.ts` | `ShrineMerchantTab`; `purchaseCosmetic`, `equipCosmetic`, `unequipCosmetic`, `redeemReward`, `claimRewardRedemption`; `isCosmeticUnlocked`, `getDisplayTitle` | `pointTransactions`, `cosmeticItems`, `rewards`, `rewardRedemptions`, `trainers`, `characters` |
| 10. Monthly Colossus & Echoes | `src/components/client/tabs/ColossusTab.tsx`, `src/store/rewards.ts`, `src/data/catalog.ts` (`ECHO_TEMPLATES`) | `ColossusTab`; `claimColossusReward`; `calculateColossusDamage`, `addColossusContribution`, `resolveColossusForWorkout`, `createEcho` | `colossus`, `colossusContributions`, `echoMessages`, `characters`, `classes`, `cosmeticItems`, `pointTransactions` |
| 11. Profile Settings | `src/components/client/tabs/ProfileSettingsTab.tsx`, `src/components/shared/ConfirmDialog.tsx` | `ProfileSettingsTab`; `respecClass`, `changeTrainer` (both free/reversible, confirmed + toasted) | `characters`, `classes`, `trainers`, `echoMessages` |

### 2.3 Coach Console (`src/components/trainer/`)

Shell: `CoachConsole.tsx` owns the 8-tab nav (`CoachTabId` in `tabs/types.ts`), active tab, roster detail drawer id, and pending-review badge.

| Tab | Exact files | Main functions / actions | Store slices |
|---|---|---|---|
| 1. Overview & Alerts | `tabs/OverviewTab.tsx`, `shared/coachHelpers.ts` | `OverviewTab` (KPIs, Quick Action Queue, Recent Training Feed); `processRewardRedemption`; `getClientVitality`, `getLogReviewStatus`, `getWorkSummary` | `characters`, `classes`, `workoutSubmissions`, `workoutLogs`, `recoveryLogs`, `rewards`, `rewardRedemptions` |
| 2. Client Roster | `tabs/ClientRosterTab.tsx`, `shared/coachHelpers.ts` | `ClientRosterTab`, `ClientDetailDrawer`; search/filter; quick switch via `selectCharacter`; `getComplianceSummary`, `getClientVitality` | `characters`, `classes`, `tiers`, `trainers`, `recoveryLogs`, `nutritionCheckIns`, `workoutSubmissions`, `workoutLogs` |
| 3. Submission Review Queue | `tabs/ReviewQueueTab.tsx`, `shared/coachHelpers.ts`, `client/shared/VideoEmbedPreview.tsx` | `ReviewQueueTab`, `ReviewItemCard`, `buildQueueItems`; `approveWorkoutSubmission`, `requestSubmissionRevision`, `reviewIndependentWorkout`; status/type filters, inline evidence preview, warm-up completion, PR badges, idempotency verification | `workoutSubmissions`, `workoutLogs`, `personalRecords`, `characters`, `pointTransactions`, `relics`, `colossus`, `colossusContributions`, `echoMessages` |
| 4. Program Builder | `tabs/ProgramBuilderTab.tsx` | `ProgramBuilderTab`, `ProgramBuilder` helpers (`draftFromProgram`, `applyProgressiveRamp`, `getRampPreview`, `draftToSaveInput`); `saveWorkoutProgram` (debounced live save + Save Now); Codex-only picker | `workoutPrograms`, `characters`, `exerciseCodex` |
| 5. Exercise Codex Manager | `tabs/CodexManagerTab.tsx`, `shared/CoachModal.tsx` | `CodexManagerTab`, `CodexFormModal`; `saveExerciseCodexItem` (duplicate detection, URL validation, preview, attributes, baseSouls) | `exerciseCodex`, `classes` |
| 6. Nutrition Plans | `tabs/NutritionPlansTab.tsx`, `shared/coachHelpers.ts` | `NutritionPlansTab`, `NutritionForm`; `saveNutritionPlan`; adherence summary + check-in history | `characters`, `classes`, `nutritionPlans`, `nutritionCheckIns` |
| 7. Rewards & Redemptions | `tabs/RewardsTab.tsx`, `shared/CoachModal.tsx`, `shared/CoachConfirmDialog.tsx` | `RewardsTab`, `RewardFormModal`; `saveReward`, `processRewardRedemption`, `markRedemptionClaimed`; status filter PENDING/PROCESSED/CLAIMED with confirmation dialogs | `rewards`, `rewardRedemptions`, `characters`, `trainers` |
| 8. Ledger & Data Export | `tabs/LedgerExportTab.tsx`, `utils/csv.ts`, `components/shared/ResetDemoModal.tsx` | `LedgerExportTab`; filters (`client`, `type`, date from/to, search); `exportLedgerCsv`, `exportWorkoutsCsv`, `exportRosterCsv`; reset trigger | `pointTransactions`, `characters`, `classes`, `tiers`, `trainers`, `workoutLogs`, `workoutSubmissions`, `nutritionCheckIns`, `recoveryLogs`, `personalRecords` |
| Export CSV | `src/components/trainer/tabs/LedgerExportTab.tsx`, `src/utils/csv.ts` | `escapeCsvValue`, `buildCsv` (UTF-8 BOM + CRLF), `downloadCsv`, `csvDateStamp`; filenames `ashen-ledger-YYYYMMDD.csv`, `ashen-workouts-YYYYMMDD.csv`, `ashen-roster-YYYYMMDD.csv` | read-only projections |
| Reset Demo Data | `src/store/worldStore.ts` (`resetDemoData`), `src/components/shared/ResetDemoModal.tsx`, `src/components/shared/TopBar.tsx`, `src/components/trainer/tabs/LedgerExportTab.tsx` | Confirmation modal reused with `theme="light"` in Coach; rebuilds from `buildSeedWorld()` | resets all `WorldData` + session (`role: client`, `screen: gate`) |

---

## 3. Core Logic & Formulas

### 3.1 Souls Economy — `src/store/souls.ts`

- **Souls balance (single source):** `calculateSouls(transactions, characterId)` sums `pointTransactions.amount` for that character; `selectCharacterSouls` wraps it. UI never computes balance ad hoc.
- **Class affinity:** `getWorkoutAffinity(classId, workoutType, classes)`
  - Primary: character class `affinity.workoutType === workoutType` → `1 + affinity.bonusPercent / 100` (catalog classes use `+25%` → `1.25x`).
  - Cross-class: workout type matches another class’s primary `affinity.workoutType` → `CROSS_CLASS_AFFINITY_MULTIPLIER` = `0.8x`.
  - Neutral: everything else (`mobility`, `hybrid`, unmatched) → `1.00x`.
- **Approval formula:** `computeSubmissionSouls(submission, character, classes, trainers, bonusSouls)`
  ```
  base = round(submission.baseSouls)
  affinityMultiplier = 1.25 primary | 1.00 neutral | 0.80 cross-class
  trainerPercent = trainer.soulsBonusPercent if assigned trainer is not Lone Wanderer
                   and trainer.specialty === submission.workoutType, else 0
  approvedMultiplier = 1 + trainerPercent / 100       // catalog trainers: +10% → 1.10
  total = max(0, round(base * affinityMultiplier * approvedMultiplier) + round(bonusSouls))
  ```
- **Effort-based base (independent / Wandering Grind):** `calculateEffortBaseSouls(effort)`
  `raw = 18 + totalSets*6 + totalVolumeKg*0.015 + totalDistanceKm*10 + durationMinutes*0.25`, min 20, rounded.
  For each selected exercise: `effortBase = max(codex.baseSouls > 0 ? baseSouls : 35, calculateEffortBaseSouls(exerciseSummary))`, `reducedBase = max(10, round(effortBase * WANDERING_GRIND_SOULS_RATE))` with `WANDERING_GRIND_SOULS_RATE = 0.6` (60%). Per-exercise Souls then go through `computeSubmissionSouls` with that exercise’s `workoutType`.
- **Immutable ledger:** `appendLedgerTransaction(transactions, input)` creates TX entries with `id: TX-…`, `characterId`, `amount`, `type`, `description`, `sourceType`, `sourceId`, `idempotencyKey`, `createdAt`, `balanceAfter` (computed from character’s existing transactions), `approvedBy`, `reason`, `metadata`.
- **Idempotent approval core:** `applyWorkoutApproval(worldSlice, input)`
  - Key: `createApprovalIdempotencyKey(submissionId)` → `workout-approval:<submissionId>`.
  - If submission already approved or a transaction with that key exists → `already_approved` with `soulsAwarded: 0`, no mutation.
  - Only `pending` submissions can approve; empty feedback / missing trainer invalid.
  - On success: appends `workout_approval` TX, sets submission `approved` + `trainerFeedback` + `approvedSouls` + `reviewTransactionId`, adds approval XP to `character.xp`.
- **Store wrapper side effects:** `approveWorkoutSubmission` in `worldStore.ts` calls `applyWorkoutApproval`, then marks linked `WorkoutLog` `verified`, grants mapped attribute gains (`getAttributeGainsForExercises`), adds Colossus contribution, level-up echo, relic unlocks, and echoes. Repeat approval exits early because `applyWorkoutApproval` returns `already_approved`.

### 3.2 XP & Leveling — `src/store/souls.ts`, `src/store/progression.ts`, `src/store/worldStore.ts`

- **Approval XP:** `calculateSubmissionXp(baseSouls) = max(10, round(baseSouls * 0.5))` (based on base, not affinity; cross-class never reduces XP).
- **Other XP sources:**
  - Wandering Grind: sum `calculateSubmissionXp(effortBase)` per exercise (full XP, no 60% cut) + `50` per new PR; attributes increase immediately from Codex mapping.
  - Battle Mode submission: `50` XP per PR detected at submit; approval XP later via `applyWorkoutApproval`.
  - Recovery log: `+20` XP for first log per character per date (`logRecovery`).
  - Nutrition check-in: compliant `>=75%` → `25` XP / `10` Souls; high `>=90%` → `40` XP / `15` Souls; below 75% saves the check-in with no reward (`logNutritionCheckIn`).
  - Weekly challenge claim: `challenge.rewardXp` + `challenge.rewardSouls`.
  - Colossus spoils claim: `colossus.rewardXp` + `colossus.rewardSouls`.
- **Level thresholds:** `xpRequiredForLevel(level) = round(250 * (level - 1) * level / 2)` (L2 250, L3 750, L4 1500, L5 2500, L6 3750…). `getLevelInfo(xp)` returns level, progress, XP to next, default title.
- **Default titles:** `LEVEL_TITLES` in `progression.ts` (e.g. L1 The Awakened, L2 Ashwalker, L3 Ember Adept, L4 Forged Soul, L5 Keeper of the Flame, L6 Ashen Champion). Equipment title overrides via `getDisplayTitle` in `rewards.ts`. Cosmetic items unlock via `unlockLevel` (`isCosmeticUnlocked`).

### 3.3 HP / Vitality, Readiness & Overworked Warnings — `src/store/progression.ts`

- **Capacity:** `getTierHpMax()` / `TIERS[*].hpMax`: Beginner 100, Intermediate 120, Veteran 150, Athlete 180.
- **Training cost:** `calculateTrainingHpCost(load)`
  `round(totalSets*1.4 + totalVolumeKg/650 + totalDistanceKm*1.1 + durationMinutes*0.04)`, clamped `3..60`. Applied on Battle submit (`submitBattleWorkout`) and independent logs (`logIndependentWorkout`) via `applyHpDelta(hp, -cost)`.
- **Recovery HP delta:** `calculateRecoveryHpDelta(input)`
  - base `round(5 + readinessScore * 0.15)`, `+8` if rest day.
  - `-10` sleep hours `<5.5`; `-3` sleep `<7`; `-6` sleep quality `<=3`; `-8` soreness `>=8`; `-8` fatigue `>=8`; `-10` if pain notes non-empty.
- **Readiness 0–100:** `calculateReadinessScore(input)` weighted:
  - sleep hours (capped at 8h) `0.20`; sleep quality `0.20` (falls back to sleep-hours score); energy `0.15`; fatigue inverse `0.15` (falls back to energy); soreness inverse `0.18`; stress inverse `0.12`.
  - 10-point scales normalized via `normalizeTenPoint`.
- **Overworked status:** `getOverworkedStatus(character, recoveryLogs)` examines latest recovery log + HP percentage and sums points:
  - HP `<=35%` +3 (critical low) / `<=60%` +1; pain notes +3; soreness `>=8` +2; fatigue `>=8` +2; sleep `<5.5h` or quality `<=3` +2; extra +1 if soreness/fatigue `>=8`; readiness `<35` +2 / `<45` +1.
  - `score === 0` → `none` (“Vessel steady”); `1–3` → `caution` (“Overworked Caution”); `>=4` → `critical` (“Critical Overworked Warning”, advises rest/deload and never training through pain).
  - Rendered in Sanctum, Battle Mode, Vessel Fatigue, and Coach via `getClientVitality` (`Fresh / Caution / Critical`).
  - `hasOverworkedWarning(log)` is a simpler boolean helper (readiness <45, soreness/stress/fatigue >=8, sleepQuality <=3, sleepHours <5.5, or pain notes).

### 3.4 PR Detection — `src/store/prs.ts`

- **Epley e1RM:** `calculateEpleyOneRm(weightKg, reps) = round(weightKg * (1 + reps / 30) * 10) / 10`, applied to completed working sets with `EPLEY_MIN_REPS = 1` … `EPLEY_MAX_REPS = 12`. Warm-up sets excluded; if no working sets exist, completed sets are used.
- **Candidate types:** `buildPrCandidatesForLog(log, codex)` produces per exercise:
  - `max_weight` (heaviest working set), `e1rm` (best Epley), `volume` (sum `weight × reps` in the log for that exercise), `distance` (sum `distanceKm`), `pace` (seconds per km = round(totalDurationMin / totalDistanceKm × 60); lower is better).
- **New PRs:** `detectNewPersonalRecords(log, existingRecords, codex)` compares each candidate against `getCurrentPr(...)`; if better (higher, or lower for pace), appends a `PersonalRecord` with `previousValue`, `achievedAt = log.performedAt`, `sourceId = log.id`, `sourceType`. Each PR grants `50` XP at log time in store actions; seeded history PRs are generated by replaying `workoutLogs` chronologically.
- PR badges in Coach Review use `personalRecords.filter(r => r.sourceId === item.log.id)`.

### 3.5 Warm-up Ramps & Rest — Seed, Program Builder, Client

- **Seed programs:** sets are enriched by `attachRestSeconds()` / `inferRestSeconds()` in `src/data/seed.ts`: warm-up `75s`, top set `240s`, back-off `180s`, strength working `150s`, hypertrophy `75s`, endurance `60s`, mobility `30s`.
- **Canonical Deadlift ramp:** Kael’s `sess-iron-deadlift` in `seed.ts` has sets `90×5`, `100×3`, `120×2` (`isWarmup: true`) and `140×5` top set, plus back-offs; notes carry `90 → 100 → 120 → 140 kg`. `getExerciseRamp()` in `src/components/client/dashboard/format.ts` extracts warm-ups + first working set for bars/summary.
- **Program Builder auto ramp:** `applyProgressiveRamp()` in `src/components/trainer/tabs/ProgramBuilderTab.tsx`:
  - top weight = first working set weight, else `140` for `ex-deadlift` and `100` otherwise.
  - warm-up weights = `roundToHalfStep(top * [0.64, 0.71, 0.86])` → for 140 kg = `90, 100, 120`; labels `Warm-up 1..3`, reps `5/3/2`, rest `75s`; first working set becomes/keeps `Top Set` with rest `240s` (or existing meaningful label/rest). Preview chip shows e.g. `Ramp 90 → 100 → 120 → 140 kg`.
  - Default rest in store normalization: `defaultSetRestSeconds()` in `worldStore.ts`.
- **Battle Mode:** `buildBattleDraft()` in `BattleModeTab.tsx` prefills each set from `getPreviousExerciseSets()` (`src/store/analytics.ts`), marks ramp sets (`isRamp`: warm-up sets + first working set) as the interactive checklist, and preloads the Bonfire timer with the first working set’s recommended rest.

### 3.6 Relics, Cosmetics, Nutrition, Colossus, Challenges — `src/store/rewards.ts`

- **Relic evaluation:** `evaluateRelics(slice, characterId, now)` checks `RELIC_DEFINITIONS` in `catalog.ts`:
  - `relic-strength`: any PR; `relic-consistency`: ≥5 training logs (not needs_revision); `relic-volume`: cumulative `totalVolumeKg >= 10,000`; `relic-recovery`: ≥3 recovery logs; `relic-nutrition`: ≥4 compliant check-ins; `relic-colossus`: contributed to a defeated Colossus.
- **Attribute gains:** `getAttributeGainsForExercises()` adds `+1` per Codex-mapped attribute per exercise; `applyAttributeGains()` caps at 99. Independent logs apply immediately; assigned submissions apply on approval.
- **Nutrition adherence:** `computeNutritionAdherence(plan, actual)`
  - Components: calorie closeness `1 - |a-t|/t` ×1.2; protein floor `min(1, a/t)` ×1.3; carbs closeness ×1.0; fat closeness ×1.0; water floor ×1.0. Weighted sum ÷ 5.5 → 0–100 rounded. Compliant threshold `>=75` in `logNutritionCheckIn`.
- **Weekly challenges:** `WEEKLY_CHALLENGES` in `catalog.ts` (3 sessions / 45 sets / 3 recovery logs / 4 nutrition check-ins) using `getChallengeMetricValue(metric, data, characterId, weekKey)` from `utils/date.ts` (`getWeekKey` = Monday-start date key). Claims stored in `challengeClaims`.
- **Colossus damage:** `calculateColossusDamage(log) = max(1, round(volumeKg*0.08 + distanceKm*30 + totalSets*6))`; `addColossusContribution()` resolves month (`resolveColossusForWorkout`), dedupes by `(colossusId, characterId, sourceId)`, caps damage at `maxHp`, sets `defeatedAt` on defeat, and emits/echoes via callers. Independent logs contribute immediately; assigned logs contribute when verified on approval.
- **Echo messages:** `createEcho(tone, characterId, seed, createdAt)` picks from `ECHO_TEMPLATES` in `catalog.ts`; tones `pr | milestone | recovery | nutrition | colossus | oath | warning`.
- **Cosmetics:** `isCosmeticUnlocked`, `getCosmeticLockReason`, `getEquippedCosmetic`, `getDisplayTitle`; `CosmeticSprite` in `components/client/shared/CosmeticSprite.tsx` renders robe frame/glow, gear badge icon, effect color + ember particles.

### 3.7 Analytics, Charts & Body Fatigue Mapping — `src/store/analytics.ts`

- `summarizeSets()` / `summarizeExercises()`: completed sets; prefers non-warm-up working sets (falls back to all completed) for sets, volume (`weight × reps`), distance, duration.
- `getPreviousExerciseSets()`: newest non-revision log containing that exercise → sets sorted by `setIndex` (used for Battle prefill and Grind defaults).
- `getE1rmSeries()`: chronological best Epley per log for selected weighted exercise.
- `getWeeklyVolumeSeries()`: last N Monday-start weeks with volume/sets/distance.
- `getMuscleDistribution()`: load per primary muscle (`volume + distance*120 + duration*2 + sets*15`) and 25% of that load to secondary muscles; top 6.
- `getBodyWeightSeries()`: raw weight + 3-point moving average.
- `getConsistencyCalendar()`: range `7d | 30d | 90d | all`; per-day load = `sets + volumeKg/500 + distanceKm*2`; heat levels 1–4 thresholds 4 / 10 / 20.
- `getBodyRegionLoads()` (Vessel Fatigue): looks at logs in last 72h (`now - 3 days`, excluding `needs_revision`); per exercise load = `volumeKg + distanceKm*100 + durationMinutes*6 + totalSets*20`; primary muscle 100%, secondary 45%; mapped through `MUSCLE_TO_REGIONS` into 9 regions (`shoulders`, `chest`, `arms`, `core`, `back`, `glutes`, `quads`, `hamstrings`, `calves`). UI colors: load 0 → grey Fresh; `< 66%` of max region load → orange Recently trained; `>= 66%` → red High fatigue. `BODY_REGION_INFO` supplies labels/muscles/view.

---

## 4. Manual Editing Cookbook (“If I want to change X, edit Y”)

### 4.1 Souls multipliers / economy
1. Class primary bonus: edit `CLASSES[*].affinity.bonusPercent` in `src/data/catalog.ts`.
2. Cross-class multiplier: `CROSS_CLASS_AFFINITY_MULTIPLIER` in `src/store/souls.ts`.
3. Trainer bonus: `TRAINERS[*].soulsBonusPercent` in `catalog.ts` (matching specialty only; Lone Wanderer never gets bonus).
4. Independent cut: `WANDERING_GRIND_SOULS_RATE` in `souls.ts`; effort formula in `calculateEffortBaseSouls`; per-exercise floor in `logIndependentWorkout` (`worldStore.ts`) and `WanderingGrindTab.tsx` preview.
5. Flat approval bonus / metadata: `computeSubmissionSouls` in `souls.ts`. Keep `SoulsBreakdown` shape or update all consumers (`worldStore.ts`, `ReviewQueueTab`, ledger metadata).
6. Seed amounts: `buildLedger()` in `seed.ts` (Kael squat approval uses computed breakdown; other historical entries are hardcoded). Consider bumping `WORLD_SCHEMA_VERSION` or clicking Reset Demo Data.

### 4.2 Add / edit a Codex exercise
- **Runtime (no code):** Coach Console → **Exercise Codex Manager** → `+ Add Custom Exercise`; saved via `saveExerciseCodexItem` into `exerciseCodex` (duplicate name/lore check, URL validation, attribute mapping, `baseSouls`). Immediately visible in Watch Form Guide + Grind picker.
- **In seed/catalog:** add to `CODEX_BASE` in `src/data/catalog.ts`, plus entries in `LORE_NAMES` and `EXERCISE_BASE_SOULS`; set `category`, `primaryMuscle`, `secondaryMuscles`, `pattern`, `attributes`, `workoutType` (also drives class affinity), `difficulty`, `description`, optional `videoUrl`, `isCustom: false`. If new id is referenced by programs/tests, update `seed.ts`.

### 4.3 Add a new class or tier
- **New class:** extend `CharacterClassId` union in `src/types/domain.ts`; add an entry to `CLASSES` in `catalog.ts` (`id`, `oathTitle`, `focus`, `focusLabel`, `spritePresetId`, `accent`, `affinity`, `startingAttributes`, `recommendedTrainerId`, `icon`). If new icon key, extend `CharacterClass['icon']` and icon maps in `StageClass.tsx` / `ProfileSettingsTab.tsx`. Assign a trainer’s `recommendedClasses` if desired. Existing characters/programs keep working; new class appears in onboarding/profile/roster.
- **New tier:** extend `ExperienceTierId` union; add entry to `TIERS` (`hpMax`, `sessionsPerWeek`, `perks`, `icon`, etc.); add its `hpMax` case to `getTierHpMax()` in `progression.ts`; if adding an icon key, extend `ExperienceTier['icon']` and `TIER_ICONS` in `StageTier.tsx`.

### 4.4 Tweak HP / Overworked thresholds
- Training cost, recovery restore, readiness weights, and overworked scoring all live in `src/store/progression.ts` (`calculateTrainingHpCost`, `calculateRecoveryHpDelta`, `calculateReadinessScore`, `getOverworkedStatus`, `hasOverworkedWarning`).
- Tier HP capacity: `getTierHpMax` and `TIERS[*].hpMax`.
- UI warnings automatically read `getOverworkedStatus` (Sanctum, Battle, Fatigue, Coach `getClientVitality`). Critical/caution copy is in `getOverworkedStatus`.

### 4.5 Change PR rules / Epley
- `EPLEY_MIN_REPS` / `EPLEY_MAX_REPS`, `calculateEpleyOneRm`, `buildPrCandidatesForLog`, `detectNewPersonalRecords` in `src/store/prs.ts`.
- Record display labels: `PR_TYPE_LABELS`, `formatPace`, `formatPersonalRecordValue`; record types union in `src/types/domain.ts` (`PersonalRecordType`).
- Relic conditions tied to PRs/counts: `evaluateRelics()` in `src/store/rewards.ts`.
- To regenerate seed PRs after changing rules, re-run/reset demo data (`buildSeedWorld` replays logs through `detectNewPersonalRecords`).

### 4.6 Warm-up ramps & rest
- **Seed defaults:** `inferRestSeconds` / `attachRestSeconds` in `seed.ts`; Kael’s Deadlift ramp sets are inside `prog-iron-covenant` → `sess-iron-deadlift` in `seed.ts`.
- **Builder auto ramp:** constants `[0.64, 0.71, 0.86]`, reps `['5','3','2']`, rounding function `roundToHalfStep`, top-weight fallback (`140` deadlift / `100` otherwise) in `applyProgressiveRamp()` in `ProgramBuilderTab.tsx`; labels/rest in same function & `defaultRestSeconds`.
- **Store-save rest fallback:** `defaultSetRestSeconds()` in `worldStore.ts`.
- **Client display/Battle:** `getExerciseRamp()` in `client/dashboard/format.ts`; Battle `buildBattleDraft()` / `findDefaultRest()` / `BattleSetRow` in `BattleModeTab.tsx`.

### 4.7 Change colors, fonts, or theme
- Dark realm tokens, fonts, shadows, animations: `src/index.css` `@theme` block and utility classes. Changing `--color-ember-*` / `--color-ash-*` / `--color-bone-*` etc. restyles the client globally.
- Class/trainer/cosmetic accent colors: `accent` fields in `src/data/catalog.ts`.
- Client vs Coach wrapper and theme attribute: `src/App.tsx` (`data-theme`, `bg-[#f6f5f2]`, `coach-theme`, `colorScheme`).
- Coach palette is intentionally Tailwind `slate/teal/white/amber/rose/emerald/indigo`; light modals in `trainer/shared/*`, `ResetDemoModal`, `ToastHost`, `VideoEmbedPreview`.
- Brand typography in `TopBar.tsx` (dark `font-display`, light `font-sans`). Never add `.font-display`/dark tokens inside `src/components/trainer/**`.

### 4.8 Change seed data
- Static catalogs: `src/data/catalog.ts` (`CLASSES`, `TIERS`, `TRAINERS`, `EXERCISE_CODEX`, `RELIC_DEFINITIONS`, `COSMETIC_ITEMS`, `WEEKLY_CHALLENGES`, `REWARD_CATALOG`, `ECHO_TEMPLATES`).
- Demo world: `buildSeedWorld(referenceDate)` in `src/data/seed.ts` — programs, Kael/Sera/Ren characters, submissions, ledger, recovery logs, generated `workoutLogs`/PRs, nutrition plans/check-ins, weights, rewards/redemptions, Colossus, relics, echoes. Dates are relative to `referenceDate` (`daysAgo` helpers).
- After changing persisted shapes or wanting existing browsers to reset, bump `WORLD_SCHEMA_VERSION` in `seed.ts`; otherwise users can use **Reset Demo Data**.
- Sprite presets/pixel maps: `src/data/sprites.ts`.

### 4.9 Change onboarding
- Stage flow/validation copy: `STAGES` and `validateStage()` in `OnboardingWizard.tsx`.
- Per-stage UI: `onboarding/StageAccount.tsx`, `StageCharacter.tsx` (PNG upload ≤1 MB, `image-rendering: pixelated`, preset cards), `StageTier.tsx`, `StageClass.tsx`, `StageTrainer.tsx` (dynamic `RECOMMENDED FOR [CLASS]`, Lone Wanderer), `CharacterPreview.tsx`.
- Character creation fields, default nutrition plan, welcome `+100 Souls` tx: `completeOnboarding` in `worldStore.ts`.

### 4.10 Change Coach Console tabs / modals
- Add/rename/reorder tabs: `src/components/trainer/tabs/types.ts` (`CoachTabId`) + `TABS` array and conditional render in `CoachConsole.tsx`.
- Light modal forms: compose `CoachModal` + inputs `border-slate-300 bg-white text-slate-800 focus:border-teal-600`; confirmations use `CoachConfirmDialog`.
- Codex form fields/validation: `CodexManagerTab.tsx` UI + `saveExerciseCodexItem` in `worldStore.ts`.
- Nutrition target form/history: `NutritionPlansTab.tsx` + `saveNutritionPlan`.
- Rewards/redemption lifecycle: `RewardsTab.tsx` + `saveReward`, `processRewardRedemption`, `markRedemptionClaimed`, and client `redeemReward`/`claimRewardRedemption`.
- Ledger filters/CSV columns: `LedgerExportTab.tsx` (`exportLedgerCsv`, `exportWorkoutsCsv`, `exportRosterCsv`) + `src/utils/csv.ts`.

### 4.11 Add a new store slice or action
1. Add types in `src/types/domain.ts` and include the new array/field in `WorldData`.
2. Add initial seed data in `buildSeedWorld()` (`src/data/seed.ts`); bump `WORLD_SCHEMA_VERSION` if shape is breaking.
3. Add action input/result types and action signature to `WorldActions`, implement in `useWorldStore` creator (`src/store/worldStore.ts`).
4. Add the slice key to `REQUIRED_ARRAY_KEYS` and `partialize` in `worldStore.ts`; normalize in `restorePersistedWorld` if backfilling old data.
5. Wire UI with narrow selectors; keep Souls ledger writes through `appendLedgerTransaction` and gameplay grants idempotent.
6. Run typecheck/build and test both roles + reload persistence.

### 4.12 Change nutrition / rewards / cosmetics / Colossus
- Nutrition adherence weights & threshold: `computeNutritionAdherence` in `rewards.ts`; reward logic (`25/10`, `40/15`, compliant `75/90`) in `logNutritionCheckIn` in `worldStore.ts`.
- Reward catalog/stock: `REWARD_CATALOG` in `catalog.ts`; store actions above; UI `RewardsTab.tsx` + client `ShrineMerchantTab.tsx`.
- Cosmetics catalog & visuals: `COSMETIC_ITEMS` in `catalog.ts`, purchase/equip logic in `worldStore.ts`, renderer `CosmeticSprite.tsx`.
- Colossus HP/damage/rewards: seed `MonthlyColossus` in `seed.ts`, `calculateColossusDamage`/`addColossusContribution` in `rewards.ts`, claim action in `worldStore.ts`, UI `ColossusTab.tsx`.
- Weekly challenges: `WEEKLY_CHALLENGES` in `catalog.ts` + `getChallengeMetricValue` in `rewards.ts`.

### 4.13 Change CSV exports
- Escaping/download: `src/utils/csv.ts` (UTF-8 BOM `\uFEFF`, `\r\n`, quote escaping).
- Columns/rows and filenames: `exportLedgerCsv`, `exportWorkoutsCsv`, `exportRosterCsv` in `LedgerExportTab.tsx`. Ledger export reflects active filters; workouts/roster export all current store data.

---

## 5. Gotchas & Safe Checks

### 5.1 Persistence & Schema
- `localStorage` contains `{ state, version }` under `ashen-world-state`; direct edits to seed shape without bumping `WORLD_SCHEMA_VERSION` may leave old browsers with stale entities (normalizers only cover `Exercise.baseSouls` and `Reward.stock`).
- Adding a new `WorldData` array requires updating **all three**: `WorldData` type, `REQUIRED_ARRAY_KEYS`, and `partialize` in `worldStore.ts`; otherwise hydration/validation may discard state or lose the slice on reload.
- `restorePersistedWorld` falls back to a fresh seed on version mismatch/corrupt shape — this wipes user-created characters/programs. Test migration before bumping version.
- Custom PNG sprites are stored as PNG data URLs in localStorage; UI limits files to 1 MB and data URLs to 1.5M chars. Keep size checks intact.
- Onboarding passphrase is intentionally **not** persisted; only `accountEmail` is stored on the draft/character.
- Filter/search/modal/tab/battle-timer/local draft state is not persisted; Program Builder auto-save is debounced 450 ms (use **Save Now** to force flush).

### 5.2 Data Integrity & Guardrails (from `AGENTS.md`)
- **Single source of truth:** both roles must read/mutate `useWorldStore`; never create isolated client/trainer mock copies.
- **Immutable ledger:** Souls balance is derived only from `pointTransactions` (`calculateSouls`/`selectCharacterSouls`); every entry needs unique `TX-…` ID, timestamp, type, amount, source, reference, `balanceAfter`, idempotency key. Never overwrite history; manual adjustments require a reason.
- **Idempotent approval:** never grant double Souls, XP, attributes, PRs, or Colossus damage on repeated approve/review; keep `workout-approval:<submissionId>` and request IDs intact.
- **No free-text exercises:** all exercise selection comes from `exerciseCodex` (Battle from assigned session, Grind picker, Program Builder picker, Coach Codex manager). Do not add free-text exercise name inputs.
- **Economy separation:** XP is earned only (workouts, consistency, nutrition, milestones, recovery, PRs, challenges); Souls cannot buy XP/levels. Cross-class work may reduce Souls (`0.80x`) but never XP, attributes, or PR recognition.
- **HP/overworked safety:** never recommend training through pain/injury; warnings must suggest rest/deload. Rest days/recovery logs restore HP; streaks/Souls/XP are never auto-wiped/subtracted for missed days.
- **URL & media safety:** validate external/YouTube URLs with `getSafeVideoLink` before links/embeds; validate image uploads/sizes; embeds use `youtube-nocookie.com/embed/<id>`.
- **CSV only:** exports are real UTF-8 CSV with BOM; do not label them `.xlsx` without an XLSX library.
- **Theme isolation:** no dark-fantasy tokens/fonts/dark form controls in `src/components/trainer/**`; use light theme-aware shared modals/toasts/previews.

### 5.3 Verification Checklist
Run from repo root:

```bash
npx tsc --noEmit
tsc -p tsconfig.app.json --noEmit
npm run build
```

> The root `tsconfig.json` uses project references (`tsc -b` is used by `npm run build`); running the app-config check as well ensures `src/**` is genuinely typechecked.

Optional lint (currently reports only non-blocking React purity/set-state-in-effect warnings):

```bash
npx oxlint
```

Manual smoke checks after edits:
1. **Persistence:** changes survive reload; inspect `localStorage['ashen-world-state']` (`version === 2`, slices present).
2. **Client ↔ Coach sync:** Switch Role reflects changes immediately (e.g., approve in Review Queue → client Oath Contract + Souls/ledger update; edit Codex video → client Watch Form Guide; edit nutrition/reward → Provisions/Shrine; create program → client Oath Contracts).
3. **Idempotency:** approve/verify same submission twice → `already_approved`, 0 Souls/XP added; repeat independent request/claim → duplicate.
4. **Reset Demo Data:** TopBar or Ledger tab → light/dark `ResetDemoModal` → confirm returns to Bonfire Gate with seeded 3 demo clients, 1 pending contract, 1 pending grind review, 1 pending redemption.
5. **Theme isolation:** Coach Console renders on `data-theme="light"` with no `.font-display` elements; no `ash-*`/`bone-*`/`ember-*` classes introduced into trainer components.
6. **CSV downloads:** Ledger (filtered rows), Workouts, Roster download with `ashen-*-YYYYMMDD.csv`, UTF-8 BOM, headers, and row counts.
7. **Onboarding & sprite UX:** 5 stages, card selections (no bare selects for tier/class/trainer), PNG upload validation, `image-rendering: pixelated`, dynamic `RECOMMENDED FOR [CLASS]`, Lone Wanderer option.
