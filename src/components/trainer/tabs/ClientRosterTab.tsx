import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  Apple,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Eye,
  HeartPulse,
  Search,
  ScrollText,
  TriangleAlert,
  X,
} from 'lucide-react'
import type { Character } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { getLevelInfo } from '../../../store/progression'
import {
  clientInitials,
  formatCoachDate,
  formatCoachShortDate,
  getClientVitality,
  getComplianceSummary,
  getLogReviewStatus,
  getWorkSummary,
  type CoachVitality,
} from '../shared/coachHelpers'

interface ClientRosterTabProps {
  detailCharacterId: string | null
  onOpenDetail: (characterId: string) => void
  onCloseDetail: () => void
}

const VITALITY_OPTIONS: Array<{ value: 'all' | CoachVitality; label: string }> = [
  { value: 'all', label: 'All vitality states' },
  { value: 'Fresh', label: 'Fresh' },
  { value: 'Caution', label: 'Caution' },
  { value: 'Critical', label: 'Critical' },
]

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

export function ClientRosterTab({
  detailCharacterId,
  onOpenDetail,
  onCloseDetail,
}: ClientRosterTabProps) {
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const tiers = useWorldStore((state) => state.tiers)
  const trainers = useWorldStore((state) => state.trainers)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)

  const [search, setSearch] = useState('')
  const [classFilter, setClassFilter] = useState('all')
  const [tierFilter, setTierFilter] = useState('all')
  const [vitalityFilter, setVitalityFilter] = useState<'all' | CoachVitality>('all')

  const rows = useMemo(() => {
    return characters.map((character) => {
      const characterClass = classes.find((entry) => entry.id === character.classId)
      const tier = tiers.find((entry) => entry.id === character.tierId)
      const trainer = trainers.find((entry) => entry.id === character.trainerId)
      const levelInfo = getLevelInfo(character.xp)
      const vitality = getClientVitality(character, recoveryLogs)
      const checkIns = nutritionCheckIns
        .filter((entry) => entry.characterId === character.id)
        .sort((left, right) => right.date.localeCompare(left.date))
      const compliance = getComplianceSummary(checkIns)
      const characterLogs = workoutLogs
        .filter((log) => log.characterId === character.id)
        .sort(
          (left, right) =>
            new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
        )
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
      return {
        character,
        characterClass,
        tier,
        trainer,
        levelInfo,
        vitality,
        compliance,
        checkIns,
        logs: characterLogs,
        lastWorkout: characterLogs[0] ?? null,
        pendingCount: pendingContracts + pendingGrind,
      }
    })
  }, [
    characters,
    classes,
    tiers,
    trainers,
    recoveryLogs,
    nutritionCheckIns,
    workoutSubmissions,
    workoutLogs,
  ])

  const filteredRows = rows.filter((row) => {
    const query = search.trim().toLowerCase()
    if (query) {
      const haystack = [
        row.character.name,
        row.character.accountEmail,
        row.characterClass?.name ?? '',
        row.characterClass?.oathTitle ?? '',
        row.trainer?.name ?? '',
      ]
        .join(' ')
        .toLowerCase()
      if (!haystack.includes(query)) return false
    }
    if (classFilter !== 'all' && row.character.classId !== classFilter) return false
    if (tierFilter !== 'all' && row.character.tierId !== tierFilter) return false
    if (vitalityFilter !== 'all' && row.vitality.label !== vitalityFilter) return false
    return true
  })

  const hasFilters =
    search.trim().length > 0 ||
    classFilter !== 'all' ||
    tierFilter !== 'all' ||
    vitalityFilter !== 'all'

  const detailCharacter = detailCharacterId
    ? characters.find((character) => character.id === detailCharacterId) ?? null
    : null

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[220px] flex-1">
            <label
              htmlFor="roster-search"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Search clients
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="roster-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, email, class, trainer…"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
          </div>
          <div className="w-full sm:w-40">
            <label htmlFor="roster-class" className="mb-1.5 block text-xs font-medium text-slate-600">
              Class / Oath
            </label>
            <select
              id="roster-class"
              value={classFilter}
              onChange={(event) => setClassFilter(event.target.value)}
              className={INPUT_CLASS}
            >
              <option value="all">All classes</option>
              {classes.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-36">
            <label htmlFor="roster-tier" className="mb-1.5 block text-xs font-medium text-slate-600">
              Experience Tier
            </label>
            <select
              id="roster-tier"
              value={tierFilter}
              onChange={(event) => setTierFilter(event.target.value)}
              className={INPUT_CLASS}
            >
              <option value="all">All tiers</option>
              {tiers.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-44">
            <label htmlFor="roster-vitality" className="mb-1.5 block text-xs font-medium text-slate-600">
              Vitality
            </label>
            <select
              id="roster-vitality"
              value={vitalityFilter}
              onChange={(event) =>
                setVitalityFilter(event.target.value as 'all' | CoachVitality)
              }
              className={INPUT_CLASS}
            >
              {VITALITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setClassFilter('all')
                setTierFilter('all')
                setVitalityFilter('all')
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Client Roster</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Searchable roster with level, vitality, compliance, recent training, and pending reviews.
            </p>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600">
            {filteredRows.length} of {characters.length} clients
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No clients match those filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Clear a filter or try another search term.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                  <th className="px-5 py-2.5">Client Name</th>
                  <th className="px-4 py-2.5">Class / Oath</th>
                  <th className="px-4 py-2.5">Experience Tier</th>
                  <th className="px-4 py-2.5">Level</th>
                  <th className="px-4 py-2.5">HP / Vitality</th>
                  <th className="px-4 py-2.5">Compliance</th>
                  <th className="px-4 py-2.5">Last Workout</th>
                  <th className="px-4 py-2.5 text-center">Pending</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRows.map((row) => {
                  const {
                    character,
                    characterClass,
                    tier,
                    trainer,
                    levelInfo,
                    vitality,
                    compliance,
                    lastWorkout,
                    pendingCount,
                  } = row
                  return (
                    <tr key={character.id} className="align-middle transition hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                            style={{ backgroundColor: characterClass?.accent ?? '#475569' }}
                          >
                            {clientInitials(character.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900">
                              {character.name}
                              {character.isDemo ? (
                                <span className="ml-2 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium tracking-wide text-slate-500 uppercase">
                                  Demo
                                </span>
                              ) : null}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-slate-500">
                              {character.accountEmail}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-slate-800">
                          {characterClass?.oathTitle ?? characterClass?.name ?? '—'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {characterClass ? `${characterClass.name} · ${characterClass.focusLabel}` : ''}
                          {trainer
                            ? ` · ${trainer.isLoneWanderer ? 'Lone Wanderer' : trainer.name}`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800">{tier?.name ?? '—'}</p>
                        <p className="text-xs text-slate-500">
                          {tier ? `${tier.subtitle} · ${tier.sessionsPerWeek}× / week` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-sm font-semibold text-slate-800">
                          Lv {levelInfo.level}
                        </p>
                        <p className="text-xs text-slate-500">
                          {character.xp.toLocaleString('en-US')} XP
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-700 tabular-nums">
                            {character.hp.current}/{character.hp.max}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${vitality.badgeClassName}`}
                          >
                            {vitality.label === 'Critical' ? (
                              <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                            ) : vitality.label === 'Caution' ? (
                              <Activity className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <HeartPulse className="h-3 w-3" aria-hidden="true" />
                            )}
                            {vitality.label}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              vitality.label === 'Critical'
                                ? 'bg-rose-500'
                                : vitality.label === 'Caution'
                                  ? 'bg-amber-500'
                                  : 'bg-teal-600'
                            }`}
                            style={{
                              width: `${Math.max(0, Math.min(100, (character.hp.current / Math.max(1, character.hp.max)) * 100))}%`,
                            }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
                          {compliance.percent !== null ? `${compliance.percent}%` : '—'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {compliance.count > 0
                            ? `${compliance.compliant}/${compliance.count} compliant`
                            : 'No check-ins'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {lastWorkout ? (
                          <>
                            <p className="text-sm text-slate-800">
                              {formatCoachDate(lastWorkout.performedAt)}
                            </p>
                            <p className="max-w-[180px] truncate text-xs text-slate-500">
                              {lastWorkout.title}
                            </p>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">No workouts yet</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {pendingCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                            <CalendarDays className="h-3 w-3" aria-hidden="true" />
                            {pendingCount}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(character.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View Client Detail
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {detailCharacter ? (
        <ClientDetailDrawer
          key={detailCharacter.id}
          character={detailCharacter}
          onClose={onCloseDetail}
        />
      ) : null}
    </div>
  )
}

interface ClientDetailDrawerProps {
  character: Character
  onClose: () => void
}

function ClientDetailDrawer({ character, onClose }: ClientDetailDrawerProps) {
  const classes = useWorldStore((state) => state.classes)
  const tiers = useWorldStore((state) => state.tiers)
  const trainers = useWorldStore((state) => state.trainers)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const workoutSubmissions = useWorldStore((state) => state.workoutSubmissions)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const selectCharacter = useWorldStore((state) => state.selectCharacter)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const characterClass = classes.find((entry) => entry.id === character.classId)
  const tier = tiers.find((entry) => entry.id === character.tierId)
  const trainer = trainers.find((entry) => entry.id === character.trainerId)
  const levelInfo = getLevelInfo(character.xp)
  const vitality = getClientVitality(character, recoveryLogs)
  const checkIns = nutritionCheckIns
    .filter((entry) => entry.characterId === character.id)
    .sort((left, right) => right.date.localeCompare(left.date))
  const compliance = getComplianceSummary(checkIns)
  const logs = workoutLogs
    .filter((log) => log.characterId === character.id)
    .sort(
      (left, right) =>
        new Date(right.performedAt).getTime() - new Date(left.performedAt).getTime(),
    )
  const recentLogs = logs.slice(0, 5)
  const characterRecovery = recoveryLogs
    .filter((log) => log.characterId === character.id)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
    .slice(0, 5)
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
  const hpPercent = Math.max(
    0,
    Math.min(100, (character.hp.current / Math.max(1, character.hp.max)) * 100),
  )

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      <button
        type="button"
        aria-label="Close client detail overlay"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/30 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Client detail for ${character.name}`}
        className="relative flex h-full w-full max-w-lg flex-col overflow-hidden border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
              style={{ backgroundColor: characterClass?.accent ?? '#475569' }}
            >
              {clientInitials(character.name)}
            </span>
            <div>
              <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500 uppercase">
                Client Detail
              </p>
              <h2 className="text-lg font-semibold text-slate-900">{character.name}</h2>
              <p className="text-xs text-slate-500">
                {character.accountEmail} · Lv {levelInfo.level} · {tier?.name ?? '—'} tier
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {characterClass?.oathTitle ?? 'Unsworn'} ·{' '}
                {trainer?.isLoneWanderer ? 'Lone Wanderer' : trainer?.name ?? 'No trainer'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close client detail"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => selectCharacter(character.id)}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
            >
              Switch to Client View
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
              <ScrollText className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              Pending reviews: {pendingContracts + pendingGrind}
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Vitality &amp; Recovery
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${vitality.badgeClassName}`}
              >
                {vitality.label}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm">
              <span className="font-mono text-slate-800">
                {character.hp.current} / {character.hp.max} HP
              </span>
              <span className="text-xs text-slate-500">
                {tier?.name ?? '—'} tier capacity
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${
                  vitality.label === 'Critical'
                    ? 'bg-rose-500'
                    : vitality.label === 'Caution'
                      ? 'bg-amber-500'
                      : 'bg-teal-600'
                }`}
                style={{ width: `${hpPercent}%` }}
              />
            </div>
            {vitality.overworked.level !== 'none' ? (
              <div
                className={`mt-3 rounded-lg border px-3 py-2.5 text-xs ${
                  vitality.label === 'Critical'
                    ? 'border-rose-200 bg-rose-50 text-rose-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                <p className="font-semibold">{vitality.overworked.title}</p>
                <p className="mt-1 leading-relaxed">{vitality.overworked.message}</p>
                {vitality.overworked.reasons.length > 0 ? (
                  <p className="mt-1 text-[11px] opacity-80">
                    {vitality.overworked.reasons.join(' · ')}
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Vessel steady — no overworked or injury alerts.
              </p>
            )}
            <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <Apple className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
              Nutrition compliance:{' '}
              <span className="font-semibold text-slate-800">
                {compliance.percent !== null ? `${compliance.percent}%` : '—'}
              </span>
              {compliance.count > 0 ? (
                <span className="text-slate-400">
                  ({compliance.compliant}/{compliance.count} compliant)
                </span>
              ) : null}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Recent Logs
            </h3>
            {recentLogs.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No training logs yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {recentLogs.map((log) => {
                  const status =
                    log.source === 'independent'
                      ? getLogReviewStatus(log)
                      : log.status === 'awaiting_judgment'
                        ? 'pending'
                        : log.status === 'needs_revision'
                          ? 'rejected'
                          : 'approved'
                  return (
                    <li key={log.id} className="py-2.5 first:pt-1 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-medium text-slate-800">{log.title}</p>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-semibold tracking-wide uppercase ${
                            status === 'pending'
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : status === 'rejected'
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatCoachDate(log.performedAt)} · {log.source} ·{' '}
                        {log.totalSets} sets · {getWorkSummary(log)}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Recovery &amp; Injury Notes
            </h3>
            {characterRecovery.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No recovery logs recorded.</p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100">
                {characterRecovery.map((log) => (
                  <li key={log.id} className="py-2.5 first:pt-1 last:pb-0">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-800">
                        {formatCoachShortDate(`${log.date}T12:00:00`)} · Readiness{' '}
                        {log.readinessScore}/100
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Sleep {log.sleepHours}h · Soreness {log.soreness}/10 · Fatigue{' '}
                        {log.fatigue}/10
                      </span>
                    </div>
                    {log.painNotes ? (
                      <p className="mt-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                        Pain / injury: {log.painNotes}
                      </p>
                    ) : null}
                    {log.notes ? (
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        “{log.notes}”
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </aside>
    </div>
  )
}
