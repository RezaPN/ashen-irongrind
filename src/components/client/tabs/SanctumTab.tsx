import { useRef, useState, type ChangeEvent } from 'react'
import {
  Activity,
  Apple,
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  HeartPulse,
  ImagePlus,
  Moon,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  TriangleAlert,
  Upload,
  UserRound,
  Zap,
} from 'lucide-react'
import type { AttributeKey } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { selectCharacterSouls } from '../../../store/souls'
import {
  getOverworkedStatus,
  getTierHpMax,
} from '../../../store/progression'
import {
  getChallengeMetricValue,
  getDisplayTitle,
} from '../../../store/rewards'
import { getWeekKey } from '../../../utils/date'
import { DEFAULT_SPRITE_PRESET_ID, getSpritePreset } from '../../../data/sprites'
import { pushToast } from '../../../store/toastStore'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { useActiveCharacter } from '../shared/useActiveCharacter'
import {
  ECHO_TONE_CLASSES,
  RELIC_CATEGORY_ICONS,
  RELIC_TIER_CLASSES,
} from '../shared/relicMeta'
import { getSessionContractStatus } from '../shared/sessionStatus'
import type { ClientTabId } from './types'

const MAX_PNG_BYTES = 1_048_576
const MAX_DATA_URL_LENGTH = 1_500_000
const ATTRIBUTE_KEYS: AttributeKey[] = ['STR', 'END', 'AGI', 'GRIP', 'POSTURE']
const CHALLENGE_ICONS: Record<string, typeof Swords> = {
  swords: Swords,
  flame: Flame,
  moon: Moon,
  apple: Apple,
}

interface SanctumTabProps {
  onNavigate: (tab: ClientTabId) => void
}

export function SanctumTab({ onNavigate }: SanctumTabProps) {
  const ctx = useActiveCharacter()
  const pointTransactions = useWorldStore((state) => state.pointTransactions)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutPrograms = useWorldStore((state) => state.workoutPrograms)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const relics = useWorldStore((state) => state.relics)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const weeklyChallenges = useWorldStore((state) => state.weeklyChallenges)
  const challengeClaims = useWorldStore((state) => state.challengeClaims)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const echoMessages = useWorldStore((state) => state.echoMessages)
  const updateCharacterSprite = useWorldStore((state) => state.updateCharacterSprite)
  const claimWeeklyChallenge = useWorldStore((state) => state.claimWeeklyChallenge)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [spriteError, setSpriteError] = useState<string | null>(null)

  if (!ctx) return null
  const { character, characterClass, tier, trainer, levelInfo, accent } = ctx

  const souls = selectCharacterSouls({ pointTransactions }, character.id)
  const overworked = getOverworkedStatus(character, recoveryLogs)
  const displayTitle = getDisplayTitle(character, cosmeticItems, levelInfo.level)
  const program =
    workoutPrograms.find((entry) => entry.id === character.programId) ??
    workoutPrograms.find((entry) => entry.characterId === character.id) ??
    null
  const latestRecovery = [...recoveryLogs]
    .filter((log) => log.characterId === character.id)
    .sort((left, right) => left.date.localeCompare(right.date))
    .at(-1)
  const recentRelics = relics
    .filter((relic) => relic.characterId === character.id)
    .sort(
      (left, right) =>
        new Date(right.unlockedAt).getTime() - new Date(left.unlockedAt).getTime(),
    )
    .slice(0, 4)
  const weekKey = getWeekKey()
  const recentEcho = echoMessages
    .filter((echo) => echo.characterId === character.id || echo.characterId === null)
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )[0]
  const hpPercent =
    character.hp.max > 0
      ? Math.max(0, Math.min(100, (character.hp.current / character.hp.max) * 100))
      : 0
  const defaultPresetId = characterClass?.spritePresetId ?? DEFAULT_SPRITE_PRESET_ID

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setSpriteError(null)
    const isPng =
      file.type === 'image/png' ||
      (file.type === '' && file.name.toLowerCase().endsWith('.png'))
    if (!isPng) {
      setSpriteError('Only PNG files are accepted for a custom sprite.')
      return
    }
    if (file.size > MAX_PNG_BYTES) {
      setSpriteError('That PNG is larger than 1 MB. Choose a smaller sprite file.')
      return
    }
    const reader = new FileReader()
    reader.onerror = () => setSpriteError('Could not read that PNG file.')
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (
        !result.startsWith('data:image/png;base64,') ||
        result.length > MAX_DATA_URL_LENGTH
      ) {
        setSpriteError('That PNG could not be stored safely. Choose a smaller PNG.')
        return
      }
      const outcome = updateCharacterSprite({
        characterId: character.id,
        sprite: { kind: 'custom', dataUrl: result, fileName: file.name },
      })
      if (!outcome.ok) {
        setSpriteError(outcome.error ?? 'Sprite could not be updated.')
        return
      }
      pushToast({
        tone: 'success',
        title: 'Custom sprite bound',
        message: `${file.name} now represents ${character.name}.`,
      })
    }
    reader.readAsDataURL(file)
  }

  const handleResetSprite = () => {
    setSpriteError(null)
    const preset = getSpritePreset(defaultPresetId) ?? getSpritePreset(DEFAULT_SPRITE_PRESET_ID)
    const outcome = updateCharacterSprite({
      characterId: character.id,
      sprite: { kind: 'preset', presetId: preset?.id ?? DEFAULT_SPRITE_PRESET_ID },
    })
    if (!outcome.ok) {
      setSpriteError(outcome.error ?? 'Sprite could not be reset.')
      return
    }
    pushToast({
      tone: 'success',
      title: 'Sprite reset',
      message: `Restored the default ${characterClass?.name ?? 'Ashen'} vessel sprite.`,
    })
  }

  const handleClaimChallenge = (challengeId: string) => {
    const result = claimWeeklyChallenge({ characterId: character.id, challengeId })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Challenge not ready', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already claimed' : 'Challenge claimed',
      message: result.message,
    })
    if (result.relicsUnlocked && result.relicsUnlocked.length > 0) {
      pushToast({
        tone: 'pr',
        title: 'Relic unlocked',
        message: result.relicsUnlocked.map((relic) => relic.name).join(', '),
      })
    }
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-ash-900/75 shadow-panel">
        <div
          className="pointer-events-none absolute inset-0 opacity-80"
          style={{
            background: `radial-gradient(42rem 24rem at 10% -10%, ${accent}25, transparent 62%), radial-gradient(30rem 20rem at 95% 0%, rgba(237,181,82,0.08), transparent 60%)`,
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-ash-grain opacity-40" />

        <div className="relative p-5 sm:p-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <div className="flex flex-col items-center gap-3">
                <div
                  className="relative flex h-40 w-40 items-center justify-center rounded-2xl border bg-ash-950/80"
                  style={{
                    borderColor: `${accent}55`,
                    boxShadow: `0 0 56px -16px ${accent}`,
                  }}
                >
                  <CosmeticSprite
                    character={character}
                    cosmeticItems={cosmeticItems}
                    size={112}
                    alt={`${character.name} sprite`}
                    showParticles
                  />
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,.png"
                    className="sr-only"
                    onChange={handleFileChange}
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-2 text-[11px] font-semibold text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.08]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Upload Custom Sprite PNG
                  </button>
                  <button
                    type="button"
                    onClick={handleResetSprite}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-2.5 py-2 text-[11px] font-semibold text-bone-300 transition hover:border-gold-400/40 hover:text-bone-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset to Default Sprite
                  </button>
                </div>
                {spriteError ? (
                  <p
                    role="alert"
                    className="flex max-w-[240px] items-start gap-1.5 rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-2.5 py-2 text-[11px] text-crimson-300"
                  >
                    <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                    {spriteError}
                  </p>
                ) : null}
                <p className="flex items-center gap-1.5 text-[10px] text-bone-500">
                  <ImagePlus className="h-3 w-3" aria-hidden="true" />
                  pixelated rendering · PNG up to 1 MB
                </p>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] uppercase"
                    style={{
                      borderColor: `${accent}44`,
                      backgroundColor: `${accent}14`,
                      color: accent,
                    }}
                  >
                    <Shield className="h-3 w-3" aria-hidden="true" />
                    {characterClass?.name ?? 'Unsworn'}
                    {characterClass ? ` · ${characterClass.focusLabel}` : ''}
                  </span>
                  <span className="rounded-full border border-gold-400/30 bg-gold-400/10 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-gold-200">
                    <Award className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    {displayTitle}
                  </span>
                  {tier ? (
                    <span className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[10px] font-semibold text-bone-300">
                      {tier.name} · {tier.subtitle}
                    </span>
                  ) : null}
                  {character.isDemo ? (
                    <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-bone-400 uppercase">
                      Demo Soul
                    </span>
                  ) : null}
                </div>

                <h2 className="mt-3 font-display text-3xl font-bold tracking-wide text-bone-50 sm:text-4xl">
                  {character.name}
                </h2>
                <p className="mt-1 text-xs text-bone-500">{character.accountEmail}</p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-bone-400">
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="h-3.5 w-3.5 text-bone-500" aria-hidden="true" />
                    {trainer
                      ? trainer.isLoneWanderer
                        ? 'Walk Alone — Lone Wanderer'
                        : `${trainer.name} · ${trainer.title}`
                      : 'No guide selected'}
                  </span>
                  {characterClass ? (
                    <span
                      className="inline-flex items-center gap-1.5 font-medium"
                      style={{ color: accent }}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {characterClass.affinity.summary}
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 max-w-md">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-bone-200">
                      <Zap className="h-3.5 w-3.5 text-ember-300" aria-hidden="true" />
                      Level {levelInfo.level}
                    </span>
                    <span className="font-mono text-[10px] text-bone-500">
                      {levelInfo.xpIntoLevel} / {levelInfo.xpForNextLevel} XP to Lv{' '}
                      {levelInfo.level + 1}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-ember-600 via-ember-400 to-gold-300 transition-[width] duration-700"
                      style={{ width: `${levelInfo.progressPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-bone-500">
                    {character.xp.toLocaleString('en-US')} total XP · earned, never
                    bought with Souls
                  </p>
                </div>

                <div className="mt-4 max-w-md">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-bone-200">
                      <HeartPulse className="h-3.5 w-3.5 text-crimson-300" aria-hidden="true" />
                      Vitality
                    </span>
                    <span className="font-mono text-bone-200">
                      {character.hp.current} / {character.hp.max} HP
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className={`h-full rounded-full transition-[width] duration-700 ${
                        hpPercent <= 35
                          ? 'bg-crimson-500'
                          : hpPercent <= 60
                            ? 'bg-gradient-to-r from-ember-600 to-gold-400'
                            : 'bg-gradient-to-r from-crimson-500 via-ember-500 to-gold-300'
                      }`}
                      style={{ width: `${hpPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[10px] text-bone-500">
                    {tier
                      ? `${tier.name} tier capacity (${getTierHpMax(tier.id)} HP) · ${tier.sessionsPerWeek}× weekly frequency`
                      : 'Tier unassigned'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:grid-cols-4 lg:w-[340px] lg:grid-cols-2">
              <div className="col-span-2 rounded-2xl border border-gold-400/20 bg-gold-400/[0.06] px-4 py-3.5">
                <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] text-gold-300/80 uppercase">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  Souls Balance
                </p>
                <p className="mt-1 font-display text-4xl leading-none font-bold text-gold-200">
                  {souls.toLocaleString('en-US')}
                </p>
                <p className="mt-1.5 text-[10px] text-bone-500">
                  Derived centrally from the immutable ledger
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3.5">
                <p className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.16em] text-bone-500 uppercase">
                  <Flame className="h-3 w-3 text-ember-300" aria-hidden="true" />
                  Streak
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-bone-50">
                  {character.streakDays}d
                </p>
                <p className="mt-0.5 text-[9px] text-bone-600">never wiped</p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3.5 py-3.5">
                <p className="flex items-center gap-1.5 text-[9px] font-semibold tracking-[0.16em] text-bone-500 uppercase">
                  <ScrollText className="h-3 w-3 text-bone-400" aria-hidden="true" />
                  Records
                </p>
                <p className="mt-1 font-mono text-xl font-semibold text-bone-50">
                  {relics.filter((relic) => relic.characterId === character.id).length}
                </p>
                <p className="mt-0.5 text-[9px] text-bone-600">relics forged</p>
              </div>
            </div>
          </div>

          {overworked.level !== 'none' ? (
            <div
              role="alert"
              className={`mt-5 rounded-2xl border px-4 py-3.5 ${
                overworked.level === 'critical'
                  ? 'border-crimson-500/45 bg-crimson-500/[0.1]'
                  : 'border-gold-400/35 bg-gold-400/[0.07]'
              }`}
            >
              <div className="flex items-start gap-3">
                <TriangleAlert
                  className={`mt-0.5 h-5 w-5 shrink-0 ${
                    overworked.level === 'critical' ? 'text-crimson-300' : 'text-gold-300'
                  }`}
                  aria-hidden="true"
                />
                <div>
                  <p
                    className={`text-sm font-bold ${
                      overworked.level === 'critical' ? 'text-crimson-200' : 'text-gold-200'
                    }`}
                  >
                    {overworked.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-bone-300">
                    {overworked.message}
                  </p>
                  {overworked.reasons.length > 0 ? (
                    <p className="mt-1.5 text-[11px] text-bone-500">
                      Signals: {overworked.reasons.join(' · ')}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onNavigate('fatigue')}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-bone-100 transition hover:border-white/25 hover:bg-white/[0.08]"
                  >
                    Open Vessel Fatigue
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-tide-400/20 bg-tide-400/[0.05] px-3.5 py-2.5 text-xs text-tide-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              Vessel steady — no overworked warnings. Keep resting honestly.
            </div>
          )}

          <div className="mt-5 grid grid-cols-5 gap-1.5 border-t border-white/[0.06] pt-4 sm:gap-2.5">
            {ATTRIBUTE_KEYS.map((key) => (
              <div
                key={key}
                className="rounded-xl border border-white/[0.06] bg-ash-950/40 px-2 py-2.5 text-center"
              >
                <p className="text-[9px] font-semibold tracking-[0.16em] text-bone-500">
                  {key}
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-bone-50">
                  {character.attributes[key]}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-ember-300/90 uppercase">
                  <Swords className="h-3.5 w-3.5" aria-hidden="true" />
                  Active Oath Contracts
                </p>
                <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                  {program ? program.title : 'No Oath Contracts Assigned'}
                </h3>
                <p className="mt-1 text-xs text-bone-500">
                  {program
                    ? `${program.sessions.length} weekly sessions · assigned by your trainer`
                    : 'Trainer-assigned contracts will appear here once forged.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('contracts')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.08]"
                >
                  View Contracts
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('battle')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-ember-500 to-ember-600 px-3 py-2 text-xs font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  Battle Mode
                </button>
              </div>
            </div>

            {program ? (
              <ul className="mt-4 space-y-2">
                {program.sessions.map((session) => {
                  const info = getSessionContractStatus(
                    workoutSubmissions,
                    character.id,
                    session.id,
                  )
                  return (
                    <li
                      key={session.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold tracking-[0.16em] text-bone-500 uppercase">
                          {session.dayLabel} · {session.focus}
                        </p>
                        <p className="mt-0.5 truncate text-sm font-semibold text-bone-100">
                          {session.title}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold tracking-[0.1em] uppercase ${info.badgeClassName}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${info.dotClassName}`} aria-hidden="true" />
                        {info.status}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="mt-4 flex flex-col items-start gap-3 rounded-xl border border-dashed border-white/10 bg-ash-950/35 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-bone-400">
                  Forge your own path through the Wandering Grind while you wait for
                  a trainer-assigned program.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('grind')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gold-400/30 bg-gold-400/[0.08] px-3 py-2 text-xs font-semibold text-gold-200 transition hover:bg-gold-400/[0.14]"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Enter Wandering Grind
                </button>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300/90 uppercase">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  Weekly Challenges
                </p>
                <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                  Trials of the Week
                </h3>
              </div>
              <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
                Week of {weekKey}
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {weeklyChallenges.map((challenge) => {
                const Icon = CHALLENGE_ICONS[challenge.icon] ?? Swords
                const value = getChallengeMetricValue(
                  challenge.metric,
                  { workoutLogs, recoveryLogs, nutritionCheckIns },
                  character.id,
                  weekKey,
                )
                const claimed = challengeClaims.some(
                  (claim) =>
                    claim.characterId === character.id &&
                    claim.weekKey === weekKey &&
                    claim.challengeId === challenge.id,
                )
                const progress = Math.min(100, Math.round((value / challenge.target) * 100))
                const complete = value >= challenge.target
                return (
                  <div
                    key={challenge.id}
                    className={`rounded-xl border p-3.5 ${
                      claimed
                        ? 'border-tide-400/25 bg-tide-400/[0.05]'
                        : complete
                          ? 'border-gold-400/35 bg-gold-400/[0.07]'
                          : 'border-white/[0.06] bg-ash-950/35'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-gold-300">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-sm font-semibold text-bone-50">
                            {challenge.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-bone-500">
                            {challenge.description}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-bone-400">
                        {Math.min(value, challenge.target)}/{challenge.target}
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={`h-full rounded-full ${
                          claimed
                            ? 'bg-tide-400'
                            : 'bg-gradient-to-r from-ember-600 to-gold-300'
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-bone-500">
                        Reward: <span className="text-gold-300">+{challenge.rewardXp} XP</span> ·{' '}
                        <span className="text-gold-300">+{challenge.rewardSouls} Souls</span>
                      </span>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-tide-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Claimed
                        </span>
                      ) : complete ? (
                        <button
                          type="button"
                          onClick={() => handleClaimChallenge(challenge.id)}
                          className="rounded-lg bg-gradient-to-r from-gold-300 to-gold-400 px-2.5 py-1.5 text-[11px] font-bold text-ash-950 transition hover:from-gold-200 hover:to-gold-300"
                        >
                          Claim Reward
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-bone-500">
                          {challenge.target - value} {challenge.unit} to go
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-tide-300/90 uppercase">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                  Recovery Status
                </p>
                <h3 className="mt-1 font-display text-lg font-bold tracking-wide text-bone-50">
                  {latestRecovery ? `Readiness ${latestRecovery.readinessScore}/100` : 'No recovery logs yet'}
                </h3>
              </div>
              <span className="rounded-full border border-white/[0.07] px-2 py-1 font-mono text-[10px] text-bone-500">
                HP {character.hp.current}/{character.hp.max}
              </span>
            </div>
            {latestRecovery ? (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2 py-2">
                  <p className="text-[9px] tracking-wide text-bone-500 uppercase">Sleep</p>
                  <p className="mt-0.5 font-mono text-sm text-bone-50">{latestRecovery.sleepHours}h</p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2 py-2">
                  <p className="text-[9px] tracking-wide text-bone-500 uppercase">Soreness</p>
                  <p className="mt-0.5 font-mono text-sm text-bone-50">{latestRecovery.soreness}/10</p>
                </div>
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.025] px-2 py-2">
                  <p className="text-[9px] tracking-wide text-bone-500 uppercase">Fatigue</p>
                  <p className="mt-0.5 font-mono text-sm text-bone-50">{latestRecovery.fatigue}/10</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-bone-500">
                Log sleep, soreness, and fatigue to restore HP and reveal your readiness trend.
              </p>
            )}
            {latestRecovery?.notes ? (
              <p className="mt-3 text-[11px] leading-relaxed text-bone-500">
                “{latestRecovery.notes}”
              </p>
            ) : null}
            <button
              type="button"
              onClick={() => onNavigate('fatigue')}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-bone-100 transition hover:border-tide-400/40 hover:bg-white/[0.07]"
            >
              <Moon className="h-3.5 w-3.5 text-tide-300" aria-hidden="true" />
              Vessel Fatigue & Recovery Log
            </button>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300/90 uppercase">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Recent Relics
                </p>
                <h3 className="mt-1 font-display text-lg font-bold tracking-wide text-bone-50">
                  Relics of the Vessel
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('legends')}
                className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-bone-300 transition hover:border-gold-400/40 hover:text-bone-50"
              >
                View All
              </button>
            </div>

            {recentRelics.length > 0 ? (
              <ul className="mt-4 space-y-2.5">
                {recentRelics.map((relic) => {
                  const Icon = RELIC_CATEGORY_ICONS[relic.category]
                  return (
                    <li key={relic.id} className="flex items-start gap-3">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${RELIC_TIER_CLASSES[relic.tier]}`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-bone-100">{relic.name}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-bone-500">
                          {relic.description}
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-lg border border-dashed border-white/10 bg-ash-950/30 px-3 py-4 text-center text-xs text-bone-500">
                No relics forged yet. Log workouts and records to awaken them.
              </p>
            )}
          </section>

          {recentEcho ? (
            <section className={`rounded-2xl border p-4 ${ECHO_TONE_CLASSES[recentEcho.tone]}`}>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase opacity-80">
                Latest Echo
              </p>
              <p className="mt-1.5 font-display text-sm leading-relaxed italic">
                “{recentEcho.text}”
              </p>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  )
}
