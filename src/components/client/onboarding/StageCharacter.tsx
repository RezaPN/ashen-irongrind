import { useRef, useState, type ChangeEvent } from 'react'
import { Check, ImagePlus, Sparkles, TriangleAlert, Upload, X } from 'lucide-react'
import type { OnboardingDraft } from '../../../types'
import { DEFAULT_SPRITE_PRESET_ID, SPRITE_PRESETS } from '../../../data/sprites'
import { Sprite } from '../../shared/Sprite'

const MAX_PNG_BYTES = 1_048_576
const MAX_DATA_URL_LENGTH = 1_500_000

interface StageCharacterProps {
  draft: OnboardingDraft
  showErrors: boolean
  updateOnboardingDraft: (patch: Partial<OnboardingDraft>) => void
}

export function StageCharacter({
  draft,
  showErrors,
  updateOnboardingDraft,
}: StageCharacterProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [uploadNote, setUploadNote] = useState<string | null>(null)
  const [isReading, setIsReading] = useState(false)

  const trimmedName = draft.characterName.trim()
  const nameError =
    trimmedName.length < 2
      ? 'Give your character a name of at least 2 characters.'
      : trimmedName.length > 28
        ? 'Keep the name to 28 characters or fewer.'
        : null

  const customSprite = draft.sprite.kind === 'custom' ? draft.sprite : null

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setUploadNote(null)
    setUploadError(null)

    const isPng =
      file.type === 'image/png' ||
      (file.type === '' && file.name.toLowerCase().endsWith('.png'))

    if (!isPng) {
      setUploadError(
        'Only PNG files are accepted for a custom sprite. Transparent PNGs work best.',
      )
      return
    }

    if (file.size > MAX_PNG_BYTES) {
      setUploadError(
        'That PNG is larger than 1 MB. Choose a smaller sprite so it stores safely in localStorage.',
      )
      return
    }

    setIsReading(true)
    const reader = new FileReader()

    reader.onerror = () => {
      setIsReading(false)
      setUploadError('Could not read that PNG file. Try another image.')
    }

    reader.onload = () => {
      setIsReading(false)
      const result = typeof reader.result === 'string' ? reader.result : ''
      if (!result.startsWith('data:image/png;base64,')) {
        setUploadError('The file could not be decoded as a PNG image.')
        return
      }
      if (result.length > MAX_DATA_URL_LENGTH) {
        setUploadError(
          'That PNG is too large once encoded. Choose a smaller sprite file.',
        )
        return
      }
      updateOnboardingDraft({
        sprite: {
          kind: 'custom',
          dataUrl: result,
          fileName: file.name,
        },
      })
      setUploadNote(`Custom sprite bound: ${file.name}`)
    }

    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="onboarding-character-name"
            className="block text-xs font-semibold tracking-wide text-bone-200"
          >
            Character Name
          </label>
          <span className="font-mono text-[10px] text-bone-500">
            {draft.characterName.length}/28
          </span>
        </div>
        <input
          id="onboarding-character-name"
          type="text"
          maxLength={28}
          autoComplete="off"
          placeholder="Name the one who wakes…"
          value={draft.characterName}
          onChange={(event) =>
            updateOnboardingDraft({ characterName: event.target.value })
          }
          aria-invalid={showErrors && Boolean(nameError)}
          aria-describedby={
            showErrors && nameError ? 'onboarding-name-error' : undefined
          }
          className={`w-full rounded-xl border bg-ash-950/70 px-4 py-3 text-sm text-bone-50 placeholder:text-bone-600 transition focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
            showErrors && nameError
              ? 'border-crimson-500/60 focus:border-crimson-400'
              : 'border-white/10 focus:border-ember-400/60'
          }`}
        />
        {showErrors && nameError ? (
          <p
            id="onboarding-name-error"
            className="mt-1.5 text-xs text-crimson-300"
            role="alert"
          >
            {nameError}
          </p>
        ) : null}
      </div>

      <div>
        <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold tracking-wide text-bone-200">
              Choose a Vessel Sprite
            </h3>
            <p className="mt-0.5 text-xs text-bone-500">
              Select a preset, or bind your own transparent PNG.
            </p>
          </div>
          <span className="rounded-full border border-white/[0.08] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-bone-500">
            pixelated · crisp edges
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {SPRITE_PRESETS.map((preset) => {
            const selected =
              draft.sprite.kind === 'preset' &&
              draft.sprite.presetId === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  updateOnboardingDraft({
                    sprite: { kind: 'preset', presetId: preset.id },
                  })
                  setUploadError(null)
                  setUploadNote(null)
                }}
                className={`group relative flex flex-col items-center gap-2 rounded-xl border p-3 text-center transition ${
                  selected
                    ? 'border-ember-400/70 bg-ember-500/[0.09] shadow-[0_0_0_1px_rgba(255,139,61,0.35),0_14px_36px_-22px_rgba(242,101,34,0.8)]'
                    : 'border-white/[0.07] bg-ash-950/45 hover:border-white/15 hover:bg-white/[0.035]'
                }`}
              >
                {selected ? (
                  <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-ember-500 text-ash-950">
                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                  </span>
                ) : null}
                <span
                  className={`flex h-16 w-16 items-center justify-center rounded-lg border ${
                    selected
                      ? 'border-ember-400/30 bg-ash-950/70'
                      : 'border-white/[0.06] bg-ash-950/60'
                  }`}
                >
                  <Sprite sprite={{ kind: 'preset', presetId: preset.id }} size={52} alt={preset.name} />
                </span>
                <span className="text-xs font-semibold text-bone-100">
                  {preset.name}
                </span>
                <span className="text-[10px] leading-snug text-bone-500">
                  {preset.description}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="rounded-xl border border-white/[0.07] bg-ash-950/40 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gold-400/25 bg-gold-400/10 text-gold-300">
              <ImagePlus className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-xs font-semibold text-bone-100">
                Upload Custom PNG Sprite
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-bone-500">
                Transparent PNG, up to 1 MB. Stored locally in your codex and
                rendered with{' '}
                <code className="rounded bg-white/[0.06] px-1 py-0.5 font-mono text-[10px] text-bone-300">
                  image-rendering: pixelated
                </code>
                .
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,.png"
              className="sr-only"
              onChange={handleFileChange}
              tabIndex={-1}
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isReading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold text-bone-100 transition hover:border-ember-400/45 hover:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {isReading ? 'Reading PNG…' : 'Upload Custom PNG Sprite'}
            </button>
          </div>
        </div>

        {customSprite ? (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-ember-500/25 bg-ember-500/[0.07] px-3 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-ash-950/70">
                <Sprite
                  sprite={customSprite}
                  size={38}
                  alt={`${draft.characterName || 'Character'} custom sprite`}
                />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-bone-100">
                  {customSprite.fileName}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10px] text-bone-400">
                  <Sparkles className="h-3 w-3 text-ember-300" aria-hidden="true" />
                  Custom PNG sprite active
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                updateOnboardingDraft({
                  sprite: { kind: 'preset', presetId: DEFAULT_SPRITE_PRESET_ID },
                })
                setUploadError(null)
                setUploadNote(null)
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-bone-300 transition hover:border-crimson-400/40 hover:text-crimson-300"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Remove
            </button>
          </div>
        ) : null}

        {uploadError ? (
          <p
            className="mt-3 flex items-start gap-2 rounded-lg border border-crimson-500/30 bg-crimson-500/10 px-3 py-2 text-xs text-crimson-300"
            role="alert"
          >
            <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {uploadError}
          </p>
        ) : null}
        {uploadNote ? (
          <p
            className="mt-3 flex items-start gap-2 rounded-lg border border-tide-400/25 bg-tide-400/10 px-3 py-2 text-xs text-tide-300"
            role="status"
          >
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {uploadNote}
          </p>
        ) : null}
      </div>
    </div>
  )
}
