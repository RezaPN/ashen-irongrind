import { useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Gift,
  PackageCheck,
  Pencil,
  Plus,
  TriangleAlert,
} from 'lucide-react'
import type {
  Reward,
  RewardRedemptionStatus,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import { CoachConfirmDialog } from '../shared/CoachConfirmDialog'
import { CoachModal } from '../shared/CoachModal'
import { formatCoachDate } from '../shared/coachHelpers'

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

const CATEGORY_LABELS: Record<Reward['category'], string> = {
  food: 'Food',
  gear: 'Gear',
  recovery: 'Recovery',
  experience: 'Experience',
}

const STATUS_META: Record<
  RewardRedemptionStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: 'Pending',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  PROCESSED: {
    label: 'Processed',
    className: 'border-sky-200 bg-sky-50 text-sky-700',
  },
  CLAIMED: {
    label: 'Claimed',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
}

interface RewardFormModalProps {
  reward: Reward | null
  onClose: () => void
}

function RewardFormModal({ reward, onClose }: RewardFormModalProps) {
  const trainers = useWorldStore((state) => state.trainers)
  const saveReward = useWorldStore((state) => state.saveReward)

  const [title, setTitle] = useState(reward?.title ?? '')
  const [description, setDescription] = useState(reward?.description ?? '')
  const [costSouls, setCostSouls] = useState(String(reward?.costSouls ?? 150))
  const [category, setCategory] = useState<Reward['category']>(reward?.category ?? 'food')
  const [createdBy, setCreatedBy] = useState(
    reward?.createdByTrainerId ?? trainers[0]?.id ?? 'coach-console',
  )
  const [unlimited, setUnlimited] = useState(reward ? reward.stock === null : true)
  const [stock, setStock] = useState(
    reward && reward.stock !== null ? String(reward.stock) : '5',
  )
  const [isActive, setIsActive] = useState(reward?.isActive ?? true)
  const [error, setError] = useState<string | null>(null)

  const handleSave = () => {
    setError(null)
    const cost = Number(costSouls)
    if (!Number.isFinite(cost) || cost < 0) {
      setError('Cost in Souls must be zero or positive.')
      return
    }
    let parsedStock: number | null = null
    if (!unlimited) {
      const stockNumber = Number(stock)
      if (!Number.isFinite(stockNumber) || stockNumber < 0) {
        setError('Stock must be zero or positive, or mark it unlimited.')
        return
      }
      parsedStock = Math.round(stockNumber)
    }
    const result = saveReward({
      id: reward?.id ?? null,
      title,
      description,
      costSouls: cost,
      createdByTrainerId: createdBy,
      category,
      isActive,
      stock: parsedStock,
    })
    if (!result.ok) {
      setError(result.error ?? 'Reward could not be saved.')
      return
    }
    pushToast({
      tone: 'success',
      title: reward ? 'Reward updated' : 'Reward created',
      message: result.message,
    })
    onClose()
  }

  return (
    <CoachModal
      open
      title={reward ? 'Edit Reward' : 'Create Reward'}
      description="Trainer-managed real-world rewards appear immediately in the client Shrine Merchant."
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="reward-title" className="mb-1 block text-xs font-medium text-slate-600">
            Reward Title
          </label>
          <input
            id="reward-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Recovery Massage"
            className={INPUT_CLASS}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="reward-description" className="mb-1 block text-xs font-medium text-slate-600">
            Description
          </label>
          <textarea
            id="reward-description"
            rows={2}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What does the client receive?"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="reward-cost" className="mb-1 block text-xs font-medium text-slate-600">
            Cost in Souls
          </label>
          <input
            id="reward-cost"
            type="number"
            min={0}
            step={5}
            value={costSouls}
            onChange={(event) => setCostSouls(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="reward-category" className="mb-1 block text-xs font-medium text-slate-600">
            Category
          </label>
          <select
            id="reward-category"
            value={category}
            onChange={(event) =>
              setCategory(event.target.value as Reward['category'])
            }
            className={INPUT_CLASS}
          >
            {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="reward-creator" className="mb-1 block text-xs font-medium text-slate-600">
            Created By
          </label>
          <select
            id="reward-creator"
            value={createdBy}
            onChange={(event) => setCreatedBy(event.target.value)}
            className={INPUT_CLASS}
          >
            {trainers.map((trainer) => (
              <option key={trainer.id} value={trainer.id}>
                {trainer.isLoneWanderer ? 'Ashen Staff' : trainer.name}
              </option>
            ))}
            <option value="coach-console">Coach Console</option>
          </select>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-600">Stock</span>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(event) => setUnlimited(event.target.checked)}
                className="h-3.5 w-3.5 accent-teal-700"
              />
              Unlimited stock
            </label>
            {!unlimited ? (
              <input
                id="reward-stock"
                aria-label="Reward stock"
                type="number"
                min={0}
                step={1}
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                className={`${INPUT_CLASS} mt-2`}
              />
            ) : null}
          </div>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
          <label className="flex h-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              className="h-3.5 w-3.5 accent-teal-700"
            />
            {isActive ? 'Active — visible in Shrine' : 'Paused — hidden from redemptions'}
          </label>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
        >
          {reward ? 'Save Changes' : 'Create Reward'}
        </button>
      </div>
    </CoachModal>
  )
}

export function RewardsTab() {
  const characters = useWorldStore((state) => state.characters)
  const rewards = useWorldStore((state) => state.rewards)
  const rewardRedemptions = useWorldStore((state) => state.rewardRedemptions)
  const trainers = useWorldStore((state) => state.trainers)
  const processRewardRedemption = useWorldStore(
    (state) => state.processRewardRedemption,
  )
  const markRedemptionClaimed = useWorldStore(
    (state) => state.markRedemptionClaimed,
  )

  const [modalOpen, setModalOpen] = useState(false)
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<'ALL' | RewardRedemptionStatus>('ALL')
  const [confirmState, setConfirmState] = useState<{
    action: 'process' | 'claim'
    redemptionId: string
  } | null>(null)

  const editingReward = editingRewardId
    ? rewards.find((reward) => reward.id === editingRewardId) ?? null
    : null

  const counts: Record<'ALL' | RewardRedemptionStatus, number> = {
    ALL: rewardRedemptions.length,
    PENDING: rewardRedemptions.filter((entry) => entry.status === 'PENDING').length,
    PROCESSED: rewardRedemptions.filter((entry) => entry.status === 'PROCESSED').length,
    CLAIMED: rewardRedemptions.filter((entry) => entry.status === 'CLAIMED').length,
  }

  const filteredRedemptions = [...rewardRedemptions]
    .filter((entry) => statusFilter === 'ALL' || entry.status === statusFilter)
    .sort(
      (left, right) =>
        new Date(right.redeemedAt).getTime() - new Date(left.redeemedAt).getTime(),
    )

  const pendingRedemption = confirmState
    ? rewardRedemptions.find((entry) => entry.id === confirmState.redemptionId) ?? null
    : null
  const pendingReward = pendingRedemption
    ? rewards.find((entry) => entry.id === pendingRedemption.rewardId) ?? null
    : null
  const pendingClient = pendingRedemption
    ? characters.find((entry) => entry.id === pendingRedemption.characterId) ?? null
    : null

  const handleConfirm = () => {
    if (!confirmState || !pendingRedemption) return
    if (confirmState.action === 'process') {
      const result = processRewardRedemption({ redemptionId: confirmState.redemptionId })
      if (!result.ok) {
        pushToast({ tone: 'error', title: 'Could not process redemption', message: result.error })
        return
      }
      pushToast({
        tone: result.duplicate ? 'info' : 'success',
        title: result.duplicate ? 'Already processed' : 'Redemption processed',
        message: result.message,
      })
      return
    }
    const result = markRedemptionClaimed({ redemptionId: confirmState.redemptionId })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Could not mark claimed', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already claimed' : 'Redemption claimed',
      message: result.message,
    })
  }

  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Trainer-Managed Rewards
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Create or edit real-world rewards, cost in Souls, stock, and active status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingRewardId(null)
              setModalOpen(true)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Reward
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                <th className="px-5 py-2.5">Reward</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Cost</th>
                <th className="px-4 py-2.5">Stock</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Created By</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rewards.map((reward) => {
                const creator = trainers.find(
                  (entry) => entry.id === reward.createdByTrainerId,
                )
                return (
                  <tr key={reward.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="text-sm font-medium text-slate-900">{reward.title}</p>
                      <p className="mt-0.5 max-w-[320px] truncate text-xs text-slate-500">
                        {reward.description}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {CATEGORY_LABELS[reward.category]}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-800 tabular-nums">
                      {reward.costSouls}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {reward.stock === null
                        ? 'Unlimited'
                        : reward.stock === 0
                          ? '0 (Out of stock)'
                          : `${reward.stock} left`}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          reward.isActive
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-600'
                        }`}
                      >
                        {reward.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {creator?.name ?? 'Coach Console'}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRewardId(reward.id)
                          setModalOpen(true)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Gift className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Client Redemption Requests
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Process requests from PENDING → PROCESSED → CLAIMED with confirmation.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING', 'PROCESSED', 'CLAIMED'] as const).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={statusFilter === status}
                onClick={() => setStatusFilter(status)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  statusFilter === status
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {status === 'ALL' ? 'All' : status} · {counts[status]}
              </button>
            ))}
          </div>
        </div>

        {filteredRedemptions.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            No redemptions in this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                  <th className="px-5 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Reward</th>
                  <th className="px-4 py-2.5 text-right">Souls</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Timeline</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRedemptions.map((redemption) => {
                  const client = characters.find(
                    (entry) => entry.id === redemption.characterId,
                  )
                  const reward = rewards.find((entry) => entry.id === redemption.rewardId)
                  const meta = STATUS_META[redemption.status]
                  const StatusIcon =
                    redemption.status === 'PENDING'
                      ? Clock
                      : redemption.status === 'PROCESSED'
                        ? PackageCheck
                        : CheckCircle2
                  return (
                    <tr key={redemption.id} className="align-top transition hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="text-sm font-medium text-slate-900">
                          {client?.name ?? 'Unknown client'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {client?.accountEmail ?? ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800">
                          {reward?.title ?? 'Unknown reward'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {redemption.notes}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-slate-800 tabular-nums">
                        {redemption.soulsSpent}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}
                        >
                          <StatusIcon className="h-3 w-3" aria-hidden="true" />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        <p>Redeemed {formatCoachDate(redemption.redeemedAt)}</p>
                        {redemption.processedAt ? (
                          <p>Processed {formatCoachDate(redemption.processedAt)}</p>
                        ) : null}
                        {redemption.claimedAt ? (
                          <p>Claimed {formatCoachDate(redemption.claimedAt)}</p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {redemption.status === 'PENDING' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                action: 'process',
                                redemptionId: redemption.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-amber-800 transition hover:bg-amber-100"
                          >
                            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            Mark Processed
                          </button>
                        ) : redemption.status === 'PROCESSED' ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                action: 'claim',
                                redemptionId: redemption.id,
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-teal-800 transition hover:bg-teal-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Mark Claimed
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Complete
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen ? (
        <RewardFormModal
          key={editingReward?.id ?? 'new-reward'}
          reward={editingReward}
          onClose={() => {
            setModalOpen(false)
            setEditingRewardId(null)
          }}
        />
      ) : null}

      <CoachConfirmDialog
        open={Boolean(confirmState && pendingRedemption)}
        title={
          confirmState?.action === 'process'
            ? 'Mark redemption as PROCESSED?'
            : 'Mark redemption as CLAIMED?'
        }
        description={
          confirmState?.action === 'process'
            ? 'The client will see the reward as ready to claim in the Shrine Merchant.'
            : 'This closes the redemption lifecycle. The reward is marked as received.'
        }
        details={
          pendingRedemption
            ? [
                `Client: ${pendingClient?.name ?? 'Unknown client'}`,
                `Reward: ${pendingReward?.title ?? 'Unknown reward'} · ${pendingRedemption.soulsSpent} Souls`,
                confirmState?.action === 'process'
                  ? 'Status: PENDING → PROCESSED'
                  : 'Status: PROCESSED → CLAIMED',
              ]
            : undefined
        }
        confirmLabel={
          confirmState?.action === 'process' ? 'Mark Processed' : 'Mark Claimed'
        }
        onConfirm={handleConfirm}
        onClose={() => setConfirmState(null)}
      />
    </div>
  )
}
