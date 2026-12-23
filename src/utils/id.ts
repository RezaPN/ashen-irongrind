export function createId(prefix: string): string {
  const uuid =
    typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

  const compact = uuid.replaceAll('-', '').slice(0, 12).toUpperCase()
  return `${prefix}-${compact}`
}
