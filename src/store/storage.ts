// File: src/store/storage.ts
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

/** False when the browser refused the write (quota, private window): the app keeps working in memory and says so. */
export function save(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const KEYS = {
  settings: 'hotseat.v1.settings',
  rubric: 'hotseat.v1.rubric',
  viva: 'hotseat.v1.viva',
  queue: 'hotseat.v1.queue',
  ledger: 'hotseat.v1.ledger',
} as const
