import type { WorkoutSubmission } from '../../../types'

export type ContractStatus =
  | 'UNFINISHED'
  | 'AWAITING JUDGMENT'
  | 'FORGED / VERIFIED'
  | 'NEEDS REVISION'

export interface ContractStatusInfo {
  status: ContractStatus
  submission: WorkoutSubmission | null
  badgeClassName: string
  dotClassName: string
}

export function getSessionContractStatus(
  submissions: readonly WorkoutSubmission[],
  characterId: string,
  sessionId: string,
): ContractStatusInfo {
  const latest = submissions
    .filter(
      (submission) =>
        submission.characterId === characterId &&
        submission.sessionId === sessionId,
    )
    .sort(
      (left, right) =>
        new Date(right.submittedAt).getTime() - new Date(left.submittedAt).getTime(),
    )[0]

  if (!latest) {
    return {
      status: 'UNFINISHED',
      submission: null,
      badgeClassName: 'border-white/12 bg-white/[0.03] text-bone-400',
      dotClassName: 'bg-bone-600',
    }
  }

  if (latest.status === 'pending') {
    return {
      status: 'AWAITING JUDGMENT',
      submission: latest,
      badgeClassName: 'border-gold-400/35 bg-gold-400/10 text-gold-200',
      dotClassName: 'bg-gold-300',
    }
  }

  if (latest.status === 'approved') {
    return {
      status: 'FORGED / VERIFIED',
      submission: latest,
      badgeClassName: 'border-tide-400/35 bg-tide-400/10 text-tide-300',
      dotClassName: 'bg-tide-400',
    }
  }

  return {
    status: 'NEEDS REVISION',
    submission: latest,
    badgeClassName: 'border-crimson-500/40 bg-crimson-500/10 text-crimson-300',
    dotClassName: 'bg-crimson-400',
  }
}
