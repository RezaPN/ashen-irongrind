let audioContext: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (audioContext) return audioContext

  const audioWindow = window as typeof window & {
    webkitAudioContext?: typeof AudioContext
  }
  const AudioContextCtor = window.AudioContext ?? audioWindow.webkitAudioContext
  if (!AudioContextCtor) return null

  try {
    audioContext = new AudioContextCtor()
  } catch {
    audioContext = null
  }
  return audioContext
}

export function primeAudio(): boolean {
  const context = getAudioContext()
  if (!context) return false
  try {
    if (context.state === 'suspended') {
      void context.resume()
    }
    return true
  } catch {
    return false
  }
}

export function playRestChime(): boolean {
  const context = getAudioContext()
  if (!context) return false

  try {
    if (context.state === 'suspended') {
      void context.resume()
    }

    const now = context.currentTime
    const notes = [
      { frequency: 659.25, start: 0, duration: 0.22 },
      { frequency: 880, start: 0.24, duration: 0.38 },
    ]

    notes.forEach((note) => {
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.setValueAtTime(note.frequency, now + note.start)
      gain.gain.setValueAtTime(0.0001, now + note.start)
      gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02)
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + note.start + note.duration,
      )
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start(now + note.start)
      oscillator.stop(now + note.start + note.duration + 0.03)
    })

    return true
  } catch {
    return false
  }
}
