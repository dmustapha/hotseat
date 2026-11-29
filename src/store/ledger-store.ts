// File: src/store/ledger-store.ts
import { KEYS, load, save } from './storage'
import type { LedgerEntry } from '../domain/types'

export const loadLedger = (): LedgerEntry[] => {
  const raw = load<unknown>(KEYS.ledger, [])
  return Array.isArray(raw) ? raw.filter((e): e is LedgerEntry => typeof e === 'object' && e !== null && typeof (e as LedgerEntry).pointId === 'string') : []
}
export const saveLedger = (entries: LedgerEntry[]): boolean => save(KEYS.ledger, entries)
