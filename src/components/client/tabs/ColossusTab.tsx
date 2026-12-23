import { useState } from 'react'
import {
  Apple,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  Moon,
  Mountain,
  Shield,
  Sparkles,
  Swords,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { EchoTone } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { formatMonthLabel, getMonthKey } from '../../../utils/date'
import { pushToast } from '../../../store/toastStore'
import { formatDateTime } from '../dashboard/format'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { ECHO_TONE_CLASSES } from '../shared/relicMeta'
import { useActiveCharacter } from '../shared/useActiveCharacter'

const ECHO_ICONS: Record<EchoTone, LucideIcon> = {
  pr: Flame,
  milestone: Sparkles,
  recovery: Moon,
  nutrition: Apple,
  colossus: Shield,
  oath: Swords,
  warning: TriangleAlert,
}

type EchoFilter = 'all' | 'mine' | 'host'

export function ColossusTab() {
  const ctx = useActiveCharacter()
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const colossusList = useWorldStore((state) => state.colossus)
  const colossusContributions = useWorldStore((state) => state.colossusContributions)
  const echoMessages = useWorldStore((state) => state.echoMessages)
  const claimColossusReward = useWorldStore((state) => state.claimColossusReward)

  const [echoFilter, setEchoFilter] = useState<EchoFilter>('all')

  if (!ctx) return null
  const { character, accent } = ctx

  const activeColossus =
    colossusList.find((entry) => entry.month === getMonthKey(new Date())) ??
    [...colossusList].sort((left, right) => right.month.localeCompare(left.month))[0] ??
    null

  const contributions = activeColossus
    ? colossusContributions.filter(
        (entry) => entry.colossusId === activeColossus.id,
      )
    : []

  const teamTotals = new Map<
    string,
    { volumeKg: number; distanceKm: number; sets: number; damage: number; hits: number }
  >()
  for (const contribution of contributions) {
    const current = teamTotals.get(contribution.characterId) ?? {
      volumeKg: 0,
      distanceKm: 0,
      sets: 0,
      damage: 0,
      hits: 0,
    }
    current.volumeKg += contribution.volumeKg
    current.distanceKm += contribution.distanceKm
    current.sets += contribution.sets
    current.damage += contribution.damage
    current.hits += 1
    teamTotals.set(contribution.characterId, current)
  }
  const teamRows = [...teamTotals.entries()]
    .map(([characterId, totals]) => ({
      characterId,
      ...totals,
      character: characters.find((entry) => entry.id === characterId),
    }))
    .sort((left, right) => right.damage - left.damage)

  const totalDamage = activeColossus?.damageDealt ?? 0
  const maxHp = activeColossus?.maxHp ?? 1
  const hpPercent = Math.max(0, Math.min(100, (totalDamage / Math.max(1, maxHp)) * 100))
  const defeated = Boolean(
    activeColossus && (activeColossus.defeatedAt !== null || totalDamage >= maxHp),
  )
  const yourContribution = teamTotals.get(character.id)
  const claimed = Boolean(
    activeColossus?.claimedByCharacterIds.includes(character.id),
  )
  const recentBlows = [...contributions]
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )
    .slice(0, 6)

  const visibleEchoes = echoMessages
    .filter((echo) => {
      if (echo.characterId !== null && echo.characterId !== character.id) return false
      if (echoFilter === 'mine') return echo.characterId === character.id
      if (echoFilter === 'host') return echo.characterId === null
      return true
    })
    .sort(
      (left, right) =>
        new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
    )
    .slice(0, 30)

  const handleClaim = () => {
    const result = claimColossusReward({ characterId: character.id })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Spoils not claimed', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already claimed' : 'Colossus spoils claimed',
      message: result.message,
    })
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-80"
          style={{
            background: `radial-gradient(60% 100% at 20% 0%, ${accent}20, transparent 70%), radial-gradient(50% 100% at 85% 0%, rgba(157,123,232,0.14), transparent 70%)`,
          }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-hex-400/35 bg-hex-500/[0.12] text-hex-300">
              <Mountain className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-hex-300 uppercase">
                Monthly Colossus · Collaborative Boss
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                {activeColossus ? activeColossus.name : 'No Colossus Rises'}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                {activeColossus
                  ? activeColossus.lore
                  : 'The peaks are quiet this month.'}
              </p>
            </div>
          </div>
          {activeColossus ? (
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] font-semibold text-bone-300">
              {formatMonthLabel(activeColossus.month)} Cycle
            </span>
          ) : null}
        </div>

        {activeColossus ? (
          <>
            <div className="relative mt-5 rounded-2xl border border-white/[0.08] bg-ash-950/50 p-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-bone-500 uppercase">
                    Colossus Vitality
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-bone-50">
                    {totalDamage.toLocaleString('en-US')}
                    <span className="text-sm font-normal text-bone-500">
                      {' '}
                      / {maxHp.toLocaleString('en-US')} HP
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p
                    className={`text-sm font-bold tracking-wide uppercase ${
                      defeated ? 'text-tide-300' : 'text-ember-200'
                    }`}
                  >
                    {defeated
                      ? 'Colossus Felled'
                      : `${(maxHp - totalDamage).toLocaleString('en-US')} HP Remaining`}
                  </p>
                  <p className="mt-0.5 text-[10px] text-bone-500">
                    {contributions.length} verified blows landed by the host
                  </p>
                </div>
              </div>
              <div className="mt-3 h-4 overflow-hidden rounded-full border border-white/10 bg-black/50">
                <div
                  className={`h-full rounded-full transition-[width] duration-700 ${
                    defeated
                      ? 'bg-gradient-to-r from-tide-500 to-tide-300'
                      : 'bg-gradient-to-r from-hex-500 via-crimson-500 to-ember-400'
                  }`}
                  style={{ width: `${hpPercent}%` }}
                />
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-bone-500">
                <span>Damage = volumeKg × 0.08 + distanceKm × 30 + working sets × 6.</span>
                <span className="text-bone-400">
                  Fed by verified training: approved Oath Contracts and forged
                  independent logs.
                </span>
              </p>
            </div>

            <div className="relative mt-4 grid gap-3 lg:grid-cols-[1.05fr_0.95fr]">
              <div className="rounded-2xl border border-white/[0.07] bg-ash-950/35 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold tracking-wide text-bone-50">
                    Host Contributions
                  </h3>
                  <span className="text-[10px] text-bone-500">
                    Your damage: {(yourContribution?.damage ?? 0).toLocaleString('en-US')}
                  </span>
                </div>
                {teamRows.length === 0 ? (
                  <p className="mt-3 text-xs text-bone-500">
                    No verified blows have landed yet. Complete a Battle Mode
                    contract or a Wandering Grind log to strike first.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {teamRows.map((row) => {
                      const rowClass = classes.find(
                        (entry) => entry.id === row.character?.classId,
                      )
                      const share = totalDamage > 0 ? (row.damage / totalDamage) * 100 : 0
                      return (
                        <li key={row.characterId} className="flex items-center gap-3">
                          {row.character ? (
                            <CosmeticSprite
                              character={row.character}
                              cosmeticItems={cosmeticItems}
                              size={36}
                              alt={`${row.character.name} sprite`}
                            />
                          ) : null}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-semibold text-bone-100">
                                {row.character?.name ?? 'Unknown'}
                                {row.characterId === character.id ? ' (You)' : ''}
                              </span>
                              <span className="shrink-0 font-mono text-bone-200">
                                {row.damage.toLocaleString('en-US')} dmg
                              </span>
                            </div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${share}%`,
                                  backgroundColor: rowClass?.accent ?? '#ff8b3d',
                                }}
                              />
                            </div>
                            <p className="mt-1 text-[10px] text-bone-500">
                              {row.hits} blows · {row.sets} sets ·{' '}
                              {row.volumeKg.toLocaleString('en-US')} kg ·{' '}
                              {row.distanceKm.toFixed(1)} km
                            </p>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-ash-950/35 p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold tracking-wide text-bone-50">
                    Recent Blows
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/25 bg-gold-400/[0.07] px-2 py-0.5 text-[10px] font-semibold text-gold-200">
                    <Coins className="h-3 w-3" aria-hidden="true" />
                    Spoils {activeColossus.rewardSouls} Souls · {activeColossus.rewardXp} XP
                  </span>
                </div>
                {recentBlows.length === 0 ? (
                  <p className="mt-3 text-xs text-bone-500">No blows recorded yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {recentBlows.map((blow) => {
                      const owner = characters.find(
                        (entry) => entry.id === blow.characterId,
                      )
                      return (
                        <li
                          key={blow.id}
                          className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-bone-100">
                              {owner?.name ?? 'Unknown'}
                              <span className="ml-1.5 rounded border border-white/10 px-1 py-0.5 text-[8px] font-bold tracking-wide text-bone-500 uppercase">
                                {blow.sourceType}
                              </span>
                            </p>
                            <p className="mt-0.5 text-[10px] text-bone-500">
                              {formatDateTime(blow.createdAt)} · {blow.sets} sets ·{' '}
                              {blow.volumeKg.toLocaleString('en-US')} kg ·{' '}
                              {blow.distanceKm.toFixed(1)} km
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-xs font-bold text-ember-200">
                            +{blow.damage}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}

                <div className="mt-4 border-t border-white/[0.06] pt-3">
                  {defeated ? (
                    claimed ? (
                      <p className="flex items-center gap-2 rounded-lg border border-tide-400/25 bg-tide-400/[0.06] px-3 py-2 text-xs font-semibold text-tide-200">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Colossus spoils claimed — the host remembers your blow.
                      </p>
                    ) : yourContribution ? (
                      <button
                        type="button"
                        onClick={handleClaim}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold-300 to-gold-400 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-gold-200 hover:to-gold-300"
                      >
                        <Gift className="h-4 w-4" aria-hidden="true" />
                        Claim Colossus Spoils (+{activeColossus.rewardSouls} Souls, +
                        {activeColossus.rewardXp} XP)
                      </button>
                    ) : (
                      <p className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs text-bone-400">
                        The Colossus has fallen. Land at least one verified blow to
                        claim spoils.
                      </p>
                    )
                  ) : (
                    <p className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs text-bone-400">
                      <Clock className="h-3.5 w-3.5 text-bone-500" aria-hidden="true" />
                      The Colossus still stands. Spoils unlock when the host fells it.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-ember-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Echo Messages
            </p>
            <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
              Whispers from the Bonfire
            </h3>
            <p className="mt-1 text-xs text-bone-500">
              Predefined encouragement echoes appear after PRs, milestones,
              recoveries, provisions, and Colossus blows.
            </p>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { value: 'all', label: 'All Echoes' },
                { value: 'mine', label: 'Yours' },
                { value: 'host', label: 'Ashen Host' },
              ] as Array<{ value: EchoFilter; label: string }>
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={echoFilter === option.value}
                onClick={() => setEchoFilter(option.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                  echoFilter === option.value
                    ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                    : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {visibleEchoes.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
            No echoes yet. Forge records and milestones to wake the whispers.
          </p>
        ) : (
          <ul className="mt-4 grid gap-2.5 md:grid-cols-2">
            {visibleEchoes.map((echo) => {
              const Icon = ECHO_ICONS[echo.tone]
              return (
                <li
                  key={echo.id}
                  className={`rounded-xl border px-3.5 py-3 ${ECHO_TONE_CLASSES[echo.tone]}`}
                >
                  <div className="flex items-start gap-2.5">
                    <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm leading-relaxed italic">“{echo.text}”</p>
                      <p className="mt-1.5 text-[10px] tracking-wide uppercase opacity-70">
                        {echo.characterId === null ? 'Ashen Host' : 'Echo for you'} ·{' '}
                        {echo.tone} · {formatDateTime(echo.createdAt)}
                      </p>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
