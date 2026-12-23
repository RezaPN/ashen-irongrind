import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react'
import { RELIC_DEFINITIONS } from '../../../data/catalog'
import { useWorldStore } from '../../../store/worldStore'
import {
  formatPersonalRecordValue,
  getCurrentPr,
  PR_TYPE_LABELS,
} from '../../../store/prs'
import {
  RELIC_CATEGORY_ICONS,
  RELIC_TIER_CLASSES,
} from '../shared/relicMeta'
import { useActiveCharacter } from '../shared/useActiveCharacter'

export function LegendsTab() {
  const ctx = useActiveCharacter()
  const personalRecords = useWorldStore((state) => state.personalRecords)
  const relics = useWorldStore((state) => state.relics)
  const workoutLogs = useWorldStore((state) => state.workoutLogs)

  if (!ctx) return null
  const { character, accent } = ctx

  const characterPrs = personalRecords
    .filter((record) => record.characterId === character.id)
    .sort(
      (left, right) =>
        new Date(right.achievedAt).getTime() - new Date(left.achievedAt).getTime(),
    )
  const latestPr = characterPrs[0] ?? null
  const characterRelics = relics.filter((relic) => relic.characterId === character.id)
  const relicByDefinition = new Map(
    characterRelics.map((relic) => [relic.relicId, relic]),
  )
  const unlockedCount = characterRelics.length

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
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gold-400/25 bg-gold-400/[0.08] text-gold-300">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-gold-300 uppercase">
                Legends &amp; Relics · PRs &amp; Achievements
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                The Codex Remembers
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                Every PR is detected automatically from logged working sets —
                Epley e1RM for 1–12 rep sets, max weight, volume, distance, and
                best pace. Cross-class work never hides a record.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-white/[0.07] bg-ash-950/45 px-3.5 py-2.5 text-right">
              <p className="text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Records
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-gold-200">
                {characterPrs.length}
              </p>
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-ash-950/45 px-3.5 py-2.5 text-right">
              <p className="text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                Relics
              </p>
              <p className="mt-0.5 font-mono text-xl font-bold text-bone-50">
                {unlockedCount}/{RELIC_DEFINITIONS.length}
              </p>
            </div>
          </div>
        </div>

        {latestPr ? (
          <div className="relative mt-5 overflow-hidden rounded-xl border border-ember-400/45 bg-gradient-to-r from-ember-500/20 via-gold-400/10 to-transparent px-4 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-display text-lg font-black tracking-[0.14em] text-ember-200 uppercase">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                  New Record Forged
                </p>
                <p className="mt-1 text-sm font-semibold text-bone-50">
                  {latestPr.exerciseName} · {PR_TYPE_LABELS[latestPr.recordType]} ·{' '}
                  <span className="font-mono text-gold-200">
                    {formatPersonalRecordValue(latestPr)}
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-bone-400">
                  {latestPr.previousValue != null
                    ? `Previous mark ${formatPersonalRecordValue({ ...latestPr, value: latestPr.previousValue })} beaten`
                    : 'First mark carved into the Codex'}
                  {' · '}
                  {new Date(latestPr.achievedAt).toLocaleDateString('en', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 shrink-0 text-ember-300/70" aria-hidden="true" />
            </div>
          </div>
        ) : (
          <div className="relative mt-5 rounded-xl border border-dashed border-white/12 bg-ash-950/35 px-4 py-5 text-center text-xs text-bone-500">
            No records yet. Complete a battle or Wandering Grind session with working
            sets to forge your first PR.
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Personal Record History
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Book of Records
              </h3>
            </div>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
              {characterPrs.length} entries
            </span>
          </div>

          {characterPrs.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-8 text-center text-xs text-bone-500">
              Record history will appear here after your first logged workout.
            </p>
          ) : (
            <ul className="mt-4 max-h-[560px] space-y-2 overflow-y-auto pr-1 scrollbar-dark">
              {characterPrs.map((record) => {
                const current = getCurrentPr(
                  personalRecords,
                  character.id,
                  record.exerciseId,
                  record.recordType,
                )
                const isCurrent = current?.id === record.id
                return (
                  <li
                    key={record.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-bone-50">
                          {record.exerciseName}
                        </p>
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[9px] font-bold tracking-wide text-bone-400 uppercase">
                          {PR_TYPE_LABELS[record.recordType]}
                        </span>
                        {isCurrent ? (
                          <span className="rounded-full border border-ember-400/35 bg-ember-500/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-ember-200 uppercase">
                            Current Best
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[11px] text-bone-500">
                        {record.weightKg != null && record.reps != null
                          ? `${record.reps} × ${record.weightKg} kg`
                          : record.recordType === 'volume'
                            ? 'Best single-session exercise volume'
                            : record.recordType === 'distance'
                              ? 'Furthest single-session distance'
                              : 'Fastest average pace'}
                        {record.previousValue != null
                          ? ` · beat ${formatPersonalRecordValue({ ...record, value: record.previousValue })}`
                          : ' · first mark'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-mono text-sm font-bold text-gold-200">
                        {formatPersonalRecordValue(record)}
                      </p>
                      <p className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-bone-600">
                        <Clock className="h-2.5 w-2.5" aria-hidden="true" />
                        {new Date(record.achievedAt).toLocaleDateString('en', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Permanent Achievement Relics
                </p>
                <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                  Relics of the Vessel
                </h3>
              </div>
            </div>

            <ul className="mt-4 space-y-2.5">
              {RELIC_DEFINITIONS.map((definition) => {
                const unlocked = relicByDefinition.get(definition.id)
                const Icon = RELIC_CATEGORY_ICONS[definition.category]
                return (
                  <li
                    key={definition.id}
                    className={`rounded-xl border p-3.5 ${
                      unlocked
                        ? RELIC_TIER_CLASSES[unlocked.tier]
                        : 'border-white/[0.06] bg-ash-950/35 text-bone-500'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                          unlocked
                            ? 'border-current/30 bg-black/15'
                            : 'border-white/[0.08] bg-white/[0.02] text-bone-600'
                        }`}
                      >
                        {unlocked ? (
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Lock className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p
                            className={`text-sm font-semibold ${
                              unlocked ? '' : 'text-bone-400'
                            }`}
                          >
                            {definition.name}
                          </p>
                          {unlocked ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold tracking-wide uppercase">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Unlocked
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold tracking-wide text-bone-600 uppercase">
                              Locked
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-0.5 text-[11px] leading-relaxed ${
                            unlocked ? 'opacity-85' : 'text-bone-500'
                          }`}
                        >
                          {definition.description}
                        </p>
                        <p className="mt-1.5 text-[9px] font-semibold tracking-wide uppercase opacity-70">
                          {definition.category} relic · {definition.tier}
                          {unlocked
                            ? ` · ${new Date(unlocked.unlockedAt).toLocaleDateString('en', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel">
            <p className="text-[10px] font-semibold tracking-[0.2em] text-bone-500 uppercase">
              Record Rules
            </p>
            <ul className="mt-2.5 space-y-1.5 text-[11px] leading-relaxed text-bone-400">
              <li>• Epley e1RM = Weight × (1 + Reps / 30), applied to 1–12 rep sets.</li>
              <li>• Max weight tracks the heaviest completed working set.</li>
              <li>• Volume tracks the best single-session exercise volume (kg).</li>
              <li>• Distance and best pace (lower is better) track endurance work.</li>
              <li>• Warm-up sets never count toward records.</li>
              <li>• Verified sessions: {workoutLogs.filter((log) => log.characterId === character.id && log.status !== 'needs_revision').length} logs in the Codex.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
