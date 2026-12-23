import {
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Gift,
  Layers,
  Lock,
  PackageCheck,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  type LucideIcon,
} from 'lucide-react'
import type {
  CosmeticItem,
  CosmeticSlot,
  RewardRedemptionStatus,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { selectCharacterSouls } from '../../../store/souls'
import {
  getDisplayTitle,
  getEquippedCosmetic,
  getCosmeticLockReason,
  isCosmeticUnlocked,
} from '../../../store/rewards'
import { pushToast } from '../../../store/toastStore'
import { formatDateTime } from '../dashboard/format'
import { CosmeticSprite } from '../shared/CosmeticSprite'
import { useActiveCharacter } from '../shared/useActiveCharacter'

const SLOT_LABELS: Record<CosmeticSlot, string> = {
  robe: 'Robes',
  gear: 'Gear',
  title: 'Titles',
  effect: 'Effects',
}

const SLOT_ORDER: CosmeticSlot[] = ['robe', 'gear', 'title', 'effect']

const GEAR_ICONS: Record<string, LucideIcon> = {
  crown: Crown,
  blade: Swords,
  pauldrons: Shield,
  lantern: Flame,
}

function getCosmeticIcon(item: CosmeticItem): LucideIcon {
  if (item.slot === 'gear') return GEAR_ICONS[item.visualKey] ?? Shield
  if (item.slot === 'robe') return Layers
  if (item.slot === 'title') return Award
  return Sparkles
}

const REDEMPTION_STATUS_META: Record<
  RewardRedemptionStatus,
  { label: string; className: string; icon: LucideIcon }
> = {
  PENDING: {
    label: 'Pending',
    className: 'border-gold-400/35 bg-gold-400/10 text-gold-200',
    icon: Clock,
  },
  PROCESSED: {
    label: 'Processed',
    className: 'border-tide-400/35 bg-tide-400/10 text-tide-300',
    icon: PackageCheck,
  },
  CLAIMED: {
    label: 'Claimed',
    className: 'border-white/15 bg-white/[0.05] text-bone-300',
    icon: CheckCircle2,
  },
}

export function ShrineMerchantTab() {
  const ctx = useActiveCharacter()
  const pointTransactions = useWorldStore((state) => state.pointTransactions)
  const cosmeticItems = useWorldStore((state) => state.cosmeticItems)
  const rewards = useWorldStore((state) => state.rewards)
  const rewardRedemptions = useWorldStore((state) => state.rewardRedemptions)
  const trainers = useWorldStore((state) => state.trainers)
  const purchaseCosmetic = useWorldStore((state) => state.purchaseCosmetic)
  const equipCosmetic = useWorldStore((state) => state.equipCosmetic)
  const unequipCosmetic = useWorldStore((state) => state.unequipCosmetic)
  const redeemReward = useWorldStore((state) => state.redeemReward)
  const claimRewardRedemption = useWorldStore((state) => state.claimRewardRedemption)

  if (!ctx) return null
  const { character, levelInfo, accent } = ctx
  const souls = selectCharacterSouls({ pointTransactions }, character.id)
  const displayTitle = getDisplayTitle(character, cosmeticItems, levelInfo.level)
  const equippedRobe = getEquippedCosmetic(character, 'robe', cosmeticItems)
  const equippedGear = getEquippedCosmetic(character, 'gear', cosmeticItems)
  const equippedTitle = getEquippedCosmetic(character, 'title', cosmeticItems)
  const equippedEffect = getEquippedCosmetic(character, 'effect', cosmeticItems)

  const characterRedemptions = rewardRedemptions
    .filter((redemption) => redemption.characterId === character.id)
    .sort(
      (left, right) =>
        new Date(right.redeemedAt).getTime() - new Date(left.redeemedAt).getTime(),
    )
  const activeRewards = rewards.filter((reward) => reward.isActive)

  const handlePurchase = (item: CosmeticItem) => {
    const result = purchaseCosmetic({ characterId: character.id, itemId: item.id })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Purchase failed', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already owned' : 'Shrine purchase complete',
      message: result.message,
    })
  }

  const handleEquip = (item: CosmeticItem) => {
    const result = equipCosmetic({ characterId: character.id, itemId: item.id })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Cannot equip', message: result.error })
      return
    }
    pushToast({ tone: 'success', title: `${item.name} equipped`, message: result.message })
  }

  const handleUnequip = (slot: CosmeticSlot, name: string) => {
    const result = unequipCosmetic({ characterId: character.id, slot })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Cannot unequip', message: result.error })
      return
    }
    pushToast({ tone: 'info', title: `${name} unequipped`, message: result.message })
  }

  const handleRedeem = (rewardId: string, title: string, cost: number) => {
    const result = redeemReward({ characterId: character.id, rewardId })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Redemption failed', message: result.error })
      return
    }
    pushToast({
      tone: 'success',
      title: 'Reward redeemed',
      message: `${title} — spent ${cost} Souls. Status: PENDING → PROCESSED → CLAIMED.`,
    })
  }

  const handleClaimRedemption = (redemptionId: string, title: string) => {
    const result = claimRewardRedemption({
      characterId: character.id,
      redemptionId,
    })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Cannot claim yet', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already claimed' : 'Reward claimed',
      message: `${title}: ${result.message}`,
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
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div
              className="flex h-32 w-32 shrink-0 items-center justify-center rounded-2xl border bg-ash-950/80"
              style={{
                borderColor: `${accent}55`,
                boxShadow: `0 0 48px -18px ${accent}`,
              }}
            >
              <CosmeticSprite
                character={character}
                cosmeticItems={cosmeticItems}
                size={100}
                alt={`${character.name} shrine preview`}
                showParticles
              />
            </div>
            <div>
              <p className="flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-gold-300 uppercase">
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                Shrine Merchant
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                {character.name}
              </h2>
              <p className="mt-0.5 text-xs font-semibold text-gold-200">
                {displayTitle} · Level {levelInfo.level}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                {(
                  [
                    { label: 'Robe', item: equippedRobe },
                    { label: 'Gear', item: equippedGear },
                    { label: 'Title', item: equippedTitle },
                    { label: 'Effect', item: equippedEffect },
                  ] as Array<{ label: string; item: CosmeticItem | null }>
                ).map(({ label, item }) => (
                  <span
                    key={label}
                    className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-bone-400"
                  >
                    {label}:{' '}
                    <span className={item ? 'text-bone-100' : 'text-bone-600'}>
                      {item ? item.name : 'None'}
                    </span>
                  </span>
                ))}
              </div>
              <p className="mt-2 max-w-md text-[11px] leading-relaxed text-bone-500">
                Cosmetics equip instantly and appear on your soul in the Sanctum,
                Battle Mode, and the character switcher. Titles unlocked by level
                cannot be bought with Souls — XP is earned, never purchased.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2.5">
            <div className="rounded-xl border border-gold-400/25 bg-gold-400/[0.07] px-4 py-3">
              <p className="flex items-center gap-1.5 text-[9px] font-bold tracking-[0.16em] text-gold-300 uppercase">
                <Coins className="h-3 w-3" aria-hidden="true" />
                Souls Balance
              </p>
              <p className="mt-0.5 font-display text-3xl font-bold text-gold-200">
                {souls.toLocaleString('en-US')}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-ash-950/45 px-4 py-3">
              <p className="text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Owned Cosmetics
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold text-bone-50">
                {character.ownedCosmeticIds.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="space-y-5">
        {SLOT_ORDER.map((slot) => {
          const items = cosmeticItems.filter((item) => item.slot === slot)
          if (items.length === 0) return null
          return (
            <div key={slot}>
              <div className="mb-2.5 flex items-center gap-2">
                <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
                  {SLOT_LABELS[slot]}
                </h3>
                <span className="text-[10px] text-bone-500">
                  {items.filter((item) => isCosmeticUnlocked(item, character, levelInfo.level)).length}
                  /{items.length} available
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((item) => {
                  const Icon = getCosmeticIcon(item)
                  const unlocked = isCosmeticUnlocked(item, character, levelInfo.level)
                  const lockReason = getCosmeticLockReason(item, character, levelInfo.level)
                  const equippedId =
                    slot === 'robe'
                      ? character.equippedCosmetics.robeId
                      : slot === 'gear'
                        ? character.equippedCosmetics.gearId
                        : slot === 'title'
                          ? character.equippedCosmetics.titleId
                          : character.equippedCosmetics.effectId
                  const isEquipped = equippedId === item.id
                  const owned = character.ownedCosmeticIds.includes(item.id)
                  const canAfford = souls >= item.priceSouls

                  return (
                    <article
                      key={item.id}
                      className={`flex flex-col rounded-2xl border p-4 transition ${
                        isEquipped
                          ? 'bg-white/[0.04]'
                          : 'border-white/[0.07] bg-ash-900/65 hover:border-white/15'
                      }`}
                      style={
                        isEquipped
                          ? {
                              borderColor: item.accent,
                              boxShadow: `0 0 0 1px ${item.accent}55, 0 16px 40px -26px ${item.accent}`,
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
                          style={{
                            borderColor: `${item.accent}55`,
                            backgroundColor: `${item.accent}14`,
                            color: item.accent,
                          }}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {isEquipped ? (
                            <span className="rounded-full border border-tide-400/35 bg-tide-400/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-tide-300 uppercase">
                              Equipped
                            </span>
                          ) : null}
                          {owned && !isEquipped ? (
                            <span className="rounded-full border border-white/12 px-2 py-0.5 text-[9px] font-bold tracking-wide text-bone-400 uppercase">
                              Owned
                            </span>
                          ) : null}
                          {!unlocked && item.unlockLevel === null ? (
                            <span className="rounded-full border border-gold-400/30 bg-gold-400/[0.08] px-2 py-0.5 font-mono text-[9px] font-semibold text-gold-200">
                              {item.priceSouls} Souls
                            </span>
                          ) : null}
                          {!unlocked && item.unlockLevel !== null ? (
                            <span className="rounded-full border border-white/12 px-2 py-0.5 text-[9px] font-semibold text-bone-400">
                              Lv {item.unlockLevel} unlock
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-3 flex-1">
                        <h4 className="font-display text-base font-bold tracking-wide text-bone-50">
                          {item.name}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-bone-400">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-3.5">
                        {isEquipped ? (
                          <button
                            type="button"
                            onClick={() => handleUnequip(slot, item.name)}
                            className="w-full rounded-lg border border-white/12 bg-white/[0.03] px-3 py-2 text-xs font-semibold text-bone-200 transition hover:border-white/25 hover:bg-white/[0.06] hover:text-bone-50"
                          >
                            Unequip
                          </button>
                        ) : unlocked ? (
                          <button
                            type="button"
                            onClick={() => handleEquip(item)}
                            className="w-full rounded-lg border border-tide-400/35 bg-tide-400/10 px-3 py-2 text-xs font-bold text-tide-200 transition hover:bg-tide-400/20"
                          >
                            Equip
                          </button>
                        ) : lockReason && item.unlockLevel !== null ? (
                          <span className="flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-xs font-semibold text-bone-500">
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            {lockReason}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handlePurchase(item)}
                            className={`flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition ${
                              canAfford
                                ? 'bg-gradient-to-r from-gold-300 to-gold-400 text-ash-950 hover:from-gold-200 hover:to-gold-300'
                                : 'border border-white/12 bg-white/[0.03] text-bone-400 hover:border-crimson-400/40 hover:text-crimson-300'
                            }`}
                          >
                            <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                            Purchase · {item.priceSouls} Souls
                          </button>
                        )}
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          )
        })}
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                Trainer-Created Rewards
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Real-World Shrine Rewards
              </h3>
              <p className="mt-1 text-xs text-bone-500">
                Redeem Souls for real-world spoils created by your trainers. Status
                flows PENDING → PROCESSED → CLAIMED.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {activeRewards.map((reward) => {
              const trainer = trainers.find(
                (entry) => entry.id === reward.createdByTrainerId,
              )
              const inStock = reward.stock === null || reward.stock > 0
              const canAfford = souls >= reward.costSouls
              return (
                <article
                  key={reward.id}
                  className="flex flex-col rounded-xl border border-white/[0.07] bg-ash-950/40 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-bone-50">
                        {reward.title}
                      </h4>
                      <p className="mt-0.5 text-[10px] text-bone-500">
                        By {trainer?.name ?? 'Ashen Staff'} · {reward.category}
                      </p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gold-400/30 bg-gold-400/[0.08] px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-200">
                      <Coins className="h-3 w-3" aria-hidden="true" />
                      {reward.costSouls}
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-xs leading-relaxed text-bone-400">
                    {reward.description}
                  </p>
                  <p className="mt-2 text-[10px] font-semibold tracking-wide text-bone-500 uppercase">
                    {reward.stock === null
                      ? 'Unlimited stock'
                      : inStock
                        ? `${reward.stock} left in stock`
                        : 'Out of stock'}
                  </p>
                  {inStock ? (
                    <button
                      type="button"
                      onClick={() => handleRedeem(reward.id, reward.title, reward.costSouls)}
                      className={`mt-2 w-full rounded-lg px-3 py-2 text-xs font-bold transition ${
                        canAfford
                          ? 'bg-gradient-to-r from-ember-500 to-ember-600 text-ash-950 hover:from-ember-400 hover:to-ember-500'
                          : 'border border-white/12 bg-white/[0.03] text-bone-400 hover:border-crimson-400/40 hover:text-crimson-300'
                      }`}
                    >
                      Redeem · {reward.costSouls} Souls
                    </button>
                  ) : (
                    <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 text-center text-xs font-semibold text-bone-500">
                      Out of Stock — check back soon
                    </p>
                  )}
                </article>
              )
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-tide-300 uppercase">
                <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Redemption Tracker
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Your Redemptions
              </h3>
            </div>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
              {characterRedemptions.length}
            </span>
          </div>

          {characterRedemptions.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
              No rewards redeemed yet. Pick a real-world reward to begin.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {characterRedemptions.map((redemption) => {
                const reward = rewards.find((entry) => entry.id === redemption.rewardId)
                const meta = REDEMPTION_STATUS_META[redemption.status]
                const StatusIcon = meta.icon
                return (
                  <li
                    key={redemption.id}
                    className="rounded-xl border border-white/[0.07] bg-ash-950/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-bone-50">
                          {reward?.title ?? 'Unknown reward'}
                        </p>
                        <p className="mt-0.5 text-[10px] text-bone-500">
                          Redeemed {formatDateTime(redemption.redeemedAt)} ·{' '}
                          {redemption.soulsSpent} Souls
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-bold tracking-wide uppercase ${meta.className}`}
                      >
                        <StatusIcon className="h-3 w-3" aria-hidden="true" />
                        {meta.label}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5 text-[9px] font-bold tracking-wide text-bone-600 uppercase">
                      <span
                        className={
                          redemption.status === 'PENDING' ? 'text-gold-300' : 'text-bone-500'
                        }
                      >
                        Pending
                      </span>
                      <span aria-hidden="true">→</span>
                      <span
                        className={
                          redemption.status === 'PROCESSED'
                            ? 'text-tide-300'
                            : redemption.processedAt
                              ? 'text-bone-500'
                              : 'text-bone-600'
                        }
                      >
                        Processed
                      </span>
                      <span aria-hidden="true">→</span>
                      <span
                        className={
                          redemption.status === 'CLAIMED' ? 'text-bone-100' : 'text-bone-600'
                        }
                      >
                        Claimed
                      </span>
                    </div>

                    {redemption.notes ? (
                      <p className="mt-2 text-[11px] leading-relaxed text-bone-500">
                        {redemption.notes}
                      </p>
                    ) : null}

                    {redemption.status === 'PROCESSED' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleClaimRedemption(
                            redemption.id,
                            reward?.title ?? 'Reward',
                          )
                        }
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-tide-400 to-tide-500 px-3 py-2 text-xs font-bold text-ash-950 transition hover:from-tide-300 hover:to-tide-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Confirm Received — Claim Reward
                      </button>
                    ) : redemption.status === 'PENDING' ? (
                      <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-gold-400/20 bg-gold-400/[0.05] px-3 py-2 text-[11px] text-gold-200">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        Awaiting trainer processing at the Coach Console.
                      </p>
                    ) : (
                      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-tide-300">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Reward claimed — enjoy it.
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
