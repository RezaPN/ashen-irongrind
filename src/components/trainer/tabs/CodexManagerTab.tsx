import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Pencil,
  PlayCircle,
  Plus,
  Search,
  TriangleAlert,
} from 'lucide-react'
import type {
  AttributeKey,
  Exercise,
  ExerciseCategory,
  ExerciseDifficulty,
  WorkoutType,
} from '../../../types'
import { useWorldStore } from '../../../store/worldStore'
import { pushToast } from '../../../store/toastStore'
import { getSafeVideoLink } from '../../../utils/video'
import { VideoEmbedPreview } from '../../client/shared/VideoEmbedPreview'
import { CoachModal } from '../shared/CoachModal'

const ATTRIBUTE_KEYS: AttributeKey[] = ['STR', 'END', 'AGI', 'GRIP', 'POSTURE']

const CATEGORIES: Array<{ value: ExerciseCategory; label: string }> = [
  { value: 'barbell', label: 'Barbell' },
  { value: 'dumbbell', label: 'Dumbbell' },
  { value: 'bodyweight', label: 'Bodyweight' },
  { value: 'machine', label: 'Machine' },
  { value: 'cable', label: 'Cable' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
]

const WORKOUT_TYPES: Array<{ value: WorkoutType; label: string }> = [
  { value: 'strength', label: 'Strength' },
  { value: 'hypertrophy', label: 'Hypertrophy' },
  { value: 'endurance', label: 'Endurance' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'hybrid', label: 'Hybrid' },
]

const DIFFICULTIES: ExerciseDifficulty[] = ['beginner', 'intermediate', 'advanced']

const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 focus:outline-none'

function categoryLabel(category: ExerciseCategory): string {
  return CATEGORIES.find((entry) => entry.value === category)?.label ?? category
}

function workoutTypeLabel(workoutType: WorkoutType): string {
  return WORKOUT_TYPES.find((entry) => entry.value === workoutType)?.label ?? workoutType
}

interface CodexFormState {
  name: string
  loreName: string
  category: ExerciseCategory
  primaryMuscle: string
  secondaryMuscles: string
  pattern: string
  attributes: AttributeKey[]
  workoutType: WorkoutType
  difficulty: ExerciseDifficulty
  description: string
  baseSouls: string
  videoUrl: string
}

function formFromExercise(exercise: Exercise | null): CodexFormState {
  if (!exercise) {
    return {
      name: '',
      loreName: '',
      category: 'barbell',
      primaryMuscle: '',
      secondaryMuscles: '',
      pattern: '',
      attributes: ['STR'],
      workoutType: 'strength',
      difficulty: 'beginner',
      description: '',
      baseSouls: '35',
      videoUrl: '',
    }
  }
  return {
    name: exercise.name,
    loreName: exercise.loreName,
    category: exercise.category,
    primaryMuscle: exercise.primaryMuscle,
    secondaryMuscles: exercise.secondaryMuscles.join(', '),
    pattern: exercise.pattern,
    attributes: [...exercise.attributes],
    workoutType: exercise.workoutType,
    difficulty: exercise.difficulty,
    description: exercise.description,
    baseSouls: String(exercise.baseSouls ?? 35),
    videoUrl: exercise.videoUrl ?? '',
  }
}

interface CodexFormModalProps {
  exercise: Exercise | null
  onClose: () => void
}

function CodexFormModal({ exercise, onClose }: CodexFormModalProps) {
  const saveExerciseCodexItem = useWorldStore((state) => state.saveExerciseCodexItem)
  const [form, setForm] = useState<CodexFormState>(() => formFromExercise(exercise))
  const [formError, setFormError] = useState<string | null>(null)
  const [previewOpen, setPreviewOpen] = useState(false)

  const videoSafe = form.videoUrl.trim() ? getSafeVideoLink(form.videoUrl) : null
  const videoInvalid = form.videoUrl.trim().length > 0 && !videoSafe

  const patch = (next: Partial<CodexFormState>) =>
    setForm((previous) => ({ ...previous, ...next }))

  const toggleAttribute = (attribute: AttributeKey) => {
    setForm((previous) => ({
      ...previous,
      attributes: previous.attributes.includes(attribute)
        ? previous.attributes.filter((entry) => entry !== attribute)
        : [...previous.attributes, attribute],
    }))
  }

  const handleSave = () => {
    setFormError(null)
    if (videoInvalid) {
      setFormError(
        'Enter a valid form-guide URL (YouTube watch / youtu.be / shorts or another safe http(s) link).',
      )
      return
    }
    const baseSouls = Number(form.baseSouls)
    if (!Number.isFinite(baseSouls) || baseSouls < 0) {
      setFormError('Base Souls must be zero or positive.')
      return
    }
    const result = saveExerciseCodexItem({
      id: exercise?.id ?? null,
      name: form.name,
      loreName: form.loreName,
      category: form.category,
      primaryMuscle: form.primaryMuscle,
      secondaryMuscles: form.secondaryMuscles.split(','),
      pattern: form.pattern,
      attributes: form.attributes,
      workoutType: form.workoutType,
      difficulty: form.difficulty,
      description: form.description,
      baseSouls,
      videoUrl: videoSafe?.url ?? null,
    })
    if (!result.ok) {
      setFormError(result.error ?? 'Codex technique could not be saved.')
      return
    }
    pushToast({
      tone: 'success',
      title: exercise ? 'Codex technique updated' : 'Custom technique added',
      message: result.message,
    })
    onClose()
  }

  return (
    <CoachModal
      open
      title={exercise ? 'Edit Codex Technique' : 'Add Custom Technique'}
      description="Changes reflect immediately in the client Watch Form Guide and Wandering Grind picker."
      onClose={onClose}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="codex-name" className="mb-1 block text-xs font-medium text-slate-600">
            Official Name
          </label>
          <input
            id="codex-name"
            type="text"
            value={form.name}
            onChange={(event) => patch({ name: event.target.value })}
            placeholder="e.g. Trap Bar Deadlift"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="codex-lore-name" className="mb-1 block text-xs font-medium text-slate-600">
            Lore Name
          </label>
          <input
            id="codex-lore-name"
            type="text"
            value={form.loreName}
            onChange={(event) => patch({ loreName: event.target.value })}
            placeholder="e.g. The Hex-Bar Haul"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="codex-muscle" className="mb-1 block text-xs font-medium text-slate-600">
            Primary Muscle
          </label>
          <input
            id="codex-muscle"
            type="text"
            value={form.primaryMuscle}
            onChange={(event) => patch({ primaryMuscle: event.target.value })}
            placeholder="e.g. Posterior Chain"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="codex-secondary" className="mb-1 block text-xs font-medium text-slate-600">
            Secondary Muscles (comma separated)
          </label>
          <input
            id="codex-secondary"
            type="text"
            value={form.secondaryMuscles}
            onChange={(event) => patch({ secondaryMuscles: event.target.value })}
            placeholder="Hamstrings, Glutes, Grip"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="codex-category" className="mb-1 block text-xs font-medium text-slate-600">
            Equipment
          </label>
          <select
            id="codex-category"
            value={form.category}
            onChange={(event) =>
              patch({ category: event.target.value as ExerciseCategory })
            }
            className={INPUT_CLASS}
          >
            {CATEGORIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="codex-pattern" className="mb-1 block text-xs font-medium text-slate-600">
            Movement Pattern
          </label>
          <input
            id="codex-pattern"
            type="text"
            value={form.pattern}
            onChange={(event) => patch({ pattern: event.target.value })}
            placeholder="e.g. Hip Hinge"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label htmlFor="codex-affinity" className="mb-1 block text-xs font-medium text-slate-600">
            Class Affinity (Workout Type)
          </label>
          <select
            id="codex-affinity"
            value={form.workoutType}
            onChange={(event) =>
              patch({ workoutType: event.target.value as WorkoutType })
            }
            className={INPUT_CLASS}
          >
            {WORKOUT_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[11px] text-slate-500">
            1.25× for matching class affinity, 1.00× neutral, 0.80× cross-class.
          </p>
        </div>
        <div>
          <label htmlFor="codex-difficulty" className="mb-1 block text-xs font-medium text-slate-600">
            Difficulty
          </label>
          <select
            id="codex-difficulty"
            value={form.difficulty}
            onChange={(event) =>
              patch({ difficulty: event.target.value as ExerciseDifficulty })
            }
            className={INPUT_CLASS}
          >
            {DIFFICULTIES.map((option) => (
              <option key={option} value={option}>
                {option[0].toUpperCase() + option.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="codex-base-souls" className="mb-1 block text-xs font-medium text-slate-600">
            Base Souls
          </label>
          <input
            id="codex-base-souls"
            type="number"
            min={0}
            step={1}
            value={form.baseSouls}
            onChange={(event) => patch({ baseSouls: event.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-slate-600">
            RPG Attribute Mapping
          </span>
          <div className="flex flex-wrap gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
            {ATTRIBUTE_KEYS.map((attribute) => (
              <label
                key={attribute}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={form.attributes.includes(attribute)}
                  onChange={() => toggleAttribute(attribute)}
                  className="h-3.5 w-3.5 accent-teal-700"
                />
                {attribute}
              </label>
            ))}
          </div>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="codex-description" className="mb-1 block text-xs font-medium text-slate-600">
            Description
          </label>
          <textarea
            id="codex-description"
            rows={2}
            value={form.description}
            onChange={(event) => patch({ description: event.target.value })}
            placeholder="Technical cues and coaching notes…"
            className={INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="codex-video" className="mb-1 block text-xs font-medium text-slate-600">
            Form-Guide Video URL (optional)
          </label>
          <input
            id="codex-video"
            type="url"
            value={form.videoUrl}
            onChange={(event) => {
              patch({ videoUrl: event.target.value })
              setPreviewOpen(false)
            }}
            placeholder="https://www.youtube.com/watch?v=… / youtu.be / shorts"
            aria-invalid={videoInvalid}
            className={`${INPUT_CLASS} ${videoInvalid ? 'border-rose-400' : ''}`}
          />
          {videoInvalid ? (
            <p className="mt-1.5 text-[11px] text-rose-600">
              Invalid link — use a YouTube watch / youtu.be / shorts URL or another safe
              http(s) link.
            </p>
          ) : videoSafe ? (
            <div className="mt-2">
              <button
                type="button"
                aria-expanded={previewOpen}
                onClick={() => setPreviewOpen((open) => !open)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50"
              >
                <PlayCircle className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
                {previewOpen ? 'Hide Form Guide Preview' : 'Preview Form Guide'}
              </button>
              {previewOpen ? (
                <div className="mt-3 max-w-lg">
                  <VideoEmbedPreview
                    url={videoSafe.url}
                    title={`${form.name || 'Exercise'} form guide preview`}
                    theme="light"
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500">
              Optional. Validated before saving and shown in the client Watch Form Guide.
            </p>
          )}
        </div>
      </div>

      {formError ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {formError}
        </p>
      ) : null}

      <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
        >
          {exercise ? 'Save Changes' : 'Add to Codex'}
        </button>
      </div>
    </CoachModal>
  )
}

export function CodexManagerTab() {
  const exerciseCodex = useWorldStore((state) => state.exerciseCodex)
  const classes = useWorldStore((state) => state.classes)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)

  const editingExercise = editingId
    ? exerciseCodex.find((entry) => entry.id === editingId) ?? null
    : null

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return exerciseCodex
    return exerciseCodex.filter((exercise) =>
      [
        exercise.name,
        exercise.loreName,
        exercise.primaryMuscle,
        exercise.category,
        exercise.pattern,
        exercise.workoutType,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query),
    )
  }, [exerciseCodex, search])

  const openCreate = () => {
    setEditingId(null)
    setModalOpen(true)
  }

  const openEdit = (id: string) => {
    setEditingId(id)
    setModalOpen(true)
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-[240px] flex-1">
            <label htmlFor="codex-search" className="mb-1.5 block text-xs font-medium text-slate-600">
              Search Codex of Techniques
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="codex-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Official name, lore name, muscle, equipment…"
                className={`${INPUT_CLASS} pl-9`}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            + Add Custom Exercise
          </button>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          {filtered.length} of {exerciseCodex.length} techniques · edits sync instantly to the
          client Watch Form Guide and Wandering Grind picker.
        </p>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide whitespace-nowrap text-slate-500 uppercase">
                <th className="px-5 py-2.5">Technique</th>
                <th className="px-4 py-2.5">Primary Muscle</th>
                <th className="px-4 py-2.5">Equipment</th>
                <th className="px-4 py-2.5">Class Affinity</th>
                <th className="px-4 py-2.5">Attributes</th>
                <th className="px-4 py-2.5 text-right">Base Souls</th>
                <th className="px-4 py-2.5">Form Guide</th>
                <th className="px-5 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-xs text-slate-500">
                    No Codex techniques match that search.
                  </td>
                </tr>
              ) : (
                filtered.map((exercise) => {
                  const affinityClasses = classes.filter(
                    (entry) => entry.affinity.workoutType === exercise.workoutType,
                  )
                  return (
                    <tr key={exercise.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="text-sm font-medium text-slate-900">
                          {exercise.name}
                          {exercise.isCustom ? (
                            <span className="ml-2 rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700">
                              Custom
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 italic">
                          “{exercise.loreName}”
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800">{exercise.primaryMuscle}</p>
                        {exercise.secondaryMuscles.length > 0 ? (
                          <p className="mt-0.5 max-w-[180px] truncate text-xs text-slate-500">
                            {exercise.secondaryMuscles.join(', ')}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700">
                        {categoryLabel(exercise.category)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm text-slate-800">
                          {workoutTypeLabel(exercise.workoutType)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {affinityClasses.length > 0
                            ? `1.25× for ${affinityClasses.map((entry) => entry.name).join(', ')}`
                            : 'Neutral / cross-class'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {exercise.attributes.map((attribute) => (
                            <span
                              key={attribute}
                              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600"
                            >
                              {attribute}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-slate-800 tabular-nums">
                        {exercise.baseSouls ?? 35}
                      </td>
                      <td className="px-4 py-3">
                        {exercise.videoUrl ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-700">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Guide linked
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">No link</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEdit(exercise.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen ? (
        <CodexFormModal
          key={editingExercise?.id ?? 'new-exercise'}
          exercise={editingExercise}
          onClose={() => {
            setModalOpen(false)
            setEditingId(null)
          }}
        />
      ) : null}
    </div>
  )
}
