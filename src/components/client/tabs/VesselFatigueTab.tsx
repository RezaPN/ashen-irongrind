import { useState, type KeyboardEvent } from 'react'
import {
  Activity,
  CheckCircle2,
  Clock,
  HeartPulse,
  Info,
  Moon,
  TriangleAlert,
} from 'lucide-react'
import {
  BODY_REGION_INFO,
  getBodyRegionLoads,
  type BodyRegionKey,
  type BodyRegionLoads,
} from '../../../store/analytics'
import { getOverworkedStatus } from '../../../store/progression'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import { NumberStepper } from '../shared/NumberStepper'
import { useActiveCharacter } from '../shared/useActiveCharacter'

type RegionStatus = 'fresh' | 'trained' | 'fatigued'

const STATUS_COLORS: Record<RegionStatus, string> = {
  fresh: '#6b7280',
  trained: '#ff8b3d',
  fatigued: '#e2604f',
}

const STATUS_LABELS: Record<RegionStatus, string> = {
  fresh: 'Fresh',
  trained: 'Recently trained',
  fatigued: 'High fatigue',
}

function getRegionStatus(load: number, maxLoad: number): RegionStatus {
  if (load <= 0) return 'fresh'
  if (maxLoad <= 0) return 'fresh'
  return load >= maxLoad * 0.66 ? 'fatigued' : 'trained'
}

interface RegionShapeProps {
  region: BodyRegionKey
  loads: BodyRegionLoads
  maxLoad: number
  selected: BodyRegionKey
  onSelect: (region: BodyRegionKey) => void
  shape: 'rect' | 'ellipse'
  x: number
  y: number
  width: number
  height: number
  rx?: number
  cx?: number
  cy?: number
}

function RegionShape({
  region,
  loads,
  maxLoad,
  selected,
  onSelect,
  shape,
  x,
  y,
  width,
  height,
  rx,
  cx,
  cy,
}: RegionShapeProps) {
  const status = getRegionStatus(loads[region], maxLoad)
  const fill = STATUS_COLORS[status]
  const isSelected = selected === region
  const info = BODY_REGION_INFO[region]
  const common = {
    fill,
    fillOpacity: isSelected ? 1 : 0.88,
    stroke: isSelected ? '#ffd27a' : '#2a241e',
    strokeWidth: isSelected ? 2.5 : 1.2,
    className: 'cursor-pointer transition-opacity hover:opacity-90 focus:outline-none',
    role: 'button',
    tabIndex: 0,
    'aria-label': `${info.label} — ${STATUS_LABELS[status]}`,
    onClick: () => onSelect(region),
    onKeyDown: (event: KeyboardEvent<SVGElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        onSelect(region)
      }
    },
  }
  return shape === 'ellipse' ? (
    <ellipse cx={cx} cy={cy} rx={width} ry={height} {...common}>
      <title>{`${info.label}: ${STATUS_LABELS[status]}`}</title>
    </ellipse>
  ) : (
    <rect x={x} y={y} width={width} height={height} rx={rx ?? 8} {...common}>
      <title>{`${info.label}: ${STATUS_LABELS[status]}`}</title>
    </rect>
  )
}

interface BodySilhouetteProps {
  view: 'front' | 'back'
  loads: BodyRegionLoads
  maxLoad: number
  selected: BodyRegionKey
  onSelect: (region: BodyRegionKey) => void
}

function BodySilhouette({
  view,
  loads,
  maxLoad,
  selected,
  onSelect,
}: BodySilhouetteProps) {
  const shared = { loads, maxLoad, selected, onSelect }
  const neutral = '#4a433a'

  return (
    <svg
      viewBox="0 0 120 240"
      className="h-auto w-full max-w-[170px]"
      role="group"
      aria-label={`${view === 'front' ? 'Front' : 'Back'} body silhouette`}
    >
      <ellipse cx={60} cy={22} rx={13} ry={15} fill={neutral} stroke="#2a241e" strokeWidth={1.2}>
        <title>Head</title>
      </ellipse>
      <rect x={54} y={36} width={12} height={10} rx={4} fill={neutral} stroke="#2a241e" strokeWidth={1.2} />

      <RegionShape {...shared} region="shoulders" shape="rect" x={24} y={46} width={24} height={18} rx={8} />
      <RegionShape {...shared} region="shoulders" shape="rect" x={72} y={46} width={24} height={18} rx={8} />
      <RegionShape {...shared} region="arms" shape="rect" x={16} y={62} width={17} height={64} rx={8} />
      <RegionShape {...shared} region="arms" shape="rect" x={87} y={62} width={17} height={64} rx={8} />
      <RegionShape {...shared} region="calves" shape="rect" x={43} y={176} width={13} height={42} rx={6} />
      <RegionShape {...shared} region="calves" shape="rect" x={64} y={176} width={13} height={42} rx={6} />

      {view === 'front' ? (
        <>
          <RegionShape {...shared} region="chest" shape="rect" x={38} y={46} width={44} height={33} rx={9} />
          <RegionShape {...shared} region="core" shape="rect" x={40} y={82} width={40} height={34} rx={9} />
          <RegionShape {...shared} region="quads" shape="rect" x={39} y={118} width={18} height={58} rx={8} />
          <RegionShape {...shared} region="quads" shape="rect" x={63} y={118} width={18} height={58} rx={8} />
        </>
      ) : (
        <>
          <RegionShape {...shared} region="back" shape="rect" x={36} y={46} width={48} height={48} rx={10} />
          <RegionShape {...shared} region="glutes" shape="rect" x={39} y={96} width={20} height={25} rx={10} />
          <RegionShape {...shared} region="glutes" shape="rect" x={61} y={96} width={20} height={25} rx={10} />
          <RegionShape {...shared} region="hamstrings" shape="rect" x={39} y={123} width={18} height={52} rx={8} />
          <RegionShape {...shared} region="hamstrings" shape="rect" x={63} y={123} width={18} height={52} rx={8} />
        </>
      )}
    </svg>
  )
}

export function VesselFatigueTab() {
  const ctx = useActiveCharacter()
  const workoutLogs = useWorldStore((state) => state.workoutLogs)
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const recoveryLogs = useWorldStore((state) => state.recoveryLogs)
  const logRecovery = useWorldStore((state) => state.logRecovery)

  const [selectedRegion, setSelectedRegion] = useState<BodyRegionKey>('chest')
  const [sleepHours, setSleepHours] = useState(7.5)
  const [sleepQuality, setSleepQuality] = useState(7)
  const [soreness, setSoreness] = useState(5)
  const [fatigue, setFatigue] = useState(4)
  const [painNotes, setPainNotes] = useState('')
  const [notes, setNotes] = useState('')
  const [isRestDay, setIsRestDay] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [lastResult, setLastResult] = useState<{
    readinessScore: number
    hpDelta: number
    xpAwarded: number
  } | null>(null)

  if (!ctx) return null
  const { character, tier, accent } = ctx

  const loads = getBodyRegionLoads(workoutLogs, character.id, exerciseCodex, new Date())
  const maxLoad = Math.max(0, ...Object.values(loads))
  const selectedInfo = BODY_REGION_INFO[selectedRegion]
  const selectedStatus = getRegionStatus(loads[selectedRegion], maxLoad)
  const overworked = getOverworkedStatus(character, recoveryLogs)
  const characterLogs = recoveryLogs
    .filter((log) => log.characterId === character.id)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
  const latestLog = characterLogs[0]
  const recentTraining = workoutLogs.filter((log) => {
    if (log.characterId !== character.id || log.status === 'needs_revision') return false
    return new Date(log.performedAt).getTime() >= Date.now() - 3 * 86_400_000
  })
  const hpPercent =
    character.hp.max > 0
      ? Math.max(0, Math.min(100, (character.hp.current / character.hp.max) * 100))
      : 0

  const submitRecovery = () => {
    setFormError(null)
    const result = logRecovery({
      characterId: character.id,
      sleepHours,
      sleepQuality,
      soreness,
      fatigue,
      painNotes,
      notes,
      isRestDay,
    })
    if (!result.ok) {
      setFormError(result.error ?? 'Recovery log could not be saved.')
      pushToast({ tone: 'error', title: 'Recovery not logged', message: result.error })
      return
    }
    setLastResult({
      readinessScore: result.readinessScore ?? 0,
      hpDelta: result.hpDelta ?? 0,
      xpAwarded: result.xpAwarded ?? 0,
    })
    const delta = result.hpDelta ?? 0
    pushToast({
      tone: result.overworked && result.overworked.level !== 'none' ? 'warning' : 'success',
      title: result.overworked?.title ?? 'Recovery logged',
      message: `Readiness ${result.readinessScore}/100 · HP ${delta >= 0 ? '+' : ''}${delta}${
        result.xpAwarded ? ` · +${result.xpAwarded} XP` : ''
      }`,
    })
    if (result.relicsUnlocked && result.relicsUnlocked.length > 0) {
      pushToast({
        tone: 'pr',
        title: 'Relic unlocked',
        message: result.relicsUnlocked.map((relic) => relic.name).join(', '),
      })
    }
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
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-tide-400/25 bg-tide-400/[0.08] text-tide-300">
              <HeartPulse className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-tide-300 uppercase">
                Vessel Fatigue · Recovery
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                Tend the Vessel
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                Your silhouette maps the last 72 hours of training volume onto the
                muscles it stressed. Log sleep, soreness, fatigue, and any pain — HP
                updates immediately.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.08] bg-ash-950/45 px-3.5 py-2.5 text-right">
            <p className="text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
              Vitality
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-bone-50">
              {character.hp.current}/{character.hp.max}
            </p>
            <p className="text-[10px] text-bone-500">{tier?.name ?? '—'} tier capacity</p>
          </div>
        </div>
      </section>

      {overworked.level !== 'none' ? (
        <div
          role="alert"
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 ${
            overworked.level === 'critical'
              ? 'border-crimson-500/45 bg-crimson-500/[0.1]'
              : 'border-gold-400/35 bg-gold-400/[0.07]'
          }`}
        >
          <TriangleAlert
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              overworked.level === 'critical' ? 'text-crimson-300' : 'text-gold-300'
            }`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-bold text-bone-50">{overworked.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-bone-200">{overworked.message}</p>
            {overworked.reasons.length > 0 ? (
              <p className="mt-1.5 text-[11px] text-bone-500">
                Signals: {overworked.reasons.join(' · ')}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-ember-300 uppercase">
                <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                Interactive Body Map
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Fatigue Silhouette
              </h3>
              <p className="mt-1 text-xs text-bone-500">
                Estimated from {recentTraining.length} training log
                {recentTraining.length === 1 ? '' : 's'} in the last 72 hours. Tap a
                region for details.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-bone-300">
                <span className="h-2 w-2 rounded-full bg-[#6b7280]" aria-hidden="true" />
                Fresh
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-bone-300">
                <span className="h-2 w-2 rounded-full bg-[#ff8b3d]" aria-hidden="true" />
                Recently trained
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] px-2.5 py-1 text-bone-300">
                <span className="h-2 w-2 rounded-full bg-[#e2604f]" aria-hidden="true" />
                High fatigue
              </span>
            </div>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_1fr_0.9fr]">
            <div className="rounded-xl border border-white/[0.06] bg-ash-950/40 p-3 text-center">
              <p className="mb-1 text-[10px] font-bold tracking-[0.18em] text-bone-500 uppercase">
                Front
              </p>
              <BodySilhouette
                view="front"
                loads={loads}
                maxLoad={maxLoad}
                selected={selectedRegion}
                onSelect={setSelectedRegion}
              />
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-ash-950/40 p-3 text-center">
              <p className="mb-1 text-[10px] font-bold tracking-[0.18em] text-bone-500 uppercase">
                Back
              </p>
              <BodySilhouette
                view="back"
                loads={loads}
                maxLoad={maxLoad}
                selected={selectedRegion}
                onSelect={setSelectedRegion}
              />
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-ash-950/45 p-4">
              <p className="text-[10px] font-bold tracking-[0.18em] text-gold-300 uppercase">
                Selected Region
              </p>
              <h4 className="mt-1 font-display text-xl font-bold text-bone-50">
                {selectedInfo.label}
              </h4>
              <p
                className="mt-1 text-xs font-semibold"
                style={{ color: STATUS_COLORS[selectedStatus] }}
              >
                {STATUS_LABELS[selectedStatus]}
              </p>
              <p className="mt-2 text-[11px] leading-relaxed text-bone-400">
                Mapped muscles: {selectedInfo.muscles.join(', ')}.
              </p>
              <p className="mt-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 font-mono text-[11px] text-bone-300">
                Recent load: {loads[selectedRegion].toLocaleString('en-US')}
              </p>
              <p className="mt-2 text-[10px] leading-relaxed text-bone-500">
                Grey is fresh, orange is recently trained, and red means high fatigue
                from recent volume. Rest days and recovery logs restore HP.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-tide-300 uppercase">
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                Recovery Log
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Log Tonight’s Rest
              </h3>
            </div>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
              {latestLog ? `Last: ${latestLog.date}` : 'No logs yet'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="mb-1.5 text-xs font-semibold text-bone-200">Sleep Hours</p>
              <NumberStepper
                label="Sleep hours"
                value={sleepHours}
                onChange={setSleepHours}
                step={0.5}
                min={0}
                max={16}
                suffix=" h"
                formatValue={(value) => `${value.toFixed(1)} h`}
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-bone-200">
                Sleep Quality <span className="text-[10px] font-normal text-bone-500">1–10</span>
              </p>
              <NumberStepper
                label="Sleep quality"
                value={sleepQuality}
                onChange={setSleepQuality}
                step={1}
                min={1}
                max={10}
                suffix="/10"
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-bone-200">
                Soreness <span className="text-[10px] font-normal text-bone-500">1–10</span>
              </p>
              <NumberStepper
                label="Soreness"
                value={soreness}
                onChange={setSoreness}
                step={1}
                min={1}
                max={10}
                suffix="/10"
              />
            </div>
            <div>
              <p className="mb-1.5 text-xs font-semibold text-bone-200">
                Fatigue <span className="text-[10px] font-normal text-bone-500">1–10</span>
              </p>
              <NumberStepper
                label="Fatigue"
                value={fatigue}
                onChange={setFatigue}
                step={1}
                min={1}
                max={10}
                suffix="/10"
              />
            </div>
          </div>

          <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.07] bg-ash-950/40 px-3.5 py-3">
            <input
              type="checkbox"
              checked={isRestDay}
              onChange={(event) => setIsRestDay(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-ember-500"
            />
            <span>
              <span className="block text-xs font-semibold text-bone-100">
                This is a rest day
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-bone-500">
                Rest days restore extra HP and never wipe streaks or subtract
                Souls/XP.
              </span>
            </span>
          </label>

          <div className="mt-3">
            <label htmlFor="recovery-pain-notes" className="block text-xs font-semibold text-bone-200">
              Injury / Pain Notes
            </label>
            <textarea
              id="recovery-pain-notes"
              rows={2}
              value={painNotes}
              onChange={(event) => setPainNotes(event.target.value)}
              placeholder="Sharp pain, tweaks, or injuries? Leave blank if none."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-ash-950/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:border-crimson-400/60 focus:ring-2 focus:ring-crimson-500/15 focus:outline-none"
            />
            <p className="mt-1 flex items-start gap-1.5 text-[10px] leading-relaxed text-bone-500">
              <Info className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              Pain notes lower HP and trigger an Overworked Warning. Never train
              through pain or injury.
            </p>
          </div>

          <div className="mt-3">
            <label htmlFor="recovery-notes" className="block text-xs font-semibold text-bone-200">
              Notes (optional)
            </label>
            <textarea
              id="recovery-notes"
              rows={2}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="How did the day treat the vessel?"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-ash-950/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:border-tide-400/60 focus:ring-2 focus:ring-tide-400/15 focus:outline-none"
            />
          </div>

          {formError ? (
            <p
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
            >
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          ) : null}

          {lastResult ? (
            <div className="mt-3 rounded-xl border border-tide-400/30 bg-tide-400/[0.07] px-3.5 py-3 text-xs text-bone-200">
              <p className="flex items-center gap-2 font-semibold text-tide-200">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Recovery saved · Readiness {lastResult.readinessScore}/100
              </p>
              <p className="mt-1 text-bone-400">
                HP {lastResult.hpDelta >= 0 ? '+' : ''}
                {lastResult.hpDelta} · now {character.hp.current}/{character.hp.max}
                {lastResult.xpAwarded ? ` · +${lastResult.xpAwarded} XP` : ''}
              </p>
            </div>
          ) : null}

          <button
            type="button"
            onClick={submitRecovery}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-tide-400 to-tide-500 px-4 py-3 text-sm font-bold text-ash-950 transition hover:from-tide-300 hover:to-tide-400"
          >
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            Log Recovery &amp; Update HP
          </button>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
              Current Vitality
            </h3>
            <span className="font-mono text-xs text-bone-400">
              {character.hp.current} / {character.hp.max} HP
            </span>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className={`h-full rounded-full transition-[width] duration-700 ${
                hpPercent <= 35
                  ? 'bg-crimson-500'
                  : hpPercent <= 60
                    ? 'bg-gradient-to-r from-ember-600 to-gold-400'
                    : 'bg-gradient-to-r from-crimson-500 via-ember-500 to-gold-300'
              }`}
              style={{ width: `${hpPercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-bone-500">
            Training costs HP based on volume, distance, and working sets. Recovery
            logs restore HP; poor sleep, high soreness/fatigue, or pain notes can
            reduce it further.
          </p>
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold tracking-wide text-bone-50">
              Recent Recovery Logs
            </h3>
            <span className="inline-flex items-center gap-1.5 text-[10px] text-bone-500">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {characterLogs.length} entries
            </span>
          </div>
          {characterLogs.length === 0 ? (
            <p className="mt-3 text-xs text-bone-500">No recovery logs recorded yet.</p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {characterLogs.slice(0, 4).map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-bone-300">{log.date}</span>
                    <span className="font-mono text-sm font-semibold text-bone-50">
                      {log.readinessScore}
                      <span className="text-[9px] font-normal text-bone-500">/100</span>
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-bone-500">
                    Sleep {log.sleepHours}h (q{log.sleepQuality}) · Soreness {log.soreness} ·
                    Fatigue {log.fatigue}
                    {log.isRestDay ? ' · Rest day' : ''}
                  </p>
                  {log.painNotes ? (
                    <p className="mt-1 text-[10px] font-semibold text-crimson-300">
                      Pain: {log.painNotes}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
