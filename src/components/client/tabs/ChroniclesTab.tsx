import { useState, type ReactNode } from 'react'
import {
  Activity,
  Apple,
  BarChart3,
  CalendarDays,
  Coins,
  Dumbbell,
  Flame,
  Plus,
  Scale,
  Target,
  TrendingUp,
  Trophy,
  type LucideIcon,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { AttributeKey } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import {
  buildSoulsSeries,
  getCharacterTransactions,
  selectCharacterSouls,
} from '../../../store/souls'
import {
  getBodyWeightSeries,
  getConsistencyCalendar,
  getE1rmSeries,
  getMuscleDistribution,
  getWeeklyVolumeSeries,
  getWeightedExerciseOptions,
  type ConsistencyRange,
} from '../../../store/analytics'
import {
  formatPersonalRecordValue,
  PR_TYPE_LABELS,
} from '../../../store/prs'
import {
  addDays,
  formatShortDateKey,
  getWeekKey,
  parseDateKey,
  toDateKey,
} from '../../../utils/date'
import { pushToast } from '../../../store/toastStore'
import { SoulsLedgerCard } from '../dashboard/SoulsLedgerCard'
import { useActiveCharacter } from '../shared/useActiveCharacter'

const ATTRIBUTE_KEYS: AttributeKey[] = ['STR', 'END', 'AGI', 'GRIP', 'POSTURE']

const TOOLTIP_STYLE = {
  backgroundColor: '#17130f',
  border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 10,
  fontSize: 11,
  color: '#f2ebdf',
}

const AXIS_TICK = { fill: '#7b7063', fontSize: 10 }

const PIE_COLORS = ['#ff8b3d', '#edb552', '#58c9ba', '#e2604f', '#9d7be8', '#c8bbaa']

const RANGE_OPTIONS: Array<{ value: ConsistencyRange; label: string }> = [
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: '90d', label: '90d' },
  { value: 'all', label: 'All Time' },
]

const HEAT_LEVEL_COLORS = [
  'rgba(255,255,255,0.045)',
  'rgba(242,101,34,0.28)',
  'rgba(242,101,34,0.5)',
  'rgba(242,101,34,0.74)',
  'rgba(255,139,61,0.96)',
]

function ChartCard({
  title,
  subtitle,
  icon: Icon,
  children,
  action,
}: {
  title: string
  subtitle?: string
  icon: LucideIcon
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-ember-300">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
              {title}
            </h3>
            {subtitle ? <p className="mt-0.5 text-[11px] text-bone-500">{subtitle}</p> : null}
          </div>
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function ChroniclesTab() {
  const ctx = useActiveCharacter()
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const bodyWeightLogs = useWorldStore((state) => state.bodyWeightLogs)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const pointTransactions = useWorldStore((state) => state.pointTransactions)
  const personalRecords = useWorldStore((state) => state.personalRecords)
  const logBodyWeight = useWorldStore((state) => state.logBodyWeight)

  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null)
  const [weightInput, setWeightInput] = useState('')
  const [weightError, setWeightError] = useState<string | null>(null)
  const [consistencyRange, setConsistencyRange] = useState<ConsistencyRange>('30d')

  if (!ctx) return null
  const { character, accent } = ctx

  const maxAttribute = Math.max(
    40,
    ...ATTRIBUTE_KEYS.map((key) => character.attributes[key] + 5),
  )
  const radarData = ATTRIBUTE_KEYS.map((key) => ({
    attribute: key,
    value: character.attributes[key],
  }))

  const weightedOptions = getWeightedExerciseOptions(
    workoutLogs,
    character.id,
    exerciseCodex,
  )
  const activeExerciseId =
    selectedExerciseId && weightedOptions.some((option) => option.exerciseId === selectedExerciseId)
      ? selectedExerciseId
      : weightedOptions[0]?.exerciseId ?? null
  const activeExerciseName =
    weightedOptions.find((option) => option.exerciseId === activeExerciseId)?.exerciseName ??
    null
  const e1rmSeries = activeExerciseId
    ? getE1rmSeries(workoutLogs, character.id, activeExerciseId)
    : []

  const characterWeightLogs = bodyWeightLogs
    .filter((log) => log.characterId === character.id)
    .sort((left, right) => left.date.localeCompare(right.date))
  const weightSeries = getBodyWeightSeries(characterWeightLogs)
  const latestWeight = characterWeightLogs[characterWeightLogs.length - 1]

  const weeklyVolume = getWeeklyVolumeSeries(workoutLogs, character.id, 8)
  const hasWeeklyVolume = weeklyVolume.some((week) => week.volumeKg > 0)

  const muscleDistribution = getMuscleDistribution(
    workoutLogs,
    character.id,
    exerciseCodex,
  )

  const characterCheckIns = nutritionCheckIns
    .filter((checkIn) => checkIn.characterId === character.id)
    .sort((left, right) => left.date.localeCompare(right.date))
  const nutritionSeries = characterCheckIns.slice(-14).map((checkIn) => ({
    label: formatShortDateKey(checkIn.date),
    adherence: checkIn.adherencePercent,
    compliant: checkIn.compliant ? 1 : 0,
  }))

  const transactions = getCharacterTransactions(pointTransactions, character.id)
  const soulsSeries = buildSoulsSeries(pointTransactions, character.id)
  const totalSouls = selectCharacterSouls({ pointTransactions }, character.id)
  const now = new Date()
  const weekStarts: Array<{ weekKey: string; label: string; earned: number; spent: number }> = []
  const currentWeekStart = parseDateKey(getWeekKey(now))
  for (let offset = 7; offset >= 0; offset -= 1) {
    const start = addDays(currentWeekStart, -7 * offset)
    const key = toDateKey(start)
    weekStarts.push({
      weekKey: key,
      label: formatShortDateKey(key),
      earned: 0,
      spent: 0,
    })
  }
  const soulsByWeek = new Map(weekStarts.map((bucket) => [bucket.weekKey, bucket]))
  for (const transaction of transactions) {
    const bucket = soulsByWeek.get(getWeekKey(new Date(transaction.createdAt)))
    if (!bucket) continue
    if (transaction.amount >= 0) bucket.earned += transaction.amount
    else bucket.spent += Math.abs(transaction.amount)
  }

  const characterPrs = personalRecords
    .filter((record) => record.characterId === character.id)
    .sort(
      (left, right) =>
        new Date(right.achievedAt).getTime() - new Date(left.achievedAt).getTime(),
    )

  const calendarDays = getConsistencyCalendar(
    workoutLogs,
    character.id,
    consistencyRange,
    now,
  )

  const handleLogWeight = () => {
    setWeightError(null)
    const parsed = Number(weightInput)
    if (!weightInput.trim() || !Number.isFinite(parsed) || parsed < 20 || parsed > 400) {
      setWeightError('Enter a body weight between 20 and 400 kg.')
      return
    }
    const result = logBodyWeight({
      characterId: character.id,
      weightKg: parsed,
      date: toDateKey(),
    })
    if (!result.ok) {
      setWeightError(result.error ?? 'Body weight could not be saved.')
      pushToast({ tone: 'error', title: 'Weight not saved', message: result.error })
      return
    }
    pushToast({ tone: 'success', title: 'Body weight recorded', message: result.message })
    setWeightInput('')
  }

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-ash-900/75 p-5 shadow-panel sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-32 opacity-70"
          style={{
            background: `radial-gradient(60% 100% at 15% 0%, ${accent}1f, transparent 72%)`,
          }}
        />
        <div className="relative flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/[0.08] text-gold-300">
            <BarChart3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-gold-300 uppercase">
              Chronicles of the Vessel · Statistics
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
              Every Rep Is Written
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
              Attributes, estimated strength, body weight, volume, nutrition,
              Souls, records, and consistency for {character.name}.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ChartCard
            title="Attribute Radar"
            subtitle="STR · END · AGI · GRIP · POSTURE — grown only through mapped Codex exercises"
            icon={Target}
          >
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData} outerRadius="72%">
                  <PolarGrid stroke="rgba(255,255,255,0.09)" />
                  <PolarAngleAxis dataKey="attribute" tick={{ fill: '#c8bbaa', fontSize: 11 }} />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, maxAttribute]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name={character.name}
                    dataKey="value"
                    stroke="#ff8b3d"
                    strokeWidth={2}
                    fill="#ff8b3d"
                    fillOpacity={0.28}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>

        <div className="lg:col-span-7">
          <ChartCard
            title="e1RM Progression"
            subtitle={
              activeExerciseName
                ? `Epley estimate from working sets (1–12 reps) · ${activeExerciseName}`
                : 'Epley estimate from logged working sets'
            }
            icon={TrendingUp}
            action={
              weightedOptions.length > 0 ? (
                <div className="flex max-w-[320px] flex-wrap justify-end gap-1.5">
                  {weightedOptions.slice(0, 6).map((option) => (
                    <button
                      key={option.exerciseId}
                      type="button"
                      aria-pressed={activeExerciseId === option.exerciseId}
                      onClick={() => setSelectedExerciseId(option.exerciseId)}
                      className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                        activeExerciseId === option.exerciseId
                          ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                          : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                      }`}
                    >
                      {option.exerciseName}
                    </button>
                  ))}
                </div>
              ) : null
            }
          >
            {e1rmSeries.length > 0 ? (
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={e1rmSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Line
                      type="monotone"
                      dataKey="e1rm"
                      name="e1RM (kg)"
                      stroke="#edb552"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#ffd27a', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#ffe7b0', strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-10 text-center text-xs text-bone-500">
                No weighted working sets logged yet. Complete a strength session or a
                Wandering Grind lift to begin the e1RM chronicle.
              </p>
            )}
          </ChartCard>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard
            title="Body Weight Trend"
            subtitle="Raw weigh-ins vs 3-point moving average"
            icon={Scale}
            action={
              latestWeight ? (
                <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-300">
                  Latest {latestWeight.weightKg.toFixed(1)} kg
                </span>
              ) : null
            }
          >
            {weightSeries.length > 0 ? (
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={weightSeries} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis
                      domain={['auto', 'auto']}
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: 11, color: '#c8bbaa' }} />
                    <Line
                      type="monotone"
                      dataKey="weightKg"
                      name="Raw weight"
                      stroke="#ff8b3d"
                      strokeWidth={2}
                      dot={{ r: 2.5, fill: '#ffb46b', strokeWidth: 0 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="movingAverage"
                      name="3-point moving avg"
                      stroke="#58c9ba"
                      strokeWidth={2}
                      strokeDasharray="6 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
                No body weight entries yet.
              </p>
            )}

            <div className="mt-4 flex flex-col gap-2 border-t border-white/[0.06] pt-4 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="chronicles-weight"
                  className="mb-1.5 block text-xs font-semibold text-bone-200"
                >
                  Log Body Weight ({toDateKey()})
                </label>
                <input
                  id="chronicles-weight"
                  type="number"
                  min={20}
                  max={400}
                  step={0.1}
                  inputMode="decimal"
                  value={weightInput}
                  onChange={(event) => setWeightInput(event.target.value)}
                  placeholder={latestWeight ? `${latestWeight.weightKg}` : 'e.g. 75.4'}
                  className={`w-full rounded-xl border bg-ash-950/70 px-3.5 py-2.5 font-mono text-sm text-bone-50 placeholder:text-bone-600 focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
                    weightError
                      ? 'border-crimson-500/60'
                      : 'border-white/10 focus:border-ember-400/60'
                  }`}
                />
              </div>
              <button
                type="button"
                onClick={handleLogWeight}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-ember-500 to-ember-600 px-4 py-2.5 text-sm font-bold text-ash-950 transition hover:from-ember-400 hover:to-ember-500"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Log Weight
              </button>
            </div>
            {weightError ? (
              <p role="alert" className="mt-2 text-xs text-crimson-300">
                {weightError}
              </p>
            ) : null}
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          <ChartCard
            title="Weekly Volume"
            subtitle="Total kg lifted over the last 8 weeks"
            icon={Dumbbell}
          >
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyVolume} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Bar dataKey="volumeKg" name="Volume (kg)" radius={[4, 4, 0, 0]} fill="#ff8b3d" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {!hasWeeklyVolume ? (
              <p className="mt-2 text-center text-[11px] text-bone-500">
                No weighted volume logged in the last 8 weeks — endurance meters still
                count toward consistency and the Colossus.
              </p>
            ) : null}
          </ChartCard>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <ChartCard
            title="Muscle Distribution"
            subtitle="Training load mapped across Codex muscles"
            icon={Activity}
          >
            {muscleDistribution.length > 0 ? (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={muscleDistribution}
                      dataKey="value"
                      nameKey="muscle"
                      cx="50%"
                      cy="50%"
                      innerRadius={46}
                      outerRadius={82}
                      paddingAngle={2}
                      stroke="rgba(0,0,0,0.4)"
                    >
                      {muscleDistribution.map((entry, index) => (
                        <Cell key={entry.muscle} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend
                      wrapperStyle={{ fontSize: 10, color: '#c8bbaa' }}
                      formatter={(value) => String(value)}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-10 text-center text-xs text-bone-500">
                Log a workout to map your muscle distribution.
              </p>
            )}
          </ChartCard>
        </div>

        <div className="lg:col-span-4">
          <ChartCard
            title="Nutrition Adherence"
            subtitle="Compliance threshold 75%"
            icon={Apple}
          >
            {nutritionSeries.length > 0 ? (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={nutritionSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <ReferenceLine
                      y={75}
                      stroke="#58c9ba"
                      strokeDasharray="5 4"
                      label={{ value: '75%', position: 'insideTopRight', fill: '#8ae6d7', fontSize: 10 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="adherence"
                      name="Adherence %"
                      stroke="#8ae6d7"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: '#58c9ba', strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#c9fff5', strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-10 text-center text-xs text-bone-500">
                No nutrition check-ins yet. Visit Provisions to log one.
              </p>
            )}
          </ChartCard>
        </div>

        <div className="lg:col-span-4">
          <ChartCard
            title="Souls Earned / Spent"
            subtitle={`Balance ${totalSouls.toLocaleString('en-US')} Souls · derived from ledger`}
            icon={Coins}
          >
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekStarts} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                  <XAxis dataKey="label" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Legend wrapperStyle={{ fontSize: 10, color: '#c8bbaa' }} />
                  <Bar dataKey="earned" name="Earned" stackId="souls" fill="#edb552" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="spent" name="Spent" stackId="souls" fill="#e2604f" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-ember-300">
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
                  Consistency Heatmap
                </h3>
                <p className="mt-0.5 text-[11px] text-bone-500">
                  {calendarDays.length} days · brighter embers mean more work done
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              {RANGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={consistencyRange === option.value}
                  onClick={() => setConsistencyRange(option.value)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition ${
                    consistencyRange === option.value
                      ? 'border-ember-400/60 bg-ember-500/15 text-bone-50'
                      : 'border-white/[0.08] bg-white/[0.02] text-bone-400 hover:border-white/20 hover:text-bone-100'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1.5 sm:grid-cols-10">
            {calendarDays.map((day) => (
              <div
                key={day.dateKey}
                title={`${day.label}: ${day.sessions} session${day.sessions === 1 ? '' : 's'} · ${day.sets} sets · ${day.volumeKg.toLocaleString('en-US')} kg · ${day.distanceKm} km`}
                className="aspect-square rounded-[4px] border border-white/[0.05]"
                style={{ backgroundColor: HEAT_LEVEL_COLORS[day.level] }}
              />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-bone-500">
            <span>
              {calendarDays[0]?.label ?? '—'} → {calendarDays[calendarDays.length - 1]?.label ?? '—'}
            </span>
            <span className="flex items-center gap-1.5">
              Less
              {HEAT_LEVEL_COLORS.map((color, index) => (
                <span
                  key={index}
                  className="h-2.5 w-2.5 rounded-[3px] border border-white/10"
                  style={{ backgroundColor: color }}
                />
              ))}
              More
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-gold-300">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
                  PR History
                </h3>
                <p className="mt-0.5 text-[11px] text-bone-500">
                  {characterPrs.length} records carved into the Codex
                </p>
              </div>
            </div>
            <Flame className="h-4 w-4 text-ember-300" aria-hidden="true" />
          </div>
          {characterPrs.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
              No personal records yet. Log a workout with completed sets.
            </p>
          ) : (
            <ul className="mt-3 max-h-[280px] space-y-2 overflow-y-auto pr-1 scrollbar-dark">
              {characterPrs.slice(0, 12).map((record) => (
                <li
                  key={record.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-bone-100">
                      {record.exerciseName}
                    </p>
                    <p className="mt-0.5 text-[10px] text-bone-500">
                      {PR_TYPE_LABELS[record.recordType]} ·{' '}
                      {new Date(record.achievedAt).toLocaleDateString('en', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-xs font-semibold text-gold-200">
                      {formatPersonalRecordValue(record)}
                    </p>
                    {record.previousValue != null ? (
                      <p className="mt-0.5 font-mono text-[9px] text-bone-600">
                        prev {formatPersonalRecordValue({ ...record, value: record.previousValue })}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-[9px] text-bone-600">first mark</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <SoulsLedgerCard
        transactions={transactions}
        series={soulsSeries}
        total={totalSouls}
      />
    </div>
  )
}
