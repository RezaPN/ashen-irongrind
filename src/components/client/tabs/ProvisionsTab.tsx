import { useState } from 'react'
import {
  Apple,
  Beef,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  Sparkles,
  Target,
  TriangleAlert,
  Utensils,
  Wheat,
  type LucideIcon,
} from 'lucide-react'
import { useWorldStore } from '../../../store/worldStore'
import { toDateKey } from '../../../utils/date'
import { pushToast } from '../../../store/toastStore'
import { useActiveCharacter } from '../shared/useActiveCharacter'

interface MacroInputProps {
  id: string
  label: string
  value: number
  onChange: (value: number) => void
  suffix: string
  step?: number
  accentClass?: string
}

function MacroInput({
  id,
  label,
  value,
  onChange,
  suffix,
  step = 1,
}: MacroInputProps) {
  return (
    <label htmlFor={id} className="block">
      <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-bone-200">
        {label}
        <span className="font-mono text-[10px] font-normal text-bone-500">{suffix}</span>
      </span>
      <input
        id={id}
        type="number"
        min={0}
        step={step}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
        className="w-full rounded-xl border border-white/10 bg-ash-950/70 px-3.5 py-2.5 font-mono text-sm text-bone-50 focus:border-tide-400/60 focus:ring-2 focus:ring-tide-400/15 focus:outline-none"
      />
    </label>
  )
}

export function ProvisionsTab() {
  const ctx = useActiveCharacter()
  const nutritionPlans = useWorldStore((state) => state.nutritionPlans)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)
  const logNutritionCheckIn = useWorldStore((state) => state.logNutritionCheckIn)

  const today = toDateKey()
  const plan = ctx
    ? nutritionPlans.find((entry) => entry.characterId === ctx.character.id)
    : undefined

  const [calories, setCalories] = useState(plan?.calories ?? 2400)
  const [proteinG, setProteinG] = useState(plan?.proteinG ?? 150)
  const [carbsG, setCarbsG] = useState(plan?.carbsG ?? 280)
  const [fatG, setFatG] = useState(plan?.fatG ?? 80)
  const [waterMl, setWaterMl] = useState(plan?.waterMl ?? 3000)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (!ctx) return null
  const { character, accent } = ctx

  if (!plan) {
    return (
      <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-6 shadow-panel">
        <h2 className="font-display text-2xl font-bold text-bone-50">
          No Provisions Plan Assigned
        </h2>
        <p className="mt-2 text-sm text-bone-400">
          Your trainer has not set daily nutrition targets for {character.name} yet.
        </p>
      </section>
    )
  }

  const characterCheckIns = nutritionCheckIns
    .filter((checkIn) => checkIn.characterId === character.id)
    .sort((left, right) => right.date.localeCompare(left.date))
  const todayCheckIn = characterCheckIns.find((checkIn) => checkIn.date === today)
  const compliantCount = characterCheckIns.filter((checkIn) => checkIn.compliant).length
  const recentCheckIns = characterCheckIns.slice(0, 7)

  const targets: Array<{
    label: string
    value: string
    hint: string
    icon: LucideIcon
    color: string
  }> = [
    {
      label: 'Calories',
      value: `${plan.calories.toLocaleString('en-US')} kcal`,
      hint: 'Energy target',
      icon: Flame,
      color: 'text-ember-300',
    },
    {
      label: 'Protein',
      value: `${plan.proteinG} g`,
      hint: 'Vessel repair',
      icon: Beef,
      color: 'text-crimson-300',
    },
    {
      label: 'Carbs',
      value: `${plan.carbsG} g`,
      hint: 'Training fuel',
      icon: Wheat,
      color: 'text-gold-300',
    },
    {
      label: 'Fat',
      value: `${plan.fatG} g`,
      hint: 'Hormone health',
      icon: Utensils,
      color: 'text-bone-200',
    },
    {
      label: 'Water',
      value: `${plan.waterMl.toLocaleString('en-US')} ml`,
      hint: 'Hydration',
      icon: Droplets,
      color: 'text-tide-300',
    },
  ]

  const submitCheckIn = () => {
    setError(null)
    if (
      [calories, proteinG, carbsG, fatG, waterMl].some(
        (value) => !Number.isFinite(value) || value < 0,
      )
    ) {
      setError('Enter non-negative numbers for every provision.')
      return
    }
    const result = logNutritionCheckIn({
      characterId: character.id,
      date: today,
      calories,
      proteinG,
      carbsG,
      fatG,
      waterMl,
      notes,
    })
    if (!result.ok) {
      setError(result.error ?? 'Check-in could not be saved.')
      pushToast({ tone: 'error', title: 'Provisions not logged', message: result.error })
      return
    }
    pushToast({
      tone: result.compliant ? 'success' : 'info',
      title: result.compliant ? 'Provisions kept' : 'Check-in recorded',
      message: result.message,
    })
    if (result.relicsUnlocked && result.relicsUnlocked.length > 0) {
      pushToast({
        tone: 'pr',
        title: 'Relic unlocked',
        message: result.relicsUnlocked.map((relic) => relic.name).join(', '),
      })
    }
    setNotes('')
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
              <Apple className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold tracking-[0.2em] text-tide-300 uppercase">
                Provisions · Nutrition
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-bone-50 sm:text-3xl">
                Fuel the Vessel
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bone-400">
                Daily targets set for {character.name}. Verifiable compliance
                check-ins close to target award modest XP and Souls — no binging,
                no starving, just honest provisions.
              </p>
            </div>
          </div>
          <div className="rounded-xl border border-tide-400/25 bg-tide-400/[0.06] px-3.5 py-2.5 text-right">
            <p className="text-[9px] font-bold tracking-[0.16em] text-bone-500 uppercase">
              Compliant Check-ins
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-tide-200">
              {compliantCount}
            </p>
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {targets.map((target) => {
            const Icon = target.icon
            return (
              <div
                key={target.label}
                className="rounded-xl border border-white/[0.07] bg-ash-950/40 px-3.5 py-3"
              >
                <p className="flex items-center gap-1.5 text-[9px] font-bold tracking-[0.14em] text-bone-500 uppercase">
                  <Icon className={`h-3.5 w-3.5 ${target.color}`} aria-hidden="true" />
                  {target.label}
                </p>
                <p className="mt-1 font-mono text-lg font-semibold text-bone-50">
                  {target.value}
                </p>
                <p className="mt-0.5 text-[10px] text-bone-500">{target.hint}</p>
              </div>
            )
          })}
        </div>

        <div className="relative mt-3 flex flex-wrap items-center gap-2 text-xs text-bone-400">
          <span className="text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
            Dietary Restrictions
          </span>
          {plan.dietaryRestrictions.length > 0 ? (
            plan.dietaryRestrictions.map((restriction) => (
              <span
                key={restriction}
                className="rounded-full border border-gold-400/30 bg-gold-400/[0.08] px-2.5 py-1 text-[11px] font-medium text-gold-200"
              >
                {restriction}
              </span>
            ))
          ) : (
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[11px] text-bone-500">
              None recorded
            </span>
          )}
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                Daily Compliance Check-In
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                {todayCheckIn ? "Today's Provisions Recorded" : 'Log Today’s Provisions'}
              </h3>
            </div>
            <span className="rounded-full border border-white/[0.08] px-2.5 py-1 font-mono text-[10px] text-bone-500">
              {today}
            </span>
          </div>

          {todayCheckIn ? (
            <div className="mt-4 rounded-xl border border-tide-400/30 bg-tide-400/[0.07] px-4 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-bold text-tide-200">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    {todayCheckIn.compliant
                      ? 'Compliant — provisions kept'
                      : 'Recorded — below compliance threshold'}
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-bone-50">
                    {todayCheckIn.adherencePercent}%
                    <span className="ml-2 font-sans text-xs font-normal text-bone-500">
                      adherence
                    </span>
                  </p>
                </div>
                <div className="text-right text-xs text-bone-400">
                  <p>
                    {todayCheckIn.calories.toLocaleString('en-US')} kcal ·{' '}
                    {todayCheckIn.proteinG}g protein
                  </p>
                  <p className="mt-0.5">
                    {todayCheckIn.carbsG}g carbs · {todayCheckIn.fatG}g fat ·{' '}
                    {todayCheckIn.waterMl}ml water
                  </p>
                  <p className="mt-1 font-semibold text-gold-200">
                    +{todayCheckIn.xpAwarded} XP · +{todayCheckIn.soulsAwarded} Souls
                  </p>
                </div>
              </div>
              {todayCheckIn.notes ? (
                <p className="mt-3 border-t border-tide-400/15 pt-2.5 text-[11px] text-bone-400">
                  “{todayCheckIn.notes}”
                </p>
              ) : null}
              <p className="mt-3 text-[11px] leading-relaxed text-bone-500">
                One check-in per day. Return tomorrow to keep the vessel fueled.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <MacroInput
                  id="provisions-calories"
                  label="Calories"
                  value={calories}
                  onChange={setCalories}
                  suffix="kcal"
                  step={10}
                />
                <MacroInput
                  id="provisions-protein"
                  label="Protein"
                  value={proteinG}
                  onChange={setProteinG}
                  suffix="g"
                  step={1}
                />
                <MacroInput
                  id="provisions-carbs"
                  label="Carbs"
                  value={carbsG}
                  onChange={setCarbsG}
                  suffix="g"
                  step={1}
                />
                <MacroInput
                  id="provisions-fat"
                  label="Fat"
                  value={fatG}
                  onChange={setFatG}
                  suffix="g"
                  step={1}
                />
                <div className="sm:col-span-2">
                  <MacroInput
                    id="provisions-water"
                    label="Water"
                    value={waterMl}
                    onChange={setWaterMl}
                    suffix="ml"
                    step={50}
                  />
                </div>
              </div>

              <div className="mt-3">
                <label htmlFor="provisions-notes" className="block text-xs font-semibold text-bone-200">
                  Notes (optional)
                </label>
                <textarea
                  id="provisions-notes"
                  rows={2}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Meal timing, cravings, how the fuel felt…"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-ash-950/70 px-3.5 py-2.5 text-sm text-bone-50 placeholder:text-bone-600 focus:border-tide-400/60 focus:ring-2 focus:ring-tide-400/15 focus:outline-none"
                />
              </div>

              {error ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
                >
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {error}
                </p>
              ) : null}

              <button
                type="button"
                onClick={submitCheckIn}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-tide-400 to-tide-500 px-4 py-2.75 text-sm font-bold text-ash-950 transition hover:from-tide-300 hover:to-tide-400"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Submit Compliance Check-In
              </button>
              <p className="mt-2 text-[11px] leading-relaxed text-bone-500">
                Adherence blends calorie and macro closeness with protein and water
                floors. 75%+ is compliant (+25 XP, +10 Souls); 90%+ earns +40 XP
                and +15 Souls.
              </p>
            </>
          )}
        </section>

        <section className="rounded-2xl border border-white/[0.08] bg-ash-900/70 p-5 shadow-panel sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Recent Check-Ins
              </p>
              <h3 className="mt-1 font-display text-xl font-bold tracking-wide text-bone-50">
                Provisions Ledger
              </h3>
            </div>
            <Sparkles className="h-4 w-4 text-gold-300" aria-hidden="true" />
          </div>

          {recentCheckIns.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-6 text-center text-xs text-bone-500">
              No provisions logged yet. Submit today’s check-in to begin.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {recentCheckIns.map((checkIn) => (
                <li
                  key={checkIn.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-ash-950/35 px-3.5 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-bone-200">
                        {checkIn.date}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase ${
                          checkIn.compliant
                            ? 'border-tide-400/30 bg-tide-400/10 text-tide-300'
                            : 'border-gold-400/30 bg-gold-400/10 text-gold-300'
                        }`}
                      >
                        {checkIn.compliant ? 'Compliant' : 'Below target'}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-bone-500">
                      {checkIn.calories} kcal · P {checkIn.proteinG}g · C {checkIn.carbsG}g · F{' '}
                      {checkIn.fatG}g · {checkIn.waterMl}ml
                    </p>
                    {checkIn.notes ? (
                      <p className="mt-1 text-[11px] leading-snug text-bone-400">
                        “{checkIn.notes}”
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-sm font-semibold text-bone-50">
                      {checkIn.adherencePercent}%
                    </p>
                    <p className="mt-0.5 text-[9px] text-bone-500">adherence</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
