import { useState, type ChangeEvent } from 'react'
import {
  Apple,
  Camera,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  Globe,
  Heart,
  Moon,
  Mountain,
  Send,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  TriangleAlert,
  Users,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type {
  EchoCategory,
  EchoMessage,
  EchoTone,
  EchoVisibility,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { formatMonthLabel, getMonthKey } from '../../../utils/date'
import { pushToast } from '../../../store/toastStore'
import { compressMealPhoto, isMealPhotoDataUrl } from '../../../utils/image'
import { getSafeVideoLink } from '../../../utils/video'
import { formatDateTime } from '../dashboard/format'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { VideoEmbedPreview } from '../shared/VideoEmbedPreview'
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

type BoardScope = 'all' | 'coach'
type BoardCategoryFilter = 'all' | EchoCategory | 'system'
type ReactionKey = 'ember' | 'respect' | 'hype'

const BOARD_CATEGORIES: Array<{ value: BoardCategoryFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'progress', label: 'Progress' },
  { value: 'pr', label: 'PRs' },
  { value: 'relic', label: 'Relics' },
  { value: 'system', label: 'System' },
]

const CATEGORY_META: Record<
  EchoCategory,
  { label: string; icon: LucideIcon; className: string }
> = {
  progress: {
    label: 'Progress',
    icon: Sparkles,
    className: 'border-gold-400/35 bg-gold-400/[0.08] text-gold-200',
  },
  pr: {
    label: 'PR',
    icon: Flame,
    className: 'border-ember-400/35 bg-ember-500/[0.1] text-ember-200',
  },
  relic: {
    label: 'Relic',
    icon: Shield,
    className: 'border-hex-400/35 bg-hex-500/[0.12] text-hex-300',
  },
  general: {
    label: 'General',
    icon: Swords,
    className: 'border-white/12 bg-white/[0.04] text-bone-200',
  },
}

const COMPOSER_CATEGORIES: EchoCategory[] = ['progress', 'pr', 'relic', 'general']

const REACTION_META: Array<{
  key: ReactionKey
  label: string
  icon: LucideIcon
  activeClass: string
}> = [
  {
    key: 'ember',
    label: 'Ember',
    icon: Flame,
    activeClass: 'border-ember-400/60 bg-ember-500/15 text-ember-100',
  },
  {
    key: 'respect',
    label: 'Respect',
    icon: Heart,
    activeClass: 'border-crimson-400/60 bg-crimson-500/15 text-crimson-100',
  },
  {
    key: 'hype',
    label: 'Hype',
    icon: Zap,
    activeClass: 'border-tide-400/60 bg-tide-400/15 text-tide-100',
  },
]

export function ColossusTab() {
  const ctx = useActiveCharacter()
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const trainers = useWorldStore((state) => state.trainers)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const colossusList = useWorldStore((state) => state.colossus)
  const colossusContributions = useWorldStore((state) => state.colossusContributions)
  const echoMessages = useWorldStore((state) => state.echoMessages)
  const claimColossusReward = useWorldStore((state) => state.claimColossusReward)
  const createEchoPost = useWorldStore((state) => state.createEchoPost)
  const toggleEchoReaction = useWorldStore((state) => state.toggleEchoReaction)
  const deleteEchoPost = useWorldStore((state) => state.deleteEchoPost)

  const [boardScope, setBoardScope] = useState<BoardScope>('all')
  const [categoryFilter, setCategoryFilter] = useState<BoardCategoryFilter>('all')
  const [postText, setPostText] = useState('')
  const [postCategory, setPostCategory] = useState<EchoCategory>('progress')
  const [postVisibility, setPostVisibility] = useState<EchoVisibility>('global')
  const [postVideoUrl, setPostVideoUrl] = useState('')
  const [postPhotoDataUrl, setPostPhotoDataUrl] = useState<string | null>(null)
  const [postPhotoError, setPostPhotoError] = useState<string | null>(null)
  const [postPhotoBusy, setPostPhotoBusy] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)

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

  const activeTrainer = trainers.find((entry) => entry.id === character.trainerId) ?? null
  const isLoneWanderer =
    activeTrainer?.isLoneWanderer ?? character.trainerId === 'lone-wanderer'

  const resolveEcho = (echo: EchoMessage) => {
    const author = echo.characterId
      ? characters.find((entry) => entry.id === echo.characterId) ?? null
      : null
    const isSystem = echo.isSystem ?? !echo.authorName
    const authorName =
      echo.authorName ?? (isSystem ? author?.name ?? 'Ashen Host' : author?.name ?? 'Unknown Soul')
    const authorClassId = echo.authorClassId ?? author?.classId ?? null
    const authorClass = authorClassId
      ? classes.find((entry) => entry.id === authorClassId) ?? null
      : null
    const trainerId = echo.trainerId ?? author?.trainerId ?? null
    const trainer = trainerId
      ? trainers.find((entry) => entry.id === trainerId) ?? null
      : null
    const resolvedLone = trainer?.isLoneWanderer ?? trainerId === 'lone-wanderer'
    const category: EchoCategory =
      echo.category ??
      (echo.tone === 'pr'
        ? 'pr'
        : echo.tone === 'milestone' ||
            echo.tone === 'colossus' ||
            echo.tone === 'recovery' ||
            echo.tone === 'nutrition'
          ? 'progress'
          : 'general')
    const visibility: EchoVisibility = isSystem
      ? 'global'
      : echo.visibility ?? 'global'
    return {
      echo,
      author,
      isSystem,
      authorName,
      authorClass,
      trainer,
      trainerId,
      authorLoneWanderer: resolvedLone,
      category,
      visibility,
    }
  }

  const visibleEchoes = echoMessages
    .map(resolveEcho)
    .filter((item) => {
      if (
        item.isSystem &&
        item.echo.tone === 'warning' &&
        item.echo.characterId !== character.id
      ) {
        return false
      }
      if (boardScope === 'coach') {
        return item.trainerId !== null && item.trainerId === character.trainerId
      }
      if (item.visibility === 'coach') {
        return (
          item.trainerId === character.trainerId ||
          item.echo.characterId === character.id
        )
      }
      return true
    })
    .filter((item) => {
      if (categoryFilter === 'all') return true
      if (categoryFilter === 'system') return item.isSystem
      return !item.isSystem && item.category === categoryFilter
    })
    .sort(
      (left, right) =>
        new Date(right.echo.createdAt).getTime() -
        new Date(left.echo.createdAt).getTime(),
    )
    .slice(0, 40)

  const postVideoSafe =
    postVideoUrl.trim().length === 0 ? null : getSafeVideoLink(postVideoUrl)
  const postVideoInvalid = postVideoUrl.trim().length > 0 && !postVideoSafe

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

  const handlePostPhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPostPhotoError(null)
    setPostPhotoBusy(true)
    const result = await compressMealPhoto(file)
    setPostPhotoBusy(false)
    if (!result.ok) {
      setPostPhotoError(result.error)
      pushToast({ tone: 'error', title: 'Photo rejected', message: result.error })
      return
    }
    setPostPhotoDataUrl(result.dataUrl)
    pushToast({
      tone: 'success',
      title: 'Photo attached',
      message: `Compressed to ${Math.round(result.dataUrl.length / 1024)} KB (${result.width}×${result.height}px).`,
    })
  }

  const handleShareEcho = () => {
    setPostError(null)
    if (postVideoInvalid) {
      setPostError(
        'Video URL is invalid. Use a YouTube watch / youtu.be / shorts link or another safe http(s) URL.',
      )
      return
    }
    const result = createEchoPost({
      characterId: character.id,
      text: postText,
      category: postCategory,
      visibility: postVisibility,
      videoUrl: postVideoSafe?.url ?? null,
      photoDataUrl: postPhotoDataUrl,
    })
    if (!result.ok) {
      setPostError(result.error ?? 'Echo could not be shared.')
      pushToast({ tone: 'error', title: 'Echo not shared', message: result.error })
      return
    }
    pushToast({
      tone: 'success',
      title: 'Echo shared',
      message: result.message,
    })
    setPostText('')
    setPostCategory('progress')
    setPostVisibility('global')
    setPostVideoUrl('')
    setPostPhotoDataUrl(null)
    setPostPhotoError(null)
  }

  const handleReaction = (echoId: string, reactionKey: ReactionKey) => {
    const result = toggleEchoReaction(echoId, character.id, reactionKey)
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Reaction failed', message: result.error })
    }
  }

  const handleDeleteEcho = (echoId: string) => {
    const result = deleteEchoPost(echoId, character.id)
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Echo not deleted', message: result.error })
      return
    }
    pushToast({ tone: 'info', title: 'Echo deleted', message: result.message })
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
              Echoes Board · Showcase
            </p>
            <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
              Whispers from the Bonfire
            </h3>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-bone-500">
              Share progress, achievements, photos, and form videos — within your
              coach circle or across every Ashen Realm. System echoes from PRs,
              milestones, recoveries, and Colossus blows appear in the same feed.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Board scope">
            {(
              [
                { value: 'all', label: 'All Realms', icon: Globe },
                { value: 'coach', label: 'Same Coach', icon: Users },
              ] as Array<{ value: BoardScope; label: string; icon: LucideIcon }>
            ).map((option) => {
              const Icon = option.icon
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={boardScope === option.value}
                  onClick={() => setBoardScope(option.value)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                    boardScope === option.value
                      ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                      : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                  }`}
                >
                  <Icon className="h-3 w-3" aria-hidden="true" />
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>

        {isLoneWanderer ? (
          <p className="mt-3 rounded-xl border border-gold-400/25 bg-gold-400/[0.06] px-3.5 py-2.5 text-[11px] leading-relaxed text-gold-200">
            You walk alone as a Lone Wanderer. <span className="font-semibold">Same Coach</span>{' '}
            shows only your own echoes; <span className="font-semibold">All Realms</span> opens
            the wider board shared across all coaches.
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Echo categories">
          {BOARD_CATEGORIES.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={categoryFilter === option.value}
              onClick={() => setCategoryFilter(option.value)}
              className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                categoryFilter === option.value
                  ? 'border-gold-400/60 bg-gold-400/15 text-gold-100'
                  : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className="mt-4 rounded-2xl border border-white/[0.08] bg-ash-950/45 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-gold-300 uppercase">
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Share an Echo
            </p>
            <span className="font-mono text-[10px] text-bone-500">
              {postText.length}/600
            </span>
          </div>

          <label htmlFor="echo-board-text" className="sr-only">
            Echo message
          </label>
          <textarea
            id="echo-board-text"
            rows={2}
            maxLength={600}
            value={postText}
            onChange={(event) => setPostText(event.target.value)}
            placeholder="What did you forge today? Share a PR, a progress win, a relic, or a lesson from the grind…"
            className="mt-2.5 w-full rounded-xl border border-white/10 bg-ash-900/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:border-ember-400/60 focus:ring-2 focus:ring-ember-500/20 focus:outline-none"
          />

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Category
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COMPOSER_CATEGORIES.map((category) => {
                  const meta = CATEGORY_META[category]
                  const Icon = meta.icon
                  const active = postCategory === category
                  return (
                    <button
                      key={category}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPostCategory(category)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                        active
                          ? meta.className
                          : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {meta.label}
                    </button>
                  )
                })}
              </div>
            </div>
            <div>
              <p className="mb-1.5 text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Visibility
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { value: 'global', label: 'Global', icon: Globe },
                    { value: 'coach', label: 'Same Coach only', icon: Users },
                  ] as Array<{ value: EchoVisibility; label: string; icon: LucideIcon }>
                ).map((option) => {
                  const Icon = option.icon
                  const active = postVisibility === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPostVisibility(option.value)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                        active
                          ? 'border-tide-400/60 bg-tide-400/15 text-tide-100'
                          : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      {option.label}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="mt-3">
            <label
              htmlFor="echo-board-video"
              className="block text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase"
            >
              Video URL (optional)
            </label>
            <input
              id="echo-board-video"
              type="url"
              placeholder="https://www.youtube.com/watch?v=… / youtu.be / shorts"
              value={postVideoUrl}
              onChange={(event) => setPostVideoUrl(event.target.value)}
              aria-invalid={postVideoInvalid}
              aria-describedby="echo-board-video-help"
              className={`mt-1.5 w-full rounded-xl border bg-ash-900/70 px-3 py-2 text-xs text-bone-50 placeholder:text-bone-600 focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
                postVideoInvalid
                  ? 'border-crimson-500/60'
                  : 'border-white/10 focus:border-ember-400/60'
              }`}
            />
            <p
              id="echo-board-video-help"
              className={`mt-1 text-[10px] ${
                postVideoInvalid ? 'text-crimson-300' : 'text-bone-500'
              }`}
            >
              {postVideoInvalid
                ? 'Invalid link. Use YouTube watch / youtu.be / shorts or another safe http(s) URL.'
                : postVideoSafe
                  ? `Valid ${postVideoSafe.provider === 'youtube' ? 'YouTube' : 'external'} video link ready.`
                  : 'Optional form-check or achievement video. Links are validated before use.'}
            </p>
          </div>

          <div className="mt-3">
            <p className="mb-1.5 text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
              Photo (optional)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label
                htmlFor="echo-board-photo"
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-bone-200 transition hover:border-ember-400/45 hover:text-bone-50 ${
                  postPhotoBusy ? 'cursor-wait opacity-60' : ''
                }`}
              >
                <Camera className="h-3.5 w-3.5 text-tide-300" aria-hidden="true" />
                {postPhotoBusy
                  ? 'Compressing…'
                  : postPhotoDataUrl
                    ? 'Replace Photo'
                    : 'Add Photo'}
                <input
                  id="echo-board-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={postPhotoBusy}
                  onChange={handlePostPhotoChange}
                />
              </label>
              {postPhotoDataUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setPostPhotoDataUrl(null)
                    setPostPhotoError(null)
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-bone-300 transition hover:border-crimson-500/45 hover:text-crimson-200"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  Remove Photo
                </button>
              ) : null}
              <span className="text-[10px] text-bone-500">
                Compressed to ≤200 KB · max 480px wide
              </span>
            </div>
            {postPhotoError ? (
              <p
                role="alert"
                className="mt-2 flex items-start gap-2 rounded-lg border border-crimson-500/35 bg-crimson-500/10 px-3 py-2 text-[11px] text-crimson-300"
              >
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {postPhotoError}
              </p>
            ) : null}
            {postPhotoDataUrl ? (
              <div className="mt-2.5">
                <img
                  src={postPhotoDataUrl}
                  alt="Echo photo preview"
                  className="max-h-40 w-auto rounded-lg border border-white/10 object-cover"
                />
                <p className="mt-1 font-mono text-[10px] text-bone-500">
                  ~{Math.round(postPhotoDataUrl.length / 1024)} KB compressed preview
                </p>
              </div>
            ) : null}
          </div>

          {postError ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
            >
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {postError}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleShareEcho}
              disabled={postText.trim().length === 0 || postPhotoBusy}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-xs font-bold tracking-wide text-ash-950 uppercase transition hover:from-ember-400 hover:to-ember-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Share Echo
            </button>
            <p className="text-[10px] text-bone-500">
              {postText.trim().length === 0
                ? 'Write a message to enable sharing.'
                : 'Reactions are visible to everyone who can see this post.'}
            </p>
          </div>
        </div>

        {visibleEchoes.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
            No echoes match this view yet. Share an Echo above, or forge records and
            milestones to wake the whispers.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {visibleEchoes.map((item) => {
              const {
                echo,
                author,
                isSystem,
                authorName,
                authorClass,
                trainer,
                authorLoneWanderer,
                category,
                visibility,
              } = item
              const categoryMeta = CATEGORY_META[category]
              const CategoryIcon = categoryMeta.icon
              const SystemIcon = ECHO_ICONS[echo.tone]
              const reactions = echo.reactions ?? {}
              const isOwnPost = !isSystem && echo.characterId === character.id
              const photoSrc =
                echo.photoDataUrl && isMealPhotoDataUrl(echo.photoDataUrl)
                  ? echo.photoDataUrl
                  : null
              const coachTag = trainer
                ? authorLoneWanderer
                  ? 'Lone Wanderer'
                  : `Coach ${trainer.name}`
                : isSystem
                  ? 'Ashen Host'
                  : 'No coach'
              return (
                <li
                  key={echo.id}
                  className={`rounded-2xl border p-4 ${
                    isSystem
                      ? ECHO_TONE_CLASSES[echo.tone]
                      : 'border-white/[0.08] bg-ash-950/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      {author ? (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-ash-950/65">
                          <CosmeticSprite
                            character={author}
                            cosmeticItems={cosmeticItems}
                            size={30}
                            alt={`${authorName} sprite`}
                          />
                        </span>
                      ) : (
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-ash-950/65 text-bone-300">
                          {isSystem ? (
                            <SystemIcon className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Shield className="h-4 w-4" aria-hidden="true" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-bone-50">
                            {authorName}
                          </p>
                          {authorClass ? (
                            <span
                              className="rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase"
                              style={{
                                borderColor: `${authorClass.accent}66`,
                                backgroundColor: `${authorClass.accent}14`,
                                color: authorClass.accent,
                              }}
                            >
                              {authorClass.name}
                            </span>
                          ) : null}
                          {isSystem ? (
                            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[9px] font-bold tracking-wide text-bone-200 uppercase">
                              System
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase ${categoryMeta.className}`}
                            >
                              <CategoryIcon className="h-2.5 w-2.5" aria-hidden="true" />
                              {categoryMeta.label}
                            </span>
                          )}
                          {!isSystem ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] font-semibold text-bone-400">
                              {visibility === 'global' ? (
                                <Globe className="h-2.5 w-2.5" aria-hidden="true" />
                              ) : (
                                <Users className="h-2.5 w-2.5" aria-hidden="true" />
                              )}
                              {visibility === 'global' ? 'All Realms' : 'Same Coach'}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-bone-500">
                          <span>{coachTag}</span>
                          <span>· {formatDateTime(echo.createdAt)}</span>
                        </p>
                      </div>
                    </div>
                    {isOwnPost ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteEcho(echo.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[10px] font-semibold text-bone-400 transition hover:border-crimson-500/45 hover:text-crimson-300"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        Delete
                      </button>
                    ) : null}
                  </div>

                  <p
                    className={`mt-3 text-sm leading-relaxed ${
                      isSystem ? 'italic' : 'text-bone-100'
                    }`}
                  >
                    “{echo.text}”
                  </p>

                  {echo.videoUrl ? (
                    <div className="mt-3 max-w-xl">
                      <VideoEmbedPreview
                        url={echo.videoUrl}
                        title={`Echo video from ${authorName}`}
                      />
                    </div>
                  ) : null}

                  {photoSrc ? (
                    <div className="mt-3">
                      <img
                        src={photoSrc}
                        alt={`Echo photo from ${authorName}`}
                        className="max-h-80 w-auto rounded-xl border border-white/10 object-cover"
                      />
                    </div>
                  ) : null}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {REACTION_META.map((reaction) => {
                      const ReactionIcon = reaction.icon
                      const reactors = reactions[reaction.key] ?? []
                      const active = reactors.includes(character.id)
                      return (
                        <button
                          key={reaction.key}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleReaction(echo.id, reaction.key)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${
                            active
                              ? reaction.activeClass
                              : 'border-white/10 bg-white/[0.02] text-bone-400 hover:border-white/25 hover:text-bone-100'
                          }`}
                        >
                          <ReactionIcon className="h-3 w-3" aria-hidden="true" />
                          {reaction.label}
                          <span className="font-mono">{reactors.length}</span>
                        </button>
                      )
                    })}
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
