import { useState } from 'react'
import {
  CheckCircle2,
  Compass,
  Flame,
  Shield,
  Sparkles,
  Swords,
  UserRound,
  Wind,
  type LucideIcon,
} from 'lucide-react'
import type { CharacterClass, CharacterClassId, TrainerId } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import { ConfirmDialog } from '../../shared/ConfirmDialog'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { useActiveCharacter } from '../shared/useActiveCharacter'

const CLASS_ICONS: Record<CharacterClass['icon'], LucideIcon> = {
  anvil: Swords,
  flame: Flame,
  wind: Wind,
}

export function ProfileSettingsTab() {
  const ctx = useActiveCharacter()
  const classes = useWorldStore((state) => state.classes)
  const trainers = useWorldStore((state) => state.trainers)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const respecClass = useWorldStore((state) => state.respecClass)
  const changeTrainer = useWorldStore((state) => state.changeTrainer)

  const [pendingClassId, setPendingClassId] = useState<CharacterClassId | null>(null)
  const [pendingTrainerId, setPendingTrainerId] = useState<TrainerId | null>(null)

  if (!ctx) return null
  const { character, characterClass, tier, trainer, levelInfo, accent } = ctx

  const pendingClass = pendingClassId
    ? classes.find((entry) => entry.id === pendingClassId) ?? null
    : null
  const pendingTrainer = pendingTrainerId
    ? trainers.find((entry) => entry.id === pendingTrainerId) ?? null
    : null

  const handleRespec = () => {
    if (!pendingClass) return
    const result = respecClass({
      characterId: character.id,
      classId: pendingClass.id,
    })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Oath not reforged', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Oath unchanged' : 'Oath reforged',
      message: result.message,
    })
  }

  const handleTrainerChange = () => {
    if (!pendingTrainer) return
    const result = changeTrainer({
      characterId: character.id,
      trainerId: pendingTrainer.id,
    })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Guide not changed', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Guide unchanged' : 'Allegiance updated',
      message: result.message,
    })
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70"
          style={{
            background: `radial-gradient(60% 100% at 15% 0%, ${accent}22, transparent 72%)`,
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border bg-ash-950/80"
              style={{ borderColor: `${accent}55` }}
            >
              <CosmeticSprite
                character={character}
                cosmeticItems={cosmeticItems}
                size={78}
                alt={`${character.name} profile sprite`}
              />
            </div>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-ember-300 uppercase">
                Profile Settings
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50">
                {character.name}
              </h2>
              <p className="mt-0.5 text-xs text-bone-500">
                {character.accountEmail} · Level {levelInfo.level} · {tier?.name ?? '—'} tier
              </p>
              <p className="mt-1.5 text-xs text-bone-400">
                Current oath: <span className="font-semibold text-bone-100">{characterClass?.name ?? 'Unsworn'}</span>
                {' · '}Current guide:{' '}
                <span className="font-semibold text-bone-100">
                  {trainer?.isLoneWanderer ? 'Lone Wanderer' : trainer?.name ?? '—'}
                </span>
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-ash-950/45 px-4 py-3 text-xs leading-relaxed text-bone-400 sm:max-w-[300px]">
            <p className="flex items-center gap-2 font-semibold text-bone-100">
              <Shield className="h-4 w-4 text-tide-300" aria-hidden="true" />
              Nothing here can lock you out
            </p>
            <p className="mt-1">
              Respec and trainer changes are always available. XP, Souls, attributes,
              records, logs, relics, and cosmetics are preserved.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
              <Swords className="h-3.5 w-3.5" aria-hidden="true" />
              Respec Class
            </p>
            <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
              Reforge Your Oath
            </h3>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-bone-500">
              Changing your class immediately changes your Souls affinity and class
              identity. Attributes already earned are kept, and cross-class work never
              reduces XP or PR recognition.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {classes.map((entry) => {
            const Icon = CLASS_ICONS[entry.icon]
            const isCurrent = entry.id === character.classId
            return (
              <article
                key={entry.id}
                className={`flex flex-col rounded-2xl border p-4 ${
                  isCurrent ? 'bg-white/[0.04]' : 'border-white/[0.07] bg-ash-950/35'
                }`}
                style={
                  isCurrent
                    ? {
                        borderColor: entry.accent,
                        boxShadow: `0 0 0 1px ${entry.accent}55`,
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      borderColor: `${entry.accent}55`,
                      backgroundColor: `${entry.accent}14`,
                      color: entry.accent,
                    }}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  {isCurrent ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-bold tracking-wide uppercase"
                      style={{
                        borderColor: `${entry.accent}55`,
                        color: entry.accent,
                      }}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Current Oath
                    </span>
                  ) : null}
                </div>
                <p
                  className="mt-3 text-[9px] font-bold tracking-[0.16em] uppercase"
                  style={{ color: entry.accent }}
                >
                  {entry.oathTitle}
                </p>
                <h4 className="mt-0.5 font-display text-xl font-bold text-bone-50">
                  {entry.name}
                </h4>
                <p className="mt-1 text-xs text-bone-300">{entry.tagline}</p>
                <p className="mt-2 text-xs leading-relaxed text-bone-400">
                  {entry.affinity.summary}
                </p>
                <p className="mt-2 flex items-start gap-1.5 text-[11px] text-bone-500">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0" style={{ color: entry.accent }} aria-hidden="true" />
                  Recommended guide:{' '}
                  {trainers.find((item) => item.id === entry.recommendedTrainerId)?.name ?? '—'}
                </p>
                <div className="mt-4 flex-1" />
                {isCurrent ? (
                  <p className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-center text-xs font-semibold text-bone-400">
                    You walk this oath now
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingClassId(entry.id)}
                    className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-bold text-bone-100 transition hover:border-gold-400/45 hover:bg-white/[0.08]"
                  >
                    Respec to {entry.name}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6">
        <div>
          <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-tide-300 uppercase">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            Change Trainer / Lone Wanderer
          </p>
          <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
            Swear Allegiance Anew
          </h3>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-bone-500">
            A matching trainer adds +10% Souls on aligned work through the central
            approval formula. Lone Wanderer adds no trainer bonus — and you can always
            return to any guide.
          </p>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {trainers.map((entry) => {
            const isCurrent = entry.id === character.trainerId
            const isLone = entry.isLoneWanderer
            return (
              <article
                key={entry.id}
                className={`flex flex-col rounded-2xl border p-4 ${
                  isCurrent ? 'bg-white/[0.04]' : 'border-white/[0.07] bg-ash-950/35'
                }`}
                style={
                  isCurrent
                    ? {
                        borderColor: entry.accent,
                        boxShadow: `0 0 0 1px ${entry.accent}55`,
                      }
                    : undefined
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className="flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      borderColor: `${entry.accent}55`,
                      backgroundColor: `${entry.accent}14`,
                      color: entry.accent,
                    }}
                  >
                    {isLone ? (
                      <Compass className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <Flame className="h-5 w-5" aria-hidden="true" />
                    )}
                  </span>
                  {isCurrent ? (
                    <span
                      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[9px] font-bold tracking-wide uppercase"
                      style={{ borderColor: `${entry.accent}55`, color: entry.accent }}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      Current Guide
                    </span>
                  ) : null}
                </div>
                <p
                  className="mt-3 text-[9px] font-bold tracking-[0.16em] uppercase"
                  style={{ color: entry.accent }}
                >
                  {entry.title}
                </p>
                <h4 className="mt-0.5 font-display text-lg font-bold text-bone-50">
                  {isLone ? 'Walk Alone — Lone Wanderer' : entry.name}
                </h4>
                <p className="mt-1 text-xs text-bone-300">{entry.specialtyLabel}</p>
                <p className="mt-2 text-xs leading-relaxed text-bone-400">
                  {entry.description}
                </p>
                <p className="mt-2 text-[11px] font-semibold" style={{ color: entry.accent }}>
                  {isLone
                    ? 'No trainer bonus · 0% uplift'
                    : `+${entry.soulsBonusPercent}% Souls on ${entry.specialtyLabel} work`}
                </p>
                <div className="mt-4 flex-1" />
                {isCurrent ? (
                  <p className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-center text-xs font-semibold text-bone-400">
                    Bound to this path
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingTrainerId(entry.id)}
                    className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-bold text-bone-100 transition hover:border-tide-400/45 hover:bg-white/[0.08]"
                  >
                    {isLone ? 'Walk Alone' : `Choose ${entry.name.split(' ')[0]}`}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingClass)}
        title={pendingClass ? `Respec Oath to ${pendingClass.name}?` : 'Respec Oath?'}
        description={
          pendingClass
            ? `Your soul will be rebound to the ${pendingClass.oathTitle}. The change is immediate and free — you can respec again at any time.`
            : ''
        }
        details={
          pendingClass
            ? [
                `New affinity: ${pendingClass.affinity.summary}`,
                'Attributes, XP, Souls, records, logs, relics, and cosmetics are preserved.',
                `Best paired with ${
                  trainers.find((item) => item.id === pendingClass.recommendedTrainerId)?.name ??
                  'a dedicated coach'
                } — your trainer choice is independent.`,
              ]
            : undefined
        }
        confirmLabel="Reforge Oath"
        tone="gold"
        onConfirm={handleRespec}
        onClose={() => setPendingClassId(null)}
      />

      <ConfirmDialog
        open={Boolean(pendingTrainer)}
        title={
          pendingTrainer
            ? pendingTrainer.isLoneWanderer
              ? 'Walk Alone — Lone Wanderer?'
              : `Change Trainer to ${pendingTrainer.name}?`
            : 'Change Trainer?'
        }
        description={
          pendingTrainer
            ? pendingTrainer.isLoneWanderer
              ? 'You will answer only to the road. There is no trainer approval bonus, and you can bind a new guide whenever you wish.'
              : `${pendingTrainer.name} (${pendingTrainer.title}) will guide your future training. Existing ledger entries, records, and relics are untouched.`
            : ''
        }
        details={
          pendingTrainer
            ? [
                pendingTrainer.isLoneWanderer
                  ? 'Trainer bonus: 0% — Lone Wanderer path.'
                  : `Trainer bonus: +${pendingTrainer.soulsBonusPercent}% Souls on ${pendingTrainer.specialtyLabel} work.`,
                'You can change trainers or walk alone again at any time.',
              ]
            : undefined
        }
        confirmLabel={pendingTrainer?.isLoneWanderer ? 'Walk Alone' : 'Bind New Guide'}
        onConfirm={handleTrainerChange}
        onClose={() => setPendingTrainerId(null)}
      />
    </div>
  )
}
