import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

type NotifyMode = 'attention' | 'done' | 'error'

interface NotifyContext {
  directory?: string
  worktree?: string
}

interface PluginEventPayload {
  type?: string
  properties?: Record<string, unknown>
  payload?: Record<string, unknown>
}

function playSound(mode: NotifyMode, directory?: string): void {
  try {
    const roots = [directory, process.cwd()].filter(
      (value): value is string => typeof value === 'string' && value.length > 0,
    )
    const script = roots
      .map((root) => join(root, 'scripts', 'notify-sound.mjs'))
      .find((candidate) => existsSync(candidate))
    if (!script) return

    const child = spawn(process.execPath, [script, mode], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    child.on('error', () => undefined)
    child.unref()
  } catch {
    // Sound is best-effort and must never break the CLI.
  }
}

export default async function notifySoundPlugin(context: NotifyContext) {
  return {
    event: async ({ event }: { event: PluginEventPayload }) => {
      const type = event?.type ?? ''
      const properties =
        event?.properties ??
        (event?.payload && typeof event.payload === 'object'
          ? (event.payload as Record<string, unknown>).properties ?? event.payload
          : {}) ??
        {}

      if (
        type === 'permission.asked' ||
        type === 'permission.updated' ||
        type === 'question.asked'
      ) {
        playSound('attention', context.directory)
        return
      }

      if (type === 'session.turn.close') {
        const reason = (properties as { reason?: string }).reason
        if (reason === 'error') {
          playSound('error', context.directory)
        } else if (reason === 'completed' && process.env.ASHEN_NOTIFY_DONE !== '0') {
          playSound('done', context.directory)
        }
      }
    },
  }
}

export const NotifySoundPlugin = notifySoundPlugin
