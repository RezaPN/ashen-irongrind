import { useMemo, useState } from 'react'
import {
  Download,
  RotateCcw,
  Search,
  ScrollText,
} from 'lucide-react'
import type {
  PointTransaction,
  PointTransactionType,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { calculateSouls } from '../../../store/souls'
import { getLevelInfo } from '../../../store/progression'
import { pushToast } from '../../../store/toastStore'
import {
  buildCsv,
  csvDateStamp,
  downloadCsv,
} from '../../../utils/csv'
import { ResetDemoModal } from '../../shared/ResetDemoModal'
import {
  formatCoachDateTime,
  getClientVitality,
  getComplianceSummary,
  getLogReviewStatus,
} from '../shared/coachHelpers'

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

const TYPE_LABELS: Record<PointTransactionType, string> = {
  workout_approval: 'Workout Approval',
  independent_workout: 'Independent Workout',
  quest: 'Quest',
  milestone: 'Milestone',
  consistency: 'Consistency',
  recovery: 'Recovery',
  nutrition: 'Nutrition',
  challenge: 'Challenge',
  rest: 'Rest',
  cosmetic_purchase: 'Cosmetic Purchase',
  reward: 'Reward Redemption',
  bonus: 'Bonus',
  penalty: 'Penalty',
  adjustment: 'Adjustment',
}

function localDateKey(iso: string): string {
  const date = new Date(iso)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function LedgerExportTab() {
  const pointTransactions = useWorldStore((state) => state.pointTransactions)
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const tiers = useWorldStore((state) => state.tiers)
  const trainers = useWorldStore((state) => state.trainers)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const personalRecords = useWorldStore((state) => state.personalRecords)

  const [clientFilter, setClientFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState<'all' | PointTransactionType>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [search, setSearch] = useState('')
  const [resetOpen, setResetOpen] = useState(false)

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase()
    return pointTransactions
      .filter((transaction) => {
        if (clientFilter !== 'all' && transaction.characterId !== clientFilter) {
          return false
        }
        if (typeFilter !== 'all' && transaction.type !== typeFilter) return false
        const dateKey = localDateKey(transaction.createdAt)
        if (dateFrom && dateKey < dateFrom) return false
        if (dateTo && dateKey > dateTo) return false
        if (query) {
          const haystack = [
            transaction.id,
            transaction.description,
            transaction.sourceId,
            transaction.idempotencyKey,
            transaction.approvedBy ?? '',
            transaction.reason ?? '',
          ]
            .join(' ')
            .toLowerCase()
          if (!haystack.includes(query)) return false
        }
        return true
      })
      .sort(
        (left, right) =>
          new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime(),
      )
  }, [pointTransactions, clientFilter, typeFilter, dateFrom, dateTo, search])

  const earned = filteredTransactions
    .filter((transaction) => transaction.amount > 0)
    .reduce((sum, transaction) => sum + transaction.amount, 0)
  const spent = filteredTransactions
    .filter((transaction) => transaction.amount < 0)
    .reduce((sum, transaction) => sum + Math.abs(transaction.amount), 0)
  const net = earned - spent

  const hasFilters =
    clientFilter !== 'all' ||
    typeFilter !== 'all' ||
    dateFrom.length > 0 ||
    dateTo.length > 0 ||
    search.trim().length > 0

  const clientName = (characterId: string) =>
    characters.find((character) => character.id === characterId)?.name ?? characterId

  const exportLedgerCsv = () => {
    const headers = [
      'Transaction ID',
      'Timestamp',
      'Client ID',
      'Client Name',
      'Type',
      'Amount',
      'Balance After',
      'Description',
      'Source Type',
      'Source ID',
      'Idempotency Key',
      'Approved By',
      'Reason',
    ]
    const rows = filteredTransactions.map((transaction) => [
      transaction.id,
      transaction.createdAt,
      transaction.characterId,
      clientName(transaction.characterId),
      transaction.type,
      transaction.amount,
      transaction.balanceAfter,
      transaction.description,
      transaction.sourceType,
      transaction.sourceId,
      transaction.idempotencyKey,
      transaction.approvedBy ?? '',
      transaction.reason ?? '',
    ])
    downloadCsv(
      `ashen-ledger-${csvDateStamp()}.csv`,
      buildCsv(headers, rows),
    )
    pushToast({
      tone: 'success',
      title: 'Ledger CSV exported',
      message: `${rows.length} immutable transactions written to CSV.`,
    })
  }

  const exportWorkoutsCsv = () => {
    const headers = [
      'Log ID',
      'Client',
      'Title',
      'Source',
      'Status',
      'Review Status',
      'Performed At',
      'Exercises',
      'Total Sets',
      'Total Volume (kg)',
      'Total Distance (km)',
      'Duration (min)',
      'Base Souls',
      'Souls Awarded',
      'XP Awarded',
      'Evidence Video URL',
      'Notes',
      'PRs Forged',
    ]
    const logs = [...workoutLogs].sort(
      (left, right) =>
        new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
    )
    const rows = logs.map((log) => {
      const reviewStatus =
        log.source === 'independent' ? getLogReviewStatus(log) : log.status
      const prCount = personalRecords.filter(
        (record) => record.sourceId === log.id,
      ).length
      return [
        log.id,
        clientName(log.characterId),
        log.title,
        log.source,
        log.status,
        reviewStatus,
        log.performedAt,
        log.exercises
          .map((exercise) => `${exercise.exerciseName} (${exercise.sets.length} sets)`)
          .join('; '),
        log.totalSets,
        log.totalVolumeKg,
        log.totalDistanceKm,
        log.durationMinutes,
        log.baseSouls,
        log.soulsAwarded,
        log.xpAwarded,
        log.evidenceVideoUrl ?? '',
        log.notes,
        prCount,
      ]
    })
    downloadCsv(
      `ashen-workouts-${csvDateStamp()}.csv`,
      buildCsv(headers, rows),
    )
    pushToast({
      tone: 'success',
      title: 'Workouts CSV exported',
      message: `${rows.length} workout logs written to CSV.`,
    })
  }

  const exportRosterCsv = () => {
    const headers = [
      'Client ID',
      'Name',
      'Email',
      'Class',
      'Oath',
      'Experience Tier',
      'Level',
      'XP',
      'HP Current',
      'HP Max',
      'Vitality',
      'Souls Balance',
      'Compliance %',
      'Compliant Check-ins',
      'Total Check-ins',
      'Pending Reviews',
      'Last Workout',
      'Trainer',
      'Program ID',
      'Joined At',
      'Is Demo',
    ]
    const rows = characters.map((character) => {
      const characterClass = classes.find((entry) => entry.id === character.classId)
      const tier = tiers.find((entry) => entry.id === character.tierId)
      const trainer = trainers.find((entry) => entry.id === character.trainerId)
      const levelInfo = getLevelInfo(character.xp)
      const vitality = getClientVitality(character, recoveryLogs)
      const checkIns = nutritionCheckIns.filter(
        (entry) => entry.characterId === character.id,
      )
      const compliance = getComplianceSummary(checkIns)
      const pendingContracts = workoutSubmissions.filter(
        (submission) =>
          submission.characterId === character.id && submission.status === 'pending',
      ).length
      const pendingGrind = workoutLogs.filter(
        (log) =>
          log.characterId === character.id &&
          log.source === 'independent' &&
          getLogReviewStatus(log) === 'pending',
      ).length
      const lastWorkout = [...workoutLogs]
        .filter((log) => log.characterId === character.id)
        .sort(
          (left, right) =>
            new Date(right.performedAt).getTime() -
            new Date(left.performedAt).getTime(),
        )[0]
      return [
        character.id,
        character.name,
        character.accountEmail,
        characterClass?.name ?? '',
        characterClass?.oathTitle ?? '',
        tier?.name ?? '',
        levelInfo.level,
        character.xp,
        character.hp.current,
        character.hp.max,
        vitality.label,
        calculateSouls(pointTransactions, character.id),
        compliance.percent ?? '',
        compliance.compliant,
        compliance.count,
        pendingContracts + pendingGrind,
        lastWorkout?.performedAt ?? '',
        trainer?.isLoneWanderer ? 'Lone Wanderer' : trainer?.name ?? '',
        character.programId ?? '',
        character.joinedAt,
        character.isDemo ? 'Yes' : 'No',
      ]
    })
    downloadCsv(`ashen-roster-${csvDateStamp()}.csv`, buildCsv(headers, rows))
    pushToast({
      tone: 'success',
      title: 'Roster CSV exported',
      message: `${rows.length} clients written to CSV.`,
    })
  }

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="ledger-client" className="mb-1.5 block text-xs font-medium text-slate-600">
                Client
              </label>
              <select
                id="ledger-client"
                value={clientFilter}
                onChange={(event) => setClientFilter(event.target.value)}
                className={INPUT_CLASS}
              >
                <option value="all">All clients</option>
                {characters.map((character) => (
                  <option key={character.id} value={character.id}>
                    {character.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ledger-type" className="mb-1.5 block text-xs font-medium text-slate-600">
                Type
              </label>
              <select
                id="ledger-type"
                value={typeFilter}
                onChange={(event) =>
                  setTypeFilter(event.target.value as 'all' | PointTransactionType)
                }
                className={INPUT_CLASS}
              >
                <option value="all">All types</option>
                {(Object.keys(TYPE_LABELS) as PointTransactionType[]).map((type) => (
                  <option key={type} value={type}>
                    {TYPE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ledger-from" className="mb-1.5 block text-xs font-medium text-slate-600">
                Date From
              </label>
              <input
                id="ledger-from"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="ledger-to" className="mb-1.5 block text-xs font-medium text-slate-600">
                Date To
              </label>
              <input
                id="ledger-to"
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label htmlFor="ledger-search" className="mb-1.5 block text-xs font-medium text-slate-600">
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="ledger-search"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="TX ID, description…"
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>
            </div>
          </div>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setClientFilter('all')
                setTypeFilter('all')
                setDateFrom('')
                setDateTo('')
                setSearch('')
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Transactions Shown</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {filteredTransactions.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            of {pointTransactions.length} immutable ledger entries
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Souls Earned</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
            +{earned.toLocaleString('en-US')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">positive ledger entries shown</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Souls Spent</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-rose-700 tabular-nums">
            -{spent.toLocaleString('en-US')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">cosmetics + rewards shown</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Net Movement</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
            {net >= 0 ? '+' : ''}
            {net.toLocaleString('en-US')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">read-only audit view</p>
        </div>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Data Export</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Excel-compatible CSV with UTF-8 BOM and RFC-style quoting.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportLedgerCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Ledger CSV ({filteredTransactions.length})
            </button>
            <button
              type="button"
              onClick={exportWorkoutsCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Workouts CSV
            </button>
            <button
              type="button"
              onClick={exportRosterCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export Roster CSV
            </button>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Immutable Point Ledger</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Read-only audit trail — every row is a TX entry with balance-after.
            </p>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600">
            {filteredTransactions.length} rows
          </span>
        </div>

        {filteredTransactions.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-slate-500">
            No ledger transactions match those filters.
          </p>
        ) : (
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                  <th className="px-5 py-2.5">TX ID</th>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Balance</th>
                  <th className="px-5 py-2.5">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((transaction: PointTransaction) => (
                  <tr key={transaction.id} className="align-top transition hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-mono text-[11px] whitespace-nowrap text-slate-700">
                      {transaction.id}
                    </td>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap text-slate-600">
                      {formatCoachDateTime(transaction.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">
                      {clientName(transaction.characterId)}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-slate-600">
                        {TYPE_LABELS[transaction.type]}
                      </span>
                    </td>
                    <td className="max-w-[300px] px-4 py-2.5 text-xs text-slate-700">
                      {transaction.description}
                    </td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-500">
                      <p>{transaction.sourceType}</p>
                      <p className="max-w-[140px] truncate font-mono text-[10px]">
                        {transaction.sourceId}
                      </p>
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums ${
                        transaction.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {transaction.amount >= 0 ? '+' : ''}
                      {transaction.amount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {transaction.balanceAfter}
                    </td>
                    <td className="px-5 py-2.5 text-[10px] leading-relaxed text-slate-500">
                      {transaction.approvedBy ? <p>by {transaction.approvedBy}</p> : null}
                      {transaction.reason ? <p>reason: {transaction.reason}</p> : null}
                      {!transaction.approvedBy && !transaction.reason ? '—' : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50/50 p-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Reset Demo Data</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Restore the seeded WorldState using the shared confirmation modal. This clears
            all local custom changes and returns to the Bonfire Gate.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Demo Data
        </button>
      </section>

      <ResetDemoModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        theme="light"
      />
    </div>
  )
}
