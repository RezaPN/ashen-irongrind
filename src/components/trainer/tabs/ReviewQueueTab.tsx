import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  CircleX,
  Clock,
  PlayCircle,
  Quote,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import type {
  PersonalRecord,
  TrainerFeedback,
  WorkoutLog,
  WorkoutSubmission,
  WorkoutType,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import {
  formatPersonalRecordValue,
  PR_TYPE_LABELS,
} from '../../../store/prs'
import { VideoEmbedPreview } from '../../client/shared/VideoEmbedPreview'
import {
  formatCoachDateTime,
  formatPerformedSet,
  getLogReviewStatus,
  getWarmupSummary,
  getWorkSummary,
} from '../shared/coachHelpers'

type QueueStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
type QueueKind = 'contract' | 'grind'
type KindFilter = 'ALL' | 'OATH' | 'GRIND'

interface QueueItem {
  id: string
  kind: QueueKind
  characterId: string
  title: string
  workoutType: WorkoutType
  status: QueueStatus
  occurredAt: string
  baseSouls: number
  awardedSouls: number | null
  evidenceVideoUrl: string | null
  feedback: TrainerFeedback | null
  rejectionReason: string | null
  log: WorkoutLog | null
  submission: WorkoutSubmission | null
}

const STATUS_META: Record<
  QueueStatus,
  { label: string; className: string }
> = {
  PENDING: {
    label: 'Pending',
    className: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  APPROVED: {
    label: 'Approved',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  REJECTED: {
    label: 'Revision',
    className: 'border-rose-200 bg-rose-50 text-rose-700',
  },
}

function buildQueueItems(
  submissions: readonly WorkoutSubmission[],
  logs: readonly WorkoutLog[],
): QueueItem[] {
  const items: QueueItem[] = []

  for (const submission of submissions) {
    const log =
      (submission.workoutLogId
        ? logs.find((entry) => entry.id === submission.workoutLogId)
        : undefined) ?? logs.find((entry) => entry.submissionId === submission.id) ?? null
    items.push({
      id: submission.id,
      kind: 'contract',
      characterId: submission.characterId,
      title: submission.workoutTitle,
      workoutType: submission.workoutType,
      status:
        submission.status === 'pending'
          ? 'PENDING'
          : submission.status === 'approved'
            ? 'APPROVED'
            : 'REJECTED',
      occurredAt: submission.submittedAt,
      baseSouls: submission.baseSouls,
      awardedSouls: submission.approvedSouls,
      evidenceVideoUrl: submission.evidenceVideoUrl,
      feedback: submission.trainerFeedback,
      rejectionReason: submission.rejectionReason,
      log,
      submission,
    })
  }

  for (const log of logs) {
    if (log.source !== 'independent') continue
    const reviewStatus = getLogReviewStatus(log)
    items.push({
      id: log.id,
      kind: 'grind',
      characterId: log.characterId,
      title: log.title,
      workoutType: log.workoutType,
      status:
        reviewStatus === 'pending'
          ? 'PENDING'
          : reviewStatus === 'approved'
            ? 'APPROVED'
            : 'REJECTED',
      occurredAt: log.performedAt,
      baseSouls: log.baseSouls,
      awardedSouls: log.soulsAwarded,
      evidenceVideoUrl: log.evidenceVideoUrl,
      feedback: log.trainerFeedback ?? null,
      rejectionReason: log.rejectionReason ?? null,
      log,
      submission: null,
    })
  }

  return items.sort(
    (left, right) =>
      new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime(),
  )
}

interface ResultBanner {
  tone: 'ok' | 'warn' | 'err'
  text: string
}

interface ReviewItemCardProps {
  item: QueueItem
  clientName: string
  prs: PersonalRecord[]
}

function ReviewItemCard({ item, clientName, prs }: ReviewItemCardProps) {
  const approveWorkoutSubmission = useWorldStore(
    (state) => state.approveWorkoutSubmission,
  )
  const requestSubmissionRevision = useWorldStore(
    (state) => state.requestSubmissionRevision,
  )
  const reviewIndependentWorkout = useWorldStore(
    (state) => state.reviewIndependentWorkout,
  )

  const [feedback, setFeedback] = useState('')
  const [evidenceOpen, setEvidenceOpen] = useState(false)
  const [result, setResult] = useState<ResultBanner | null>(null)

  const statusMeta = STATUS_META[item.status]
  const isPending = item.status === 'PENDING'
  const isContract = item.kind === 'contract'
  const log = item.log
  const warmup = log ? getWarmupSummary(log) : { total: 0, completed: 0 }
  const hasExerciseEvidence =
    log?.exercises.some((exercise) => Boolean(exercise.evidenceVideoUrl)) ?? false
  const lowHpWarning = Boolean(
    item.log?.lowHpWarning || item.submission?.lowHpWarning,
  )
  const hpAtWorkout = item.log?.hpAtWorkout ?? item.submission?.hpAtWorkout

  const announce = (next: ResultBanner) => {
    setResult(next)
    if (next.tone === 'ok') {
      pushToast({ tone: 'success', title: isContract ? 'Submission approved' : 'Grind verified', message: next.text })
    } else if (next.tone === 'warn') {
      pushToast({ tone: 'info', title: 'Review status', message: next.text })
    } else {
      pushToast({ tone: 'error', title: 'Review action blocked', message: next.text })
    }
  }

  const handleApprove = () => {
    const text = feedback.trim()
    if (!text) {
      setResult({ tone: 'err', text: 'Enter trainer feedback before approving.' })
      return
    }

    if (isContract && item.submission) {
      const outcome = approveWorkoutSubmission({
        submissionId: item.submission.id,
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        feedback: text,
        bonusSouls: 0,
      })
      if (outcome.status === 'approved') {
        announce({
          tone: 'ok',
          text: `Approved: +${outcome.soulsAwarded} Souls and +${outcome.xpAwarded} XP recorded (TX ${outcome.transactionId ?? '—'}).`,
        })
      } else if (outcome.status === 'already_approved') {
        announce({
          tone: 'warn',
          text: 'Idempotency guard: this submission was already approved. 0 Souls and 0 XP granted.',
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Approval could not be completed.' })
      }
      return
    }

    if (item.log) {
      const outcome = reviewIndependentWorkout({
        logId: item.log.id,
        decision: 'approve',
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        feedback: text,
      })
      if (outcome.ok) {
        announce({
          tone: outcome.duplicate ? 'warn' : 'ok',
          text: outcome.duplicate
            ? 'Already verified — no extra Souls, XP, stats, or PRs were granted.'
            : 'Wandering Grind verified. Rewards were already forged at log time — no duplicate grants.',
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Verification failed.' })
      }
    }
  }

  const handleRequestRevision = () => {
    const text = feedback.trim()
    if (!text) {
      setResult({
        tone: 'err',
        text: 'Write feedback or a revision reason before requesting a revision.',
      })
      return
    }

    if (isContract && item.submission) {
      const outcome = requestSubmissionRevision({
        submissionId: item.submission.id,
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        reason: text,
        feedback: text,
      })
      if (outcome.ok) {
        announce({
          tone: outcome.duplicate ? 'warn' : 'warn',
          text: outcome.duplicate
            ? 'Revision was already requested for this submission.'
            : 'Revision requested — no Souls or XP granted. The client can re-enter Battle Mode.',
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Revision request failed.' })
      }
      return
    }

    if (item.log) {
      const outcome = reviewIndependentWorkout({
        logId: item.log.id,
        decision: 'reject',
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        feedback: text,
        reason: text,
      })
      if (outcome.ok) {
        announce({
          tone: 'warn',
          text: outcome.duplicate
            ? 'Revision was already requested for this independent log.'
            : 'Revision requested for the independent log.',
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Revision request failed.' })
      }
    }
  }

  const handleVerifyIdempotency = () => {
    const text = item.feedback?.comment ?? 'Idempotency verification.'
    if (isContract && item.submission) {
      const outcome = approveWorkoutSubmission({
        submissionId: item.submission.id,
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        feedback: text,
        bonusSouls: 0,
      })
      if (outcome.status === 'already_approved') {
        announce({
          tone: 'warn',
          text: 'Idempotency guard triggered: already approved — 0 Souls and 0 XP granted.',
        })
      } else if (outcome.status === 'approved') {
        announce({
          tone: 'ok',
          text: `Approved: +${outcome.soulsAwarded} Souls and +${outcome.xpAwarded} XP recorded.`,
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Verification failed.' })
      }
      return
    }
    if (item.log) {
      const outcome = reviewIndependentWorkout({
        logId: item.log.id,
        decision: 'approve',
        trainerId: 'coach-console',
        trainerName: 'Coach Console',
        feedback: text,
      })
      if (outcome.ok) {
        announce({
          tone: 'warn',
          text: 'Idempotency guard: already verified — no extra rewards granted.',
        })
      } else {
        announce({ tone: 'err', text: outcome.error ?? 'Verification failed.' })
      }
    }
  }

  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.className}`}
              >
                {item.status === 'PENDING' ? (
                  <Clock className="h-3 w-3" aria-hidden="true" />
                ) : item.status === 'APPROVED' ? (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <CircleX className="h-3 w-3" aria-hidden="true" />
                )}
                {statusMeta.label}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
                  isContract
                    ? 'border-teal-200 bg-teal-50 text-teal-700'
                    : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                }`}
              >
                {isContract ? 'Oath Contract' : 'Wandering Grind'}
              </span>
              {lowHpWarning ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                  <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                  Low HP Workout
                  {hpAtWorkout != null ? ` · ${hpAtWorkout} HP` : ''}
                </span>
              ) : null}
              <span className="text-xs text-slate-500">
                {clientName} · {formatCoachDateTime(item.occurredAt)}
              </span>
            </div>
            <h3 className="mt-2 text-base font-semibold text-slate-900">{item.title}</h3>
            {log ? (
              <p className="mt-0.5 text-xs text-slate-500">
                {log.totalSets} working sets · {getWorkSummary(log)} ·{' '}
                {log.workoutType}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-slate-500">{item.workoutType}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-600">
              {item.baseSouls} base Souls
            </span>
            {item.awardedSouls != null && item.awardedSouls > 0 ? (
              <span className="font-mono text-[11px] text-emerald-700">
                +{item.awardedSouls} Souls {isPending ? 'forged' : 'awarded'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="space-y-4 px-5 py-4">
        {log || prs.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {log ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  warmup.total === 0
                    ? 'border-slate-200 bg-slate-50 text-slate-600'
                    : warmup.completed === warmup.total
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                {warmup.total === 0
                  ? 'No warm-up sets'
                  : `Warm-up ${warmup.completed}/${warmup.total} completed`}
              </span>
            ) : null}
            {prs.map((record) => (
              <span
                key={record.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800"
              >
                PR · {record.exerciseName} {PR_TYPE_LABELS[record.recordType]}{' '}
                {formatPersonalRecordValue(record)}
              </span>
            ))}
          </div>
        ) : null}

        {log && log.exercises.length > 0 ? (
          <div className="space-y-2.5">
            {log.exercises.map((exercise, index) => {
              const completedSets = exercise.sets.filter((set) => set.completed)
              return (
                <div
                  key={`${exercise.exerciseId}-${index}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5"
                >
                  <p className="text-xs font-semibold text-slate-800">
                    {exercise.exerciseName}
                    {completedSets.length !== exercise.sets.length ? (
                      <span className="ml-2 font-normal text-slate-500">
                        ({completedSets.length}/{exercise.sets.length} sets logged)
                      </span>
                    ) : null}
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {(completedSets.length > 0 ? completedSets : exercise.sets).map((set) => (
                      <li
                        key={set.id}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] ${
                          set.isWarmup
                            ? 'border-slate-200 bg-white text-slate-500'
                            : 'border-teal-200 bg-teal-50/70 text-slate-800'
                        }`}
                      >
                        {set.label ? (
                          <span className="font-sans text-[10px] font-semibold tracking-wide text-slate-500 uppercase">
                            {set.label}
                          </span>
                        ) : null}
                        <span>{formatPerformedSet(set)}</span>
                      </li>
                    ))}
                  </ul>
                  {exercise.evidenceVideoUrl ? (
                    <div className="mt-2.5 max-w-xl rounded-lg border border-slate-200 bg-white p-2.5">
                      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                        <PlayCircle className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                        Form-Check Video · {exercise.exerciseName}
                      </p>
                      <VideoEmbedPreview
                        url={exercise.evidenceVideoUrl}
                        title={`Form-check video for ${exercise.exerciseName}`}
                        theme="light"
                      />
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
            No detailed set log is linked to this submission.
          </p>
        )}

        {item.evidenceVideoUrl ? (
          <div>
            <button
              type="button"
              aria-expanded={evidenceOpen}
              onClick={() => setEvidenceOpen((open) => !open)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              <PlayCircle className="h-4 w-4 text-teal-600" aria-hidden="true" />
              {evidenceOpen ? 'Hide Evidence Video' : 'Preview Evidence Video'}
            </button>
            {evidenceOpen ? (
              <div className="mt-3 max-w-xl">
                <VideoEmbedPreview
                  url={item.evidenceVideoUrl}
                  title={`Evidence video for ${item.title}`}
                  theme="light"
                />
              </div>
            ) : null}
          </div>
        ) : hasExerciseEvidence ? null : (
          <p className="text-xs text-slate-500">No evidence video attached.</p>
        )}

        {!isPending ? (
          <div
            className={`rounded-lg border px-4 py-3 ${
              item.status === 'APPROVED'
                ? 'border-emerald-200 bg-emerald-50/60'
                : 'border-rose-200 bg-rose-50/60'
            }`}
          >
            {item.feedback ? (
              <div className="flex items-start gap-2.5">
                <Quote
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    item.status === 'APPROVED' ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
                    Trainer Feedback
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-slate-800 italic">
                    “{item.feedback.comment}”
                  </p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {item.feedback.trainerName} ·{' '}
                    {formatCoachDateTime(item.feedback.reviewedAt)}
                    {item.status === 'APPROVED' && item.awardedSouls != null
                      ? ` · +${item.awardedSouls} Souls awarded`
                      : ''}
                  </p>
                </div>
              </div>
            ) : null}
            {item.rejectionReason ? (
              <p className="mt-2 text-xs font-medium text-rose-700">
                Revision reason: {item.rejectionReason}
              </p>
            ) : null}
            {item.status === 'APPROVED' ? (
              <button
                type="button"
                onClick={handleVerifyIdempotency}
                className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                Verify idempotent approval
              </button>
            ) : null}
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <label
              htmlFor={`review-feedback-${item.kind}-${item.id}`}
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Trainer Feedback {isContract ? '(required for approval / revision)' : '(verification or revision notes)'}
            </label>
            <textarea
              id={`review-feedback-${item.kind}-${item.id}`}
              rows={3}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              placeholder={
                isContract
                  ? 'Review bracing, depth, cues, and what to keep or fix…'
                  : 'Review the independent session and leave a cue…'
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 transition focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleApprove}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Approve
              </button>
              <button
                type="button"
                onClick={handleRequestRevision}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
              >
                <CircleX className="h-3.5 w-3.5" aria-hidden="true" />
                Request Revision
              </button>
              <span className="text-[11px] text-slate-500">
                {isContract
                  ? 'Approve posts Souls + XP once via the centralized idempotent helper.'
                  : 'Rewards were already forged at log time; verifying never grants them twice.'}
              </span>
            </div>
          </div>
        )}

        {result ? (
          <p
            role="status"
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
              result.tone === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : result.tone === 'warn'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {result.tone === 'err' ? (
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            {result.text}
          </p>
        ) : null}
      </div>
    </article>
  )
}

export function ReviewQueueTab() {
  const characters = useWorldStore((state) => state.characters)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const personalRecords = useWorldStore((state) => state.personalRecords)

  const [statusFilter, setStatusFilter] = useState<QueueStatus>('PENDING')
  const [kindFilter, setKindFilter] = useState<KindFilter>('ALL')

  const allItems = useMemo(
    () => buildQueueItems(workoutSubmissions, workoutLogs),
    [workoutSubmissions, workoutLogs],
  )

  const counts: Record<QueueStatus, number> = {
    PENDING: allItems.filter((item) => item.status === 'PENDING').length,
    APPROVED: allItems.filter((item) => item.status === 'APPROVED').length,
    REJECTED: allItems.filter((item) => item.status === 'REJECTED').length,
  }

  const filteredItems = allItems.filter((item) => {
    if (item.status !== statusFilter) return false
    if (kindFilter === 'OATH' && item.kind !== 'contract') return false
    if (kindFilter === 'GRIND' && item.kind !== 'grind') return false
    return true
  })

  const statusOptions: QueueStatus[] = ['PENDING', 'APPROVED', 'REJECTED']
  const kindOptions: Array<{ value: KindFilter; label: string }> = [
    { value: 'ALL', label: 'All Reviews' },
    { value: 'OATH', label: 'Oath Contracts' },
    { value: 'GRIND', label: 'Wandering Grind' },
  ]

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {statusOptions.map((status) => {
              const active = statusFilter === status
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(status)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-teal-700 bg-teal-700 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {status === 'PENDING'
                    ? 'PENDING'
                    : status === 'APPROVED'
                      ? 'APPROVED'
                      : 'REJECTED'}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {counts[status]}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {kindOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={kindFilter === option.value}
                onClick={() => setKindFilter(option.value)}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition ${
                  kindFilter === option.value
                    ? 'border-slate-800 bg-slate-800 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            No {statusFilter.toLowerCase()} reviews in this queue
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Switch the status filter or try All Reviews.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const client = characters.find(
              (character) => character.id === item.characterId,
            )
            const prs = item.log
              ? personalRecords.filter(
                  (record) =>
                    record.characterId === item.characterId &&
                    record.sourceId === item.log?.id,
                )
              : []
            return (
              <ReviewItemCard
                key={`${item.kind}:${item.id}`}
                item={item}
                clientName={client?.name ?? 'Unknown client'}
                prs={prs}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
