import type { CSSProperties } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Flame,
  Play,
  ScrollText,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { useWorldStore } from '../../store/worldStore'
import { calculateSouls, selectCharacterSouls } from '../../store/souls'
import { Sprite } from '../shared/Sprite'

const EMBER_STYLES: CSSProperties[] = Array.from({ length: 16 }, (_, index) => {
  const left = (index * 37 + 11) % 100
  const size = 2 + (index % 3)
  return {
    left: `${left}%`,
    bottom: `${8 + ((index * 23) % 34)}%`,
    width: size,
    height: size,
    '--ember-delay': `-${((index * 13) % 70) / 10}s`,
    '--ember-duration': `${5 + (index % 5)}s`,
    '--ember-drift': `${((index % 5) - 2) * 22}px`,
    '--ember-rise': `${120 + ((index * 29) % 150)}px`,
  } as CSSProperties
})

function BonfireArt({ spritePresetId }: { spritePresetId: string }) {
  return (
    <div
      className="relative mx-auto aspect-square w-full max-w-[420px] overflow-hidden rounded-[2rem] border border-ember-500/20 bg-ash-900/70 shadow-panel"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-ember-haze" />
      <div className="absolute inset-0 bg-ash-grain opacity-60" />

      <div className="absolute inset-x-8 top-8 flex items-center justify-between text-[9px] font-semibold tracking-[0.28em] text-bone-500 uppercase">
        <span>Ember Shrine</span>
        <span className="flex items-center gap-1.5 text-ember-400">
          <span className="h-1.5 w-1.5 animate-ember-pulse rounded-full bg-ember-400" />
          Lit
        </span>
      </div>

      <div className="pointer-events-none absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ember-500/15 blur-3xl" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ember-500/15" />
      <div className="pointer-events-none absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-ember-500/10" />

      <div className="absolute inset-x-0 bottom-0 flex justify-center">
        <svg
          viewBox="0 0 240 240"
          className="animate-ember-flicker h-[82%] w-[82%] drop-shadow-[0_0_32px_rgba(242,101,34,0.35)]"
        >
          <defs>
            <linearGradient id="ashen-flame-outer" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffd27a" />
              <stop offset="45%" stopColor="#ff8b3d" />
              <stop offset="100%" stopColor="#a4350d" />
            </linearGradient>
            <linearGradient id="ashen-flame-inner" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff4d6" />
              <stop offset="55%" stopColor="#ffb46b" />
              <stop offset="100%" stopColor="#f26522" />
            </linearGradient>
            <radialGradient id="ashen-flame-halo" cx="50%" cy="62%" r="50%">
              <stop offset="0%" stopColor="#f26522" stopOpacity="0.5" />
              <stop offset="100%" stopColor="#f26522" stopOpacity="0" />
            </radialGradient>
          </defs>

          <circle cx="120" cy="150" r="86" fill="url(#ashen-flame-halo)" />
          <path
            d="M120 36c10 26 38 38 38 76 0 24-15 42-38 52-23-10-38-28-38-52 0-38 28-50 38-76z"
            fill="url(#ashen-flame-outer)"
          />
          <path
            d="M120 78c6 16 22 23 22 46 0 15-9 26-22 32-13-6-22-17-22-32 0-23 16-30 22-46z"
            fill="url(#ashen-flame-inner)"
          />
          <path
            d="M76 128c-12 10-20 22-22 36 12 4 26 0 34-10 6-8 0-20-12-26z"
            fill="#ff8b3d"
            opacity="0.72"
          />
          <path
            d="M164 128c12 10 20 22 22 36-12 4-26 0-34-10-6-8 0-20 12-26z"
            fill="#ff8b3d"
            opacity="0.72"
          />
          <g>
            <rect x="60" y="186" width="120" height="13" rx="6.5" fill="#4a2f1c" transform="rotate(-8 120 192)" />
            <rect x="60" y="186" width="120" height="13" rx="6.5" fill="#6b4326" transform="rotate(8 120 192)" />
            <rect x="86" y="196" width="68" height="10" rx="5" fill="#322a21" />
          </g>
          <g fill="#ffb46b">
            <circle cx="72" cy="98" r="2.4" opacity="0.8" />
            <circle cx="170" cy="112" r="2" opacity="0.65" />
            <circle cx="146" cy="64" r="1.8" opacity="0.7" />
            <circle cx="92" cy="58" r="1.6" opacity="0.55" />
          </g>
        </svg>
      </div>

      <div className="animate-soft-breathe absolute bottom-8 left-1/2 -translate-x-1/2">
        <div className="rounded-2xl border border-ember-500/25 bg-ash-950/80 p-2 shadow-[0_0_40px_-8px_rgba(242,101,34,0.6)] backdrop-blur">
          <Sprite
            sprite={{ kind: 'preset', presetId: spritePresetId }}
            size={88}
            alt="Featured ashen keeper"
          />
        </div>
      </div>

      {EMBER_STYLES.map((style, index) => (
        <span key={index} className="ember-particle" style={style} />
      ))}

      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-ash-950 via-ash-950/70 to-transparent" />
      <div className="absolute inset-x-8 bottom-6 flex items-center justify-between text-[9px] font-semibold tracking-[0.24em] text-bone-500 uppercase">
        <span>Ashen Codex</span>
        <span>MMXXVI</span>
      </div>
    </div>
  )
}

export function BonfireGate() {
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const workoutPrograms = useWorldStore((state) => state.workoutPrograms)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const pointTransactions = useWorldStore((state) => state.pointTransactions)
  const onboarding = useWorldStore((state) => state.onboarding)
  const startOnboarding = useWorldStore((state) => state.startOnboarding)
  const resumeOnboarding = useWorldStore((state) => state.resumeOnboarding)
  const startQuickDemo = useWorldStore((state) => state.startQuickDemo)
  const enterCoachConsole = useWorldStore((state) => state.enterCoachConsole)

  const demoCharacters = characters.filter((character) => character.isDemo)
  const featured = demoCharacters[0] ?? characters[0]
  const featuredClass = classes.find((entry) => entry.id === featured?.classId)
  const pendingCount = workoutSubmissions.filter(
    (submission) => submission.status === 'pending',
  ).length
  const totalSouls = demoCharacters.reduce(
    (total, character) => total + calculateSouls(pointTransactions, character.id),
    0,
  )

  return (
    <main className="relative isolate overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ember-haze" />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-ash-grain opacity-50" />
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[34rem] w-[34rem] -translate-x-1/2 rounded-full bg-ember-600/10 blur-3xl" />

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10 lg:py-20">
        <div className="animate-rise-in">
          <div className="inline-flex items-center gap-2 rounded-full border border-ember-500/25 bg-ember-500/[0.07] px-3 py-1.5 text-[10px] font-semibold tracking-[0.24em] text-ember-300 uppercase">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            The Ashen Codex · Phase I
          </div>

          <h1 className="mt-5 font-display text-6xl leading-[0.92] font-black tracking-[0.08em] text-bone-50 sm:text-7xl lg:text-8xl">
            <span className="text-glow-ember bg-gradient-to-b from-bone-50 via-bone-100 to-ember-300 bg-clip-text text-transparent">
              ASHEN
            </span>
          </h1>
          <p className="mt-4 max-w-xl font-display text-lg font-medium tracking-wide text-bone-200 sm:text-xl">
            The fire remembers every rep.
          </p>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-bone-400 sm:text-base">
            A dark-fantasy progression system built on iron, oath, and honest
            recovery. Awaken a character, bind your training to a class oath, and
            turn approved work into Souls — never twice for the same rep.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={startOnboarding}
              className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-6 py-3.5 font-display text-sm font-bold tracking-[0.14em] text-ash-950 uppercase shadow-ember transition hover:from-ember-400 hover:to-ember-500 active:translate-y-px"
            >
              <Flame className="h-4 w-4" aria-hidden="true" />
              AWAKEN ASHEN
              <ArrowRight
                className="h-4 w-4 transition group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={() => startQuickDemo(featured?.id)}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-bone-200/15 bg-white/[0.05] px-6 py-3.5 text-sm font-semibold text-bone-50 transition hover:border-gold-400/45 hover:bg-white/[0.08] active:translate-y-px"
            >
              <Play className="h-4 w-4 text-gold-300" aria-hidden="true" />
              Quick Demo Client
            </button>

            <button
              type="button"
              onClick={enterCoachConsole}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-transparent px-4 py-3.5 text-sm font-semibold text-bone-300 transition hover:border-white/10 hover:bg-white/[0.04] hover:text-bone-50"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Enter Coach Console
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-bone-500">
            {featured ? (
              <span>
                Quick Demo enters as{' '}
                <span className="font-semibold text-bone-200">{featured.name}</span>
                {featuredClass ? ` · ${featuredClass.focusLabel}` : ''}
              </span>
            ) : null}
            {onboarding ? (
              <button
                type="button"
                onClick={resumeOnboarding}
                className="inline-flex items-center gap-1.5 font-semibold text-ember-300 underline decoration-ember-500/40 underline-offset-4 transition hover:text-ember-200"
              >
                Resume Awakening · Stage {onboarding.step}/5
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <dl className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase">
                Demo Souls
              </dt>
              <dd className="mt-1 font-display text-2xl font-bold text-bone-50">
                {demoCharacters.length}
              </dd>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase">
                Seeded Programs
              </dt>
              <dd className="mt-1 font-display text-2xl font-bold text-bone-50">
                {workoutPrograms.length}
              </dd>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3">
              <dt className="text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase">
                Pending Checks
              </dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ember-300">
                {pendingCount}
              </dd>
            </div>
          </dl>
        </div>

        <div className="animate-rise-in [animation-delay:120ms]">
          <BonfireArt spritePresetId={featuredClass?.spritePresetId ?? 'iron-warden'} />
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide text-bone-100">
              Step Into a Seeded Soul
            </h2>
            <p className="mt-1 text-sm text-bone-500">
              Three demo clients across powerlifting, bodybuilding, and running —
              each with a program, ledger, and recovery history.
            </p>
          </div>
          <span className="hidden shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] px-3 py-1 text-[10px] font-semibold tracking-[0.18em] text-bone-500 uppercase sm:inline-flex">
            <ScrollText className="h-3 w-3" aria-hidden="true" />
            {totalSouls.toLocaleString()} Souls in circulation
          </span>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {demoCharacters.map((character) => {
            const characterClass = classes.find(
              (entry) => entry.id === character.classId,
            )
            const characterSouls = selectCharacterSouls(
              { pointTransactions },
              character.id,
            )
            const accent = characterClass?.accent ?? '#ff8b3d'

            return (
              <button
                key={character.id}
                type="button"
                onClick={() => startQuickDemo(character.id)}
                className="group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-ash-900/70 p-5 text-left shadow-panel transition hover:-translate-y-0.5 hover:border-white/15 hover:bg-ash-850/80"
              >
                <span
                  className="absolute inset-x-0 top-0 h-px opacity-70"
                  style={{
                    background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                  }}
                  aria-hidden="true"
                />
                <div className="flex items-center gap-4">
                  <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border bg-ash-950/70"
                    style={{
                      borderColor: `${accent}44`,
                      boxShadow: `0 0 26px -12px ${accent}`,
                    }}
                  >
                    <Sprite
                      sprite={character.sprite}
                      size={50}
                      alt={`${character.name} sprite`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p
                      className="text-[10px] font-semibold tracking-[0.2em] uppercase"
                      style={{ color: accent }}
                    >
                      {characterClass?.focusLabel ?? 'Ashen Soul'}
                    </p>
                    <h3 className="mt-0.5 truncate font-display text-lg font-bold text-bone-50">
                      {character.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-bone-500">
                      {characterClass?.oathTitle ?? 'Unsworn'} ·{' '}
                      {character.streakDays}-day streak
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-gold-300">
                    <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                    {characterSouls.toLocaleString()} Souls
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-bone-400 transition group-hover:text-ember-300">
                    Enter as {character.name.split(' ')[0]}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-3">
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ember-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-bone-100">Oathbound affinity</p>
              <p className="mt-0.5 text-xs leading-relaxed text-bone-500">
                Each class earns +25% Souls on its aligned training type. A
                dedicated trainer adds another +10%.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3.5">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-bone-100">Immutable ledger</p>
              <p className="mt-0.5 text-xs leading-relaxed text-bone-500">
                Every Soul has a transaction ID, source, and balance. Approval is
                idempotent — double clicks never double rewards.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-white/[0.05] bg-white/[0.02] px-4 py-3.5">
            <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-bone-300" aria-hidden="true" />
            <div>
              <p className="text-xs font-semibold text-bone-100">Local-first codex</p>
              <p className="mt-0.5 text-xs leading-relaxed text-bone-500">
                Everything persists in this browser through the shared WorldState
                — client and coach views read the same fire.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
