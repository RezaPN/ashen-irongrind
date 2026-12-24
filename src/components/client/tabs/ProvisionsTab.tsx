import { useState, type ChangeEvent } from 'react'
import {
  Apple,
  Beef,
  Camera,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  ImageOff,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
  Trash2,
  TriangleAlert,
  Utensils,
  Wheat,
  X,
  type LucideIcon,
} from 'lucide-react'
import type {
  MealEntry,
  MealSlot,
  NutritionReviewStatus,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { toDateKey } from '../../../utils/date'
import { createId } from '../../../utils/id'
import { compressMealPhoto } from '../../../utils/image'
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

interface MealDraft {
  id: string
  label: string
  serving: string
  calories: string
  proteinG: string
  carbsG: string
  fatG: string
  photoDataUrl: string | null
}

const REVIEW_STATUS_META: Record<
  NutritionReviewStatus,
  { label: string; className: string }
> = {
  pending: {
    label: 'Pending',
    className: 'border-gold-400/30 bg-gold-400/10 text-gold-200',
  },
  approved: {
    label: 'Approved',
    className: 'border-tide-400/30 bg-tide-400/10 text-tide-200',
  },
  needs_revision: {
    label: 'Needs Revision',
    className: 'border-crimson-400/35 bg-crimson-500/10 text-crimson-300',
  },
}

const SLOT_LABELS: Record<MealSlot, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
}

function mealDisplayLabel(meal: MealEntry, index: number): string {
  return (
    meal.label?.trim() ||
    meal.name?.trim() ||
    (meal.slot ? SLOT_LABELS[meal.slot] : `Meal ${index + 1}`)
  )
}

function formatMealMacros(
  meal: Pick<MealEntry, 'calories' | 'proteinG' | 'carbsG' | 'fatG'>,
): string {
  return `${meal.calories} kcal · P ${meal.proteinG}g · C ${meal.carbsG}g · F ${meal.fatG}g`
}

function toSafeNumber(raw: string): number {
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function parseMealField(raw: string): number | null {
  if (raw.trim().length === 0) return 0
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null
}

function createEmptyMeal(index: number): MealDraft {
  return {
    id: createId('MEAL'),
    label: `Meal ${index + 1}`,
    serving: '',
    calories: '',
    proteinG: '',
    carbsG: '',
    fatG: '',
    photoDataUrl: null,
  }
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

  const [waterMl, setWaterMl] = useState(plan?.waterMl ?? 3000)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [mealError, setMealError] = useState<string | null>(null)
  const [meals, setMeals] = useState<MealDraft[]>([])
  const [photoBusyId, setPhotoBusyId] = useState<string | null>(null)
  const [photoErrorByMeal, setPhotoErrorByMeal] = useState<Record<string, string>>({})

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

  const mealTotals = meals.reduce(
    (totals, meal) => ({
      calories: totals.calories + toSafeNumber(meal.calories),
      proteinG: totals.proteinG + toSafeNumber(meal.proteinG),
      carbsG: totals.carbsG + toSafeNumber(meal.carbsG),
      fatG: totals.fatG + toSafeNumber(meal.fatG),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  )
  const totalCalories = Math.round(mealTotals.calories)
  const totalProtein = Math.round(mealTotals.proteinG)
  const totalCarbs = Math.round(mealTotals.carbsG)
  const totalFat = Math.round(mealTotals.fatG)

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

  const addMeal = () => {
    setMealError(null)
    setMeals((previous) => [...previous, createEmptyMeal(previous.length)])
  }

  const updateMeal = (id: string, patch: Partial<MealDraft>) => {
    setMeals((previous) =>
      previous.map((meal) => (meal.id === id ? { ...meal, ...patch } : meal)),
    )
  }

  const removeMeal = (id: string) => {
    setMeals((previous) => previous.filter((meal) => meal.id !== id))
    setPhotoErrorByMeal((previous) => {
      if (!(id in previous)) return previous
      const next = { ...previous }
      delete next[id]
      return next
    })
  }

  const handleMealPhotoChange = async (
    mealId: string,
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoErrorByMeal((previous) => {
      if (!(mealId in previous)) return previous
      const next = { ...previous }
      delete next[mealId]
      return next
    })
    setPhotoBusyId(mealId)
    const result = await compressMealPhoto(file)
    setPhotoBusyId(null)
    if (!result.ok) {
      setPhotoErrorByMeal((previous) => ({ ...previous, [mealId]: result.error }))
      pushToast({ tone: 'error', title: 'Meal photo rejected', message: result.error })
      return
    }
    updateMeal(mealId, { photoDataUrl: result.dataUrl })
    pushToast({
      tone: 'success',
      title: 'Meal photo attached',
      message: `Compressed to ${Math.round(result.dataUrl.length / 1024)} KB (${result.width}×${result.height}px).`,
    })
  }

  const submitCheckIn = () => {
    setError(null)
    setMealError(null)
    if (meals.length === 0) {
      setMealError('Add at least one meal before submitting your check-in.')
      return
    }
    if (!Number.isFinite(waterMl) || waterMl < 0) {
      setError('Enter a valid non-negative water amount.')
      return
    }
    const normalizedMeals: MealEntry[] = []
    for (let index = 0; index < meals.length; index += 1) {
      const meal = meals[index]
      const label = meal.label.trim() || `Meal ${index + 1}`
      const calories = parseMealField(meal.calories)
      const proteinG = parseMealField(meal.proteinG)
      const carbsG = parseMealField(meal.carbsG)
      const fatG = parseMealField(meal.fatG)
      if (
        calories === null ||
        proteinG === null ||
        carbsG === null ||
        fatG === null
      ) {
        setMealError(
          `${label}: enter non-negative numbers for kcal, protein, carbs, and fat.`,
        )
        return
      }
      normalizedMeals.push({
        label,
        name: label,
        serving: meal.serving.trim(),
        calories: Math.round(calories),
        proteinG: Math.round(proteinG),
        carbsG: Math.round(carbsG),
        fatG: Math.round(fatG),
        ...(meal.photoDataUrl ? { photoDataUrl: meal.photoDataUrl } : {}),
      })
    }

    const result = logNutritionCheckIn({
      characterId: character.id,
      date: today,
      waterMl,
      notes,
      meals: normalizedMeals,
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
    setMeals([])
    setPhotoErrorByMeal({})
  }

  const todayStatusMeta = todayCheckIn?.reviewStatus
    ? REVIEW_STATUS_META[todayCheckIn.reviewStatus]
    : null
  const submitDisabled = meals.length === 0 || photoBusyId !== null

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

              {todayStatusMeta ||
              todayCheckIn.photoClearedAt ||
              todayCheckIn.mealPhotoDataUrl ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {todayStatusMeta ? (
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${todayStatusMeta.className}`}
                    >
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {todayStatusMeta.label}
                    </span>
                  ) : null}
                  {todayCheckIn.photoClearedAt ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-tide-400/25 bg-tide-400/[0.06] px-2.5 py-0.5 text-[10px] font-semibold text-tide-200">
                      <ImageOff className="h-3 w-3" aria-hidden="true" />
                      Photo cleared after approval
                    </span>
                  ) : null}
                  {todayCheckIn.mealPhotoDataUrl ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-bone-400">
                      <Camera className="h-3 w-3" aria-hidden="true" />
                      Meal photo awaiting review
                    </span>
                  ) : null}
                </div>
              ) : null}

              {todayCheckIn.meals && todayCheckIn.meals.length > 0 ? (
                <div className="mt-3 border-t border-tide-400/15 pt-2.5">
                  <p className="text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                    Meal Log · {todayCheckIn.meals.length} meal
                    {todayCheckIn.meals.length === 1 ? '' : 's'}
                  </p>
                  <ul className="mt-1.5 space-y-1.5">
                    {todayCheckIn.meals.map((meal, index) => (
                      <li
                        key={`${meal.label ?? meal.name}-${index}`}
                        className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[11px] text-bone-300"
                      >
                        <span className="font-semibold text-bone-100">
                          {mealDisplayLabel(meal, index)}
                        </span>
                        {meal.serving ? (
                          <span className="text-bone-500">· {meal.serving}</span>
                        ) : null}
                        <span className="font-mono text-[10px] text-bone-500">
                          {formatMealMacros(meal)}
                        </span>
                        {meal.photoClearedAt ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-tide-400/25 bg-tide-400/[0.06] px-2 py-0.5 text-[9px] font-semibold text-tide-200">
                            <ImageOff className="h-2.5 w-2.5" aria-hidden="true" />
                            Photo cleared
                          </span>
                        ) : meal.photoDataUrl ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-semibold text-bone-400">
                            <Camera className="h-2.5 w-2.5" aria-hidden="true" />
                            Photo pending
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {todayCheckIn.coachFeedback ? (
                <p className="mt-3 flex items-start gap-2 border-t border-tide-400/15 pt-2.5 text-[11px] leading-relaxed text-bone-200">
                  <MessageSquare
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-tide-300"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="font-semibold text-bone-100">Coach feedback: </span>
                    “{todayCheckIn.coachFeedback}”
                  </span>
                </p>
              ) : null}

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
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-bone-500 uppercase">
                  <Utensils className="h-3.5 w-3.5 text-gold-300" aria-hidden="true" />
                  Meals Logged
                </p>
                <span className="font-mono text-[10px] text-bone-500">
                  {meals.length} meal{meals.length === 1 ? '' : 's'}
                </span>
              </div>

              {meals.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-white/10 bg-ash-950/30 px-4 py-5 text-center text-xs text-bone-500">
                  No meals added yet. Add only the meals you actually ate — the daily
                  totals calculate automatically.
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {meals.map((meal, index) => {
                    const displayLabel = meal.label.trim() || `Meal ${index + 1}`
                    const mealPhotoError = photoErrorByMeal[meal.id]
                    const isBusy = photoBusyId === meal.id
                    const inputClass =
                      'w-full rounded-lg border border-white/10 bg-ash-950/70 px-2.5 py-2 text-xs text-bone-50 placeholder:text-bone-600 focus:border-tide-400/60 focus:ring-2 focus:ring-tide-400/15 focus:outline-none'
                    return (
                      <article
                        key={meal.id}
                        className="rounded-xl border border-white/[0.08] bg-ash-950/40 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[10px] font-bold tracking-[0.16em] text-gold-300 uppercase">
                            Meal {index + 1}
                          </p>
                          <button
                            type="button"
                            onClick={() => removeMeal(meal.id)}
                            aria-label={`Remove ${displayLabel}`}
                            className="inline-flex items-center gap-1 rounded-md border border-white/10 px-2 py-1 text-[10px] font-semibold text-bone-400 transition hover:border-crimson-500/45 hover:text-crimson-300"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            Remove
                          </button>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Meal name (e.g. Meal 1, Nasi + Ayam)"
                            aria-label={`Meal ${index + 1} name or label`}
                            value={meal.label}
                            onChange={(event) =>
                              updateMeal(meal.id, { label: event.target.value })
                            }
                            className={`${inputClass} col-span-2`}
                          />
                          <input
                            type="text"
                            placeholder="Serving / portion (e.g. 1 plate, 150 g)"
                            aria-label={`Meal ${index + 1} serving`}
                            value={meal.serving}
                            onChange={(event) =>
                              updateMeal(meal.id, { serving: event.target.value })
                            }
                            className={`${inputClass} col-span-2`}
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="decimal"
                            placeholder="kcal"
                            aria-label={`Meal ${index + 1} calories`}
                            value={meal.calories}
                            onChange={(event) =>
                              updateMeal(meal.id, { calories: event.target.value })
                            }
                            className={inputClass}
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="decimal"
                            placeholder="Protein g"
                            aria-label={`Meal ${index + 1} protein grams`}
                            value={meal.proteinG}
                            onChange={(event) =>
                              updateMeal(meal.id, { proteinG: event.target.value })
                            }
                            className={inputClass}
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="decimal"
                            placeholder="Carbs g"
                            aria-label={`Meal ${index + 1} carbs grams`}
                            value={meal.carbsG}
                            onChange={(event) =>
                              updateMeal(meal.id, { carbsG: event.target.value })
                            }
                            className={inputClass}
                          />
                          <input
                            type="number"
                            min={0}
                            step={1}
                            inputMode="decimal"
                            placeholder="Fat g"
                            aria-label={`Meal ${index + 1} fat grams`}
                            value={meal.fatG}
                            onChange={(event) =>
                              updateMeal(meal.id, { fatG: event.target.value })
                            }
                            className={inputClass}
                          />
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <label
                            htmlFor={`provisions-meal-photo-${meal.id}`}
                            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-bone-200 transition hover:border-ember-400/45 hover:text-bone-50 ${
                              photoBusyId !== null
                                ? 'cursor-not-allowed opacity-60'
                                : ''
                            }`}
                          >
                            <Camera className="h-3.5 w-3.5 text-tide-300" aria-hidden="true" />
                            {isBusy
                              ? 'Compressing…'
                              : meal.photoDataUrl
                                ? 'Replace Photo'
                                : 'Add Photo (optional)'}
                            <input
                              id={`provisions-meal-photo-${meal.id}`}
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              disabled={photoBusyId !== null}
                              onChange={(event) =>
                                handleMealPhotoChange(meal.id, event)
                              }
                            />
                          </label>
                          {meal.photoDataUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateMeal(meal.id, { photoDataUrl: null })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-semibold text-bone-300 transition hover:border-crimson-500/45 hover:text-crimson-200"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                              Remove Photo
                            </button>
                          ) : null}
                          <span className="text-[10px] text-bone-500">
                            Auto-deleted on coach approval
                          </span>
                        </div>

                        {mealPhotoError ? (
                          <p
                            role="alert"
                            className="mt-2 flex items-start gap-2 rounded-lg border border-crimson-500/35 bg-crimson-500/10 px-3 py-2 text-[11px] text-crimson-300"
                          >
                            <TriangleAlert
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            {mealPhotoError}
                          </p>
                        ) : null}

                        {meal.photoDataUrl ? (
                          <div className="mt-2.5">
                            <img
                              src={meal.photoDataUrl}
                              alt={`${displayLabel} photo preview`}
                              className="max-h-36 w-auto rounded-lg border border-white/10 object-cover"
                            />
                            <p className="mt-1 font-mono text-[10px] text-bone-500">
                              ~{Math.round(meal.photoDataUrl.length / 1024)} KB compressed ·
                              max 480px wide
                            </p>
                          </div>
                        ) : null}
                      </article>
                    )
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={addMeal}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-tide-400/35 bg-tide-400/[0.05] px-3 py-2.5 text-xs font-bold tracking-wide text-tide-200 uppercase transition hover:border-tide-400/60 hover:bg-tide-400/[0.1]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                + Add Meal
              </button>

              {mealError ? (
                <p
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-crimson-500/35 bg-crimson-500/10 px-3.5 py-2.5 text-xs text-crimson-300"
                >
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {mealError}
                </p>
              ) : null}

              <div className="mt-4 rounded-xl border border-tide-400/20 bg-tide-400/[0.05] px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] font-bold tracking-[0.16em] text-tide-200 uppercase">
                    Auto-Calculated Totals
                  </p>
                  <span className="text-[10px] text-bone-500">
                    Read-only · summed from logged meals
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-white/[0.07] bg-ash-950/45 px-3 py-2">
                    <p className="text-[9px] font-bold tracking-wide text-bone-500 uppercase">
                      Calories
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-bone-50">
                      {totalCalories} kcal
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-ash-950/45 px-3 py-2">
                    <p className="text-[9px] font-bold tracking-wide text-bone-500 uppercase">
                      Protein
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-bone-50">
                      {totalProtein} g
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-ash-950/45 px-3 py-2">
                    <p className="text-[9px] font-bold tracking-wide text-bone-500 uppercase">
                      Carbs
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-bone-50">
                      {totalCarbs} g
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/[0.07] bg-ash-950/45 px-3 py-2">
                    <p className="text-[9px] font-bold tracking-wide text-bone-500 uppercase">
                      Fat
                    </p>
                    <p className="mt-0.5 font-mono text-base font-semibold text-bone-50">
                      {totalFat} g
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <MacroInput
                  id="provisions-water"
                  label="Water"
                  value={waterMl}
                  onChange={setWaterMl}
                  suffix="ml"
                  step={50}
                />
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
                disabled={submitDisabled}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-tide-400 to-tide-500 px-4 py-2.75 text-sm font-bold text-ash-950 transition hover:from-tide-300 hover:to-tide-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Submit Compliance Check-In
              </button>
              {meals.length === 0 ? (
                <p className="mt-2 text-[11px] leading-relaxed text-gold-300/90">
                  Add at least one meal to enable check-in submission.
                </p>
              ) : (
                <p className="mt-2 text-[11px] leading-relaxed text-bone-500">
                  Adherence blends calorie and macro closeness with protein and water
                  floors. 75%+ is compliant (+25 XP, +10 Souls); 90%+ earns +40 XP
                  and +15 Souls.
                </p>
              )}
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
              {recentCheckIns.map((checkIn) => {
                const statusMeta = checkIn.reviewStatus
                  ? REVIEW_STATUS_META[checkIn.reviewStatus]
                  : null
                const anyMealPhotoCleared =
                  checkIn.meals?.some((meal) => Boolean(meal.photoClearedAt)) ?? false
                return (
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
                        {statusMeta ? (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[9px] font-bold tracking-wide uppercase ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>
                        ) : null}
                        {checkIn.photoClearedAt || anyMealPhotoCleared ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-tide-400/25 bg-tide-400/[0.06] px-2 py-0.5 text-[9px] font-semibold text-tide-200">
                            <ImageOff className="h-2.5 w-2.5" aria-hidden="true" />
                            Photo cleared after approval
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-[10px] text-bone-500">
                        {checkIn.calories} kcal · P {checkIn.proteinG}g · C {checkIn.carbsG}g · F{' '}
                        {checkIn.fatG}g · {checkIn.waterMl}ml
                        {checkIn.meals && checkIn.meals.length > 0
                          ? ` · ${checkIn.meals.length} meal${checkIn.meals.length === 1 ? '' : 's'}`
                          : ''}
                      </p>
                      {checkIn.coachFeedback ? (
                        <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-snug text-tide-200">
                          <MessageSquare
                            className="mt-0.5 h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>“{checkIn.coachFeedback}”</span>
                        </p>
                      ) : null}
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
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
