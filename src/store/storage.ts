// File: src/store/storage.ts
export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable (private window or quota): the app keeps working in memory.
  }
}

export const KEYS = {
  settings: 'hotseat.v1.settings',
  rubric: 'hotseat.v1.rubric',
  viva: 'hotseat.v1.viva',
  queue: 'hotseat.v1.queue',
  ledger: 'hotseat.v1.ledger',
} as const
