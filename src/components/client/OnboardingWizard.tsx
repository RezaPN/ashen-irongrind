import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Flame, TriangleAlert } from 'lucide-react'
import type { OnboardingDraft } from '../../types'
import { useWorldStore } from '../../store/worldStore'
import { CharacterPreview } from './onboarding/CharacterPreview'
import { StageAccount } from './onboarding/StageAccount'
import { StageCharacter } from './onboarding/StageCharacter'
import { StageClass } from './onboarding/StageClass'
import { StageTier } from './onboarding/StageTier'
import { StageTrainer } from './onboarding/StageTrainer'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const STAGES = [
  {
    id: 1,
    label: 'Account',
    title: 'Bind Your Account',
    description:
      'Every soul needs a name to carry. This identity stays local to your browser codex.',
  },
  {
    id: 2,
    label: 'Character',
    title: 'Character Creation',
    description:
      'Shape your vessel with a name and a pixel sprite — choose a preset or upload your own transparent PNG.',
  },
  {
    id: 3,
    label: 'Tier',
    title: 'Experience Tier',
    description:
      'Your tier sets your Max HP and recommended weekly training frequency. Choose honestly.',
  },
  {
    id: 4,
    label: 'Oath',
    title: 'Class & Oath',
    description:
      'Swear an oath to claim a +25% Souls affinity on aligned training and shape your starting attributes.',
  },
  {
    id: 5,
    label: 'Trainer',
    title: 'Swear Allegiance',
    description:
      'A dedicated trainer adds +10% Souls on aligned work. Or take the self-guided path.',
  },
] as const

function validateStage(
  step: number,
  draft: OnboardingDraft,
  password: string,
): string | null {
  if (step === 1) {
    const email = draft.accountEmail.trim()
    if (!email || !EMAIL_PATTERN.test(email)) {
      return 'Enter a valid email address to bind your account.'
    }
    if (password.length < 6) {
      return 'Choose a passphrase of at least 6 characters to continue.'
    }
    return null
  }

  if (step === 2) {
    const name = draft.characterName.trim()
    if (name.length < 2) {
      return 'Give your character a name of at least 2 characters.'
    }
    if (name.length > 28) {
      return 'Keep the character name to 28 characters or fewer.'
    }
    return null
  }

  if (step === 3) {
    return draft.tierId ? null : 'Choose the experience tier that fits you.'
  }

  if (step === 4) {
    return draft.classId ? null : 'Swear an oath to claim your class.'
  }

  if (step === 5) {
    return draft.trainerId
      ? null
      : 'Choose a trainer, or select Walk Alone — Lone Wanderer.'
  }

  return null
}

export function OnboardingWizard() {
  const draft = useWorldStore((state) => state.onboarding)
  const updateOnboardingDraft = useWorldStore(
    (state) => state.updateOnboardingDraft,
  )
  const setOnboardingStep = useWorldStore((state) => state.setOnboardingStep)
  const completeOnboarding = useWorldStore((state) => state.completeOnboarding)
  const startOnboarding = useWorldStore((state) => state.startOnboarding)
  const goToGate = useWorldStore((state) => state.goToGate)

  const [password, setPassword] = useState('')
  const [showErrors, setShowErrors] = useState(false)
  const [stageError, setStageError] = useState<string | null>(null)

  if (!draft) {
    return (
      <main className="relative isolate flex min-h-[calc(100vh-4rem)] items-center justify-center overflow-hidden px-4">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-ember-haze" />
        <div className="w-full max-w-md rounded-2xl border border-white/[0.08] bg-ash-900/80 p-6 text-center shadow-panel">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-ember-500/30 bg-ember-500/10 text-ember-300">
            <Flame className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-bold text-bone-50">
            The Bonfire Awaits
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-bone-400">
            No awakening ritual is in progress. Light the fire to begin your
            five-stage oath.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={startOnboarding}
              className="rounded-lg bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
            >
              Awaken as Ashen
            </button>
            <button
              type="button"
              onClick={goToGate}
              className="rounded-lg border border-white/10 px-4 py-2.5 text-sm font-semibold text-bone-200 transition hover:border-white/20 hover:text-bone-50"
            >
              Return to Bonfire Gate
            </button>
          </div>
        </div>
      </main>
    )
  }

  const currentStage = STAGES[Math.min(5, Math.max(1, draft.step)) - 1]
  const progressPercent = ((draft.step - 1) / (STAGES.length - 1)) * 100

  const handleNext = () => {
    const validationError = validateStage(draft.step, draft, password)
    if (validationError) {
      setShowErrors(true)
      setStageError(validationError)
      return
    }

    setShowErrors(false)
    setStageError(null)

    if (draft.step < STAGES.length) {
      setOnboardingStep(draft.step + 1)
      return
    }

    const result = completeOnboarding()
    if (!result.ok) {
      setStageError(result.error)
    }
  }

  const handleBack = () => {
    setShowErrors(false)
    setStageError(null)
    if (draft.step <= 1) {
      goToGate()
      return
    }
    setOnboardingStep(draft.step - 1)
  }

  return (
    <main className="relative isolate min-h-[calc(100vh-4rem)] overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ember-haze" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ash-grain opacity-40" />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.26em] text-ember-300 uppercase">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              The Awakening
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-wide text-bone-50 sm:text-4xl">
              5-Stage Onboarding Ritual
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-bone-400">
              Progress is saved to your local codex after every choice. You can
              step back to any completed stage.
            </p>
          </div>
          <span className="shrink-0 self-start rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 font-mono text-xs text-bone-300 sm:self-auto">
            Stage {draft.step} of {STAGES.length}
          </span>
        </header>

        <nav
          aria-label="Onboarding progress"
          className="mt-6 rounded-2xl border border-white/[0.07] bg-ash-900/65 p-4 shadow-panel"
        >
          <ol className="grid grid-cols-5 gap-1.5">
            {STAGES.map((stage) => {
              const isComplete = draft.step > stage.id
              const isCurrent = draft.step === stage.id
              return (
                <li key={stage.id}>
                  <button
                    type="button"
                    disabled={!isComplete}
                    aria-current={isCurrent ? 'step' : undefined}
                    onClick={() => {
                      if (!isComplete) return
                      setShowErrors(false)
                      setStageError(null)
                      setOnboardingStep(stage.id)
                    }}
                    className={`flex w-full flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center transition sm:flex-row sm:gap-2.5 sm:px-2.5 sm:text-left ${
                      isComplete
                        ? 'text-bone-200 hover:bg-white/[0.04]'
                        : isCurrent
                          ? 'text-bone-50'
                          : 'text-bone-600'
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-semibold transition ${
                        isComplete
                          ? 'border-ember-400/50 bg-ember-500/15 text-ember-300'
                          : isCurrent
                            ? 'border-ember-400 bg-gradient-to-br from-ember-400 to-ember-600 text-ash-950 shadow-[0_0_22px_-4px_rgba(242,101,34,0.8)]'
                            : 'border-white/10 bg-white/[0.02] text-bone-600'
                      }`}
                    >
                      {isComplete ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                      ) : (
                        stage.id
                      )}
                    </span>
                    <span
                      className={`text-[9px] leading-tight font-semibold tracking-wide uppercase sm:text-[11px] sm:tracking-wider ${
                        isCurrent ? 'text-ember-200' : ''
                      }`}
                    >
                      {stage.label}
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-ember-600 via-ember-400 to-gold-300 transition-[width] duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </nav>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="order-2 rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-7 lg:order-1">
            <div className="flex items-start gap-3">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.22em] text-ember-300/90 uppercase">
                  Stage {currentStage.id} · {currentStage.label}
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                  {currentStage.title}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-bone-400">
                  {currentStage.description}
                </p>
              </div>
            </div>

            <div className="mt-6">
              {currentStage.id === 1 ? (
                <StageAccount
                  email={draft.accountEmail}
                  password={password}
                  showErrors={showErrors}
                  onEmailChange={(email) =>
                    updateOnboardingDraft({ accountEmail: email })
                  }
                  onPasswordChange={setPassword}
                />
              ) : null}
              {currentStage.id === 2 ? (
                <StageCharacter
                  draft={draft}
                  showErrors={showErrors}
                  updateOnboardingDraft={updateOnboardingDraft}
                />
              ) : null}
              {currentStage.id === 3 ? (
                <StageTier
                  draft={draft}
                  showErrors={showErrors}
                  updateOnboardingDraft={updateOnboardingDraft}
                />
              ) : null}
              {currentStage.id === 4 ? (
                <StageClass
                  draft={draft}
                  showErrors={showErrors}
                  updateOnboardingDraft={updateOnboardingDraft}
                />
              ) : null}
              {currentStage.id === 5 ? (
                <StageTrainer
                  draft={draft}
                  showErrors={showErrors}
                  updateOnboardingDraft={updateOnboardingDraft}
                />
              ) : null}
            </div>

            {stageError ? (
              <p
                className="mt-5 flex items-start gap-2 rounded-xl border border-crimson-500/30 bg-crimson-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-crimson-300"
                role="alert"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {stageError}
              </p>
            ) : null}

            {currentStage.id === 5 ? (
              <p className="mt-5 rounded-xl border border-gold-400/20 bg-gold-400/[0.05] px-3.5 py-2.5 text-xs leading-relaxed text-bone-400">
                Completing the ritual writes your character to the WorldState and
                appends a{' '}
                <span className="font-semibold text-gold-300">
                  +100 Souls First Awakening
                </span>{' '}
                transaction to the immutable ledger.
              </p>
            ) : null}

            <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-white/[0.06] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-bone-200 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-bone-50"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {draft.step === 1 ? 'Back to Gate' : 'Back'}
              </button>

              <button
                type="button"
                onClick={handleNext}
                className="group inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-5 py-2.5 text-sm font-bold text-ash-950 shadow-ember transition hover:from-ember-400 hover:to-ember-500 active:translate-y-px"
              >
                {currentStage.id === 5 ? (
                  <>
                    <Flame className="h-4 w-4" aria-hidden="true" />
                    Complete the Ritual
                  </>
                ) : (
                  <>
                    Next Stage
                    <ArrowRight
                      className="h-4 w-4 transition group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </div>
          </section>

          <div className="order-1 lg:order-2">
            <CharacterPreview draft={draft} />
          </div>
        </div>
      </div>
    </main>
  )
}
