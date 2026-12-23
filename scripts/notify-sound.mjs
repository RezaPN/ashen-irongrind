#!/usr/bin/env node
import { spawnSync } from 'node:child_process'

const mode = process.argv[2] ?? 'attention'

const SOUNDS = {
  attention: { windows: 'Exclamation', mac: 'Glass.aiff', linux: 'dialog-warning', bell: 2 },
  done: { windows: 'Asterisk', mac: 'Hero.aiff', linux: 'complete', bell: 1 },
  error: { windows: 'Hand', mac: 'Basso.aiff', linux: 'dialog-error', bell: 3 },
}

const config = SOUNDS[mode] ?? SOUNDS.attention

function run(command, args) {
  const result = spawnSync(command, args, { encoding: 'utf8', windowsHide: true })
  return result.status === 0
}

let played = false

if (process.platform === 'win32') {
  const script = `Add-Type -AssemblyName System.Windows.Forms; [System.Media.SystemSounds]::${config.windows}.Play(); Start-Sleep -Milliseconds 500`
  played = run('powershell', ['-NoProfile', '-NonInteractive', '-Command', script])
  if (!played) {
    played = run('powershell', [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      '[console]::Beep(880,180); Start-Sleep -Milliseconds 80; [console]::Beep(1175,260)',
    ])
  }
} else if (process.platform === 'darwin') {
  played = run('afplay', [`/System/Library/Sounds/${config.mac}`])
} else {
  const players = [
    ['canberra-gtk-play', ['-i', config.linux]],
    ['paplay', ['/usr/share/sounds/freedesktop/stereo/message.oga']],
    ['paplay', ['/usr/share/sounds/freedesktop/stereo/complete.oga']],
  ]
  for (const [cmd, args] of players) {
    if (run(cmd, args)) {
      played = true
      break
    }
  }
  if (!played) {
    process.stdout.write('\x07'.repeat(config.bell))
    played = true
  }
}

if (!played) {
  process.stderr.write(`Could not play "${mode}" notification sound on ${process.platform}.\n`)
  process.exitCode = 1
}
