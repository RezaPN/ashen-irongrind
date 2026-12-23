import { useState } from 'react'
import {
  Apple,
  CheckCircle2,
  Clock,
  Save,
  Target,
  TriangleAlert,
} from 'lucide-react'
import type { Character, NutritionPlan } from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import {
  clientInitials,
  formatCoachDate,
  formatCoachDateTime,
  getComplianceSummary,
} from '../shared/coachHelpers'

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

interface NutritionFormProps {
  character: Character
  plan: NutritionPlan | undefined
}

function NutritionForm({ character, plan }: NutritionFormProps) {
  const saveNutritionPlan = useWorldStore((state) => state.saveNutritionPlan)
  const [calories, setCalories] = useState(String(plan?.calories ?? 2400))
  const [proteinG, setProteinG] = useState(String(plan?.proteinG ?? 150))
  const [carbsG, setCarbsG] = useState(String(plan?.carbsG ?? 280))
  const [fatG, setFatG] = useState(String(plan?.fatG ?? 80))
  const [waterMl, setWaterMl] = useState(String(plan?.waterMl ?? 3000))
  const [restrictions, setRestrictions] = useState(
    (plan?.dietaryRestrictions ?? []).join(', '),
  )
  const [error, setError] = useState<string | null>(null)

  const handleSave = () => {
    setError(null)
    const numeric = { calories, proteinG, carbsG, fatG, waterMl }
    const parsed = Object.fromEntries(
      Object.entries(numeric).map(([key, value]) => [key, Number(value)]),
    ) as Record<keyof typeof numeric, number>
    if (Object.values(parsed).some((value) => !Number.isFinite(value) || value <= 0)) {
      setError('All daily targets must be positive numbers.')
      return
    }
    const result = saveNutritionPlan({
      characterId: character.id,
      calories: parsed.calories,
      proteinG: parsed.proteinG,
      carbsG: parsed.carbsG,
      fatG: parsed.fatG,
      waterMl: parsed.waterMl,
      dietaryRestrictions: restrictions.split(','),
    })
    if (!result.ok) {
      setError(result.error ?? 'Targets could not be saved.')
      pushToast({ tone: 'error', title: 'Targets not saved', message: result.error })
      return
    }
    pushToast({
      tone: 'success',
      title: 'Nutrition targets saved',
      message: result.message,
    })
  }

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <Target className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Daily Targets</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              {plan
                ? `Last updated ${formatCoachDate(plan.updatedAt)} — client Provisions updates instantly.`
                : 'No plan assigned yet — set targets and save to create one.'}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="nutrition-calories" className="mb-1 block text-xs font-medium text-slate-600">
            Calories (kcal)
          </label>
          <input
            id="nutrition-calories"
            type="number"
            min={1}
            value={calories}
            onChange={(event) => setCalories(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="nutrition-protein" className="mb-1 block text-xs font-medium text-slate-600">
            Protein (g)
          </label>
          <input
            id="nutrition-protein"
            type="number"
            min={1}
            value={proteinG}
            onChange={(event) => setProteinG(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="nutrition-carbs" className="mb-1 block text-xs font-medium text-slate-600">
            Carbs (g)
          </label>
          <input
            id="nutrition-carbs"
            type="number"
            min={1}
            value={carbsG}
            onChange={(event) => setCarbsG(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="nutrition-fat" className="mb-1 block text-xs font-medium text-slate-600">
            Fat (g)
          </label>
          <input
            id="nutrition-fat"
            type="number"
            min={1}
            value={fatG}
            onChange={(event) => setFatG(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="nutrition-water" className="mb-1 block text-xs font-medium text-slate-600">
            Water (ml)
          </label>
          <input
            id="nutrition-water"
            type="number"
            min={1}
            value={waterMl}
            onChange={(event) => setWaterMl(event.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="nutrition-restrictions" className="mb-1 block text-xs font-medium text-slate-600">
            Dietary Restrictions (comma separated)
          </label>
          <input
            id="nutrition-restrictions"
            type="text"
            value={restrictions}
            onChange={(event) => setRestrictions(event.target.value)}
            placeholder="e.g. No shellfish, Lactose intolerant"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleSave}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-800"
      >
        <Save className="h-3.5 w-3.5" aria-hidden="true" />
        Save Daily Targets
      </button>
    </section>
  )
}

export function NutritionPlansTab() {
  const characters = useWorldStore((state) => state.characters)
  const classes = useWorldStore((state) => state.classes)
  const nutritionPlans = useWorldStore((state) => state.nutritionPlans)
  const nutritionCheckIns = useWorldStore((state) => state.nutritionCheckIns)

  const [selectedId, setSelectedId] = useState<string>(characters[0]?.id ?? '')
  const selectedCharacter =
    characters.find((character) => character.id === selectedId) ?? characters[0] ?? null
  const selectedPlan = selectedCharacter
    ? nutritionPlans.find((plan) => plan.characterId === selectedCharacter.id)
    : undefined
  const characterCheckIns = selectedCharacter
    ? nutritionCheckIns
        .filter((checkIn) => checkIn.characterId === selectedCharacter.id)
        .sort((left, right) => right.date.localeCompare(left.date))
    : []
  const compliance = getComplianceSummary(characterCheckIns)
  const compliantCount = characterCheckIns.filter((entry) => entry.compliant).length
  const totalXp = characterCheckIns.reduce((sum, entry) => sum + entry.xpAwarded, 0)
  const totalSouls = characterCheckIns.reduce((sum, entry) => sum + entry.soulsAwarded, 0)

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Clients</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select a client to edit daily targets and review their provisions history.
            </p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {characters.map((character) => {
            const characterClass = classes.find((entry) => entry.id === character.classId)
            const checkIns = nutritionCheckIns.filter(
              (entry) => entry.characterId === character.id,
            )
            const summary = getComplianceSummary(checkIns)
            const active = character.id === selectedCharacter?.id
            return (
              <button
                key={character.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(character.id)}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition ${
                  active
                    ? 'border-teal-600 bg-teal-50/70 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                  style={{ backgroundColor: characterClass?.accent ?? '#475569' }}
                >
                  {clientInitials(character.name)}
                </span>
                <span>
                  <span
                    className={`block text-xs font-semibold ${
                      active ? 'text-teal-900' : 'text-slate-800'
                    }`}
                  >
                    {character.name}
                  </span>
                  <span className="block text-[10px] text-slate-500">
                    {characterClass?.name ?? 'Unsworn'} ·{' '}
                    {summary.percent !== null ? `${summary.percent}% adherence` : 'no check-ins'}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {selectedCharacter ? (
        <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
          <NutritionForm
            key={`${selectedCharacter.id}:${selectedPlan?.updatedAt ?? 'none'}`}
            character={selectedCharacter}
            plan={selectedPlan}
          />

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">Avg Adherence</p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {compliance.percent !== null ? `${compliance.percent}%` : '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  threshold 75% compliant
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">Compliant</p>
                <p className="mt-1 text-xl font-semibold text-emerald-700 tabular-nums">
                  {compliantCount}/{characterCheckIns.length}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">check-ins at 75%+</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">XP from Provisions</p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {totalXp}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">earned via check-ins</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm">
                <p className="text-[11px] font-medium text-slate-500">Souls from Provisions</p>
                <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                  {totalSouls}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">modest check-in rewards</p>
              </div>
            </div>

            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Apple className="h-4 w-4 text-teal-600" aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Check-In History — {selectedCharacter.name}
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {characterCheckIns.length} check-ins
                </span>
              </div>

              {characterCheckIns.length === 0 ? (
                <p className="px-5 py-10 text-center text-xs text-slate-500">
                  No nutrition check-ins from this client yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                        <th className="px-5 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Adherence</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5">Intake</th>
                        <th className="px-4 py-2.5">Rewards</th>
                        <th className="px-5 py-2.5">Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {characterCheckIns.map((checkIn) => (
                        <tr key={checkIn.id} className="align-top">
                          <td className="px-5 py-3 text-xs text-slate-700">
                            <p className="font-mono">{checkIn.date}</p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {formatCoachDateTime(checkIn.createdAt)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-sm font-semibold text-slate-800">
                              {checkIn.adherencePercent}%
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                checkIn.compliant
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : 'border-amber-200 bg-amber-50 text-amber-700'
                              }`}
                            >
                              {checkIn.compliant ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <TriangleAlert className="h-3 w-3" aria-hidden="true" />
                              )}
                              {checkIn.compliant ? 'Compliant' : 'Below target'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <p className="font-mono">
                              {checkIn.calories} kcal · P {checkIn.proteinG}g · C{' '}
                              {checkIn.carbsG}g · F {checkIn.fatG}g
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                              Water {checkIn.waterMl} ml
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            <p className="font-mono">+{checkIn.xpAwarded} XP</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              +{checkIn.soulsAwarded} Souls
                            </p>
                          </td>
                          <td className="max-w-[240px] px-5 py-3 text-xs leading-relaxed text-slate-500">
                            {checkIn.notes || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-10 text-center text-sm text-slate-500">
          No clients in the Codex yet.
        </div>
      )}
    </div>
  )
}
