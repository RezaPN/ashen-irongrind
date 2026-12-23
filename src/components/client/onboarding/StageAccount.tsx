import { useState } from 'react'
import { Eye, EyeOff, Info, Lock, Mail } from 'lucide-react'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface StageAccountProps {
  email: string
  password: string
  showErrors: boolean
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
}

export function StageAccount({
  email,
  password,
  showErrors,
  onEmailChange,
  onPasswordChange,
}: StageAccountProps) {
  const [showPassword, setShowPassword] = useState(false)

  const trimmedEmail = email.trim()
  const emailError = !trimmedEmail
    ? 'Enter an email address to bind your account.'
    : !EMAIL_PATTERN.test(trimmedEmail)
      ? 'That email address does not look valid.'
      : null
  const passwordError =
    password.length < 6 ? 'Choose a passphrase of at least 6 characters.' : null

  return (
    <div className="space-y-5">
      <div>
        <label
          htmlFor="onboarding-email"
          className="mb-1.5 block text-xs font-semibold tracking-wide text-bone-200"
        >
          Email Address
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-bone-500"
            aria-hidden="true"
          />
          <input
            id="onboarding-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="wanderer@ashen.realm"
            value={email}
            onChange={(event) => onEmailChange(event.target.value)}
            aria-invalid={showErrors && Boolean(emailError)}
            aria-describedby={
              showErrors && emailError ? 'onboarding-email-error' : undefined
            }
            className={`w-full rounded-xl border bg-ash-950/70 py-3 pr-4 pl-10 text-sm text-bone-50 placeholder:text-bone-600 transition focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
              showErrors && emailError
                ? 'border-crimson-500/60 focus:border-crimson-400'
                : 'border-white/10 focus:border-ember-400/60'
            }`}
          />
        </div>
        {showErrors && emailError ? (
          <p
            id="onboarding-email-error"
            className="mt-1.5 text-xs text-crimson-300"
            role="alert"
          >
            {emailError}
          </p>
        ) : null}
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label
            htmlFor="onboarding-password"
            className="block text-xs font-semibold tracking-wide text-bone-200"
          >
            Passphrase
          </label>
          <span className="text-[10px] text-bone-500">6+ characters</span>
        </div>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-bone-500"
            aria-hidden="true"
          />
          <input
            id="onboarding-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Speak a secret only you know"
            value={password}
            onChange={(event) => onPasswordChange(event.target.value)}
            aria-invalid={showErrors && Boolean(passwordError)}
            aria-describedby={
              showErrors && passwordError ? 'onboarding-password-error' : undefined
            }
            className={`w-full rounded-xl border bg-ash-950/70 py-3 pr-12 pl-10 text-sm text-bone-50 placeholder:text-bone-600 transition focus:ring-2 focus:ring-ember-500/20 focus:outline-none ${
              showErrors && passwordError
                ? 'border-crimson-500/60 focus:border-crimson-400'
                : 'border-white/10 focus:border-ember-400/60'
            }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-bone-500 transition hover:bg-white/[0.05] hover:text-bone-200"
            aria-label={showPassword ? 'Hide passphrase' : 'Show passphrase'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {showErrors && passwordError ? (
          <p
            id="onboarding-password-error"
            className="mt-1.5 text-xs text-crimson-300"
            role="alert"
          >
            {passwordError}
          </p>
        ) : null}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-bone-400">
          This is a local-first demo: your account lives only in this browser's
          Ashen Codex. Your passphrase is never stored or sent anywhere — keep it
          for your own ritual, or pick something simple for the demo.
        </p>
      </div>
    </div>
  )
}
