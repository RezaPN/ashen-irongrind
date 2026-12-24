import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Clock,
  Gift,
  HeartPulse,
  TriangleAlert,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import {
  formatCoachDate,
  formatCoachDateTime,
  getClientVitality,
  getLogReviewStatus,
  getWorkSummary,
} from '../shared/coachHelpers'

interface OverviewTabProps {
  onOpenReviewQueue: () => void
  onOpenRoster: () => void
  onOpenClient: (characterId: string) => void
  onOpenPrograms: () => void
}

export function OverviewTab({
  onOpenReviewQueue,
  onOpenRoster,
  onOpenClient,
  onOpenPrograms,
}: OverviewTabProps) {
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const rewardRedemptions = useWorldStore((state) => state.rewardRedemptions)
  const rewards = useWorldStore((state) => state.rewards)
  const processRewardRedemption = useWorldStore(
    (state) => state.processRewardRedemption,
  )

  const pendingContractReviews = workoutSubmissions
    .filter((submission) => submission.status === 'pending')
    .map((submission) => ({
      id: submission.id,
      kind: 'Oath Contract' as const,
      characterId: submission.characterId,
      title: submission.workoutTitle,
      occurredAt: submission.submittedAt,
      lowHpWarning: Boolean(submission.lowHpWarning),
      hpAtWorkout: submission.hpAtWorkout,
    }))
  const pendingGrindReviews = workoutLogs
    .filter(
      (log) => log.source === 'independent' && getLogReviewStatus(log) === 'pending',
    )
    .map((log) => ({
      id: log.id,
      kind: 'Wandering Grind' as const,
      characterId: log.characterId,
      title: log.title,
      occurredAt: log.performedAt,
      lowHpWarning: Boolean(log.lowHpWarning),
      hpAtWorkout: log.hpAtWorkout,
    }))
  const pendingReviews = [...pendingContractReviews, ...pendingGrindReviews].sort(
    (left, right) =>
      new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime(),
  )
  const lowHpAlerts = pendingReviews.filter((item) => item.lowHpWarning)

  const pendingRedemptions = rewardRedemptions
    .filter((redemption) => redemption.status === 'PENDING')
    .sort(
      (left, right) =>
        new Date(right.redeemedAt).getTime() - new Date(left.redeemedAt).getTime(),
    )

  const alertClients = characters
    .map((character) => ({
      character,
      vitality: getClientVitality(character, recoveryLogs),
    }))
    .filter((entry) => entry.vitality.label !== 'Fresh')
    .sort((left, right) =>
      left.vitality.label === 'Critical' && right.vitality.label !== 'Critical'
        ? -1
        : right.vitality.label === 'Critical' && left.vitality.label !== 'Critical'
          ? 1
          : 0,
    )
  const criticalCount = alertClients.filter(
    (entry) => entry.vitality.label === 'Critical',
  ).length
  const cautionCount = alertClients.length - criticalCount

  const recentLogs = [...workoutLogs]
    .sort(
      (left, right) =>
        new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
    )
    .slice(0, 8)

  const kpis: Array<{
    label: string
    value: number
    helper: string
    icon: LucideIcon
    iconClass: string
  }> = [
    {
      label: 'Active Clients',
      value: characters.length,
      helper: `${characters.filter((character) => character.isDemo).length} seeded demo souls`,
      icon: Users,
      iconClass: 'bg-slate-100 text-slate-600',
    },
    {
      label: 'Pending Reviews',
      value: pendingReviews.length,
      helper: `${pendingContractReviews.length} contracts · ${pendingGrindReviews.length} Wandering Grind`,
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Redemptions Pending',
      value: pendingRedemptions.length,
      helper: 'Reward redemptions awaiting processing',
      icon: Gift,
      iconClass: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Overworked / Injury Alerts',
      value: alertClients.length,
      helper: `${criticalCount} critical · ${cautionCount} caution`,
      icon: TriangleAlert,
      iconClass:
        alertClients.length > 0 ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600',
    },
  ]

  const handleProcessRedemption = (redemptionId: string, rewardTitle: string) => {
    const result = processRewardRedemption({ redemptionId })
    if (!result.ok) {
      pushToast({ tone: 'error', title: 'Could not process redemption', message: result.error })
      return
    }
    pushToast({
      tone: result.duplicate ? 'info' : 'success',
      title: result.duplicate ? 'Already processed' : 'Redemption processed',
      message: `${rewardTitle}: ${result.message}`,
    })
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${kpi.iconClass}`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {kpi.value}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">{kpi.helper}</p>
            </div>
          )
        })}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Quick Action Queue
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Reviews, reward redemptions, and client alerts that need a trainer.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onOpenReviewQueue}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                Review Queue
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenPrograms}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Program Builder
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingReviews.slice(0, 4).map((item) => {
              const client = characters.find(
                (character) => character.id === item.characterId,
              )
              return (
                <div
                  key={`${item.kind}:${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                      <Clock className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                        <span className="truncate">{item.title}</span>
                        {item.lowHpWarning ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                            <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                            Low HP Workout
                            {item.hpAtWorkout != null ? ` · ${item.hpAtWorkout} HP` : ''}
                          </span>
                        ) : null}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {client?.name ?? 'Unknown client'} ·{' '}
                        <span className="font-medium text-amber-700">{item.kind}</span> ·{' '}
                        {formatCoachDateTime(item.occurredAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenReviewQueue}
                    className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                  >
                    Review
                  </button>
                </div>
              )
            })}

            {pendingRedemptions.slice(0, 4).map((redemption) => {
              const client = characters.find(
                (character) => character.id === redemption.characterId,
              )
              const reward = rewards.find((entry) => entry.id === redemption.rewardId)
              return (
                <div
                  key={redemption.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <Gift className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {reward?.title ?? 'Reward'} · {redemption.soulsSpent} Souls
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {client?.name ?? 'Unknown client'} · Redemption PENDING ·{' '}
                        {formatCoachDate(redemption.redeemedAt)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleProcessRedemption(
                        redemption.id,
                        reward?.title ?? 'Reward',
                      )
                    }
                    className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
                  >
                    Mark Processed
                  </button>
                </div>
              )
            })}

            {lowHpAlerts.slice(0, 4).map((item) => {
              const client = characters.find(
                (character) => character.id === item.characterId,
              )
              return (
                <div
                  key={`lowhp:${item.kind}:${item.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                      <HeartPulse className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                        {client?.name ?? 'Unknown client'}
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                          <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                          Low HP Workout
                        </span>
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                        {item.kind} · {item.title} · HP at workout{' '}
                        {item.hpAtWorkout != null ? `${item.hpAtWorkout}` : '—'} — review
                        recovery needs and advise rest or deload.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenReviewQueue}
                    className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                  >
                    Review
                  </button>
                </div>
              )
            })}

            {alertClients.slice(0, 4).map(({ character, vitality }) => (
              <div
                key={`alert:${character.id}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      vitality.label === 'Critical'
                        ? 'bg-rose-50 text-rose-600'
                        : 'bg-amber-50 text-amber-600'
                    }`}
                  >
                    {vitality.label === 'Critical' ? (
                      <HeartPulse className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Activity className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {character.name} · {vitality.label}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                      {vitality.overworked.reasons.length > 0
                        ? vitality.overworked.reasons.join(' · ')
                        : vitality.overworked.message}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenClient(character.id)}
                  className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                >
                  View Client
                </button>
              </div>
            ))}

            {pendingReviews.length === 0 &&
            pendingRedemptions.length === 0 &&
            alertClients.length === 0 &&
            lowHpAlerts.length === 0 ? (
              <div className="flex flex-col items-center px-5 py-10 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-3 text-sm font-medium text-slate-800">
                  All clear — no quick actions waiting
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Pending reviews, redemptions, and overworked alerts will appear here.
                </p>
              </div>
            ) : null}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Training Feed
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Live from the shared WorldState — contracts and independent logs.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenRoster}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 transition hover:text-teal-900"
            >
              Client Roster
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              No workout logs in the codex yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentLogs.map((log) => {
                const client = characters.find(
                  (character) => character.id === log.characterId,
                )
                const clientClass = classes.find(
                  (entry) => entry.id === client?.classId,
                )
                const sourceStyle =
                  log.source === 'independent'
                    ? 'border-indigo-200 bg-indigo-50 text-indigo-700'
                    : log.source === 'assigned'
                      ? 'border-teal-200 bg-teal-50 text-teal-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600'
                const status =
                  log.source === 'independent'
                    ? getLogReviewStatus(log)
                    : log.status === 'awaiting_judgment'
                      ? 'pending'
                      : log.status === 'needs_revision'
                        ? 'rejected'
                        : 'approved'
                const statusStyle =
                  status === 'pending'
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : status === 'rejected'
                      ? 'border-rose-200 bg-rose-50 text-rose-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                return (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-start justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {log.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {client?.name ?? 'Unknown client'}
                        </span>
                        {clientClass ? <span>· {clientClass.name}</span> : null}
                        <span>· {formatCoachDate(log.performedAt)}</span>
                        <span>· {log.totalSets} sets · {getWorkSummary(log)}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {log.lowHpWarning ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                          <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                          Low HP Workout
                        </span>
                      ) : null}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${sourceStyle}`}
                      >
                        {log.source}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${statusStyle}`}
                      >
                        {status}
                      </span>
                    </div>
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
