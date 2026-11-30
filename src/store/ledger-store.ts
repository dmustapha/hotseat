// File: src/store/ledger-store.ts
import { KEYS, load, save } from './storage'
import type { LedgerEntry } from '../domain/types'
import { isLedgerEntry } from './restore'

export const loadLedger = (): LedgerEntry[] => {
  const raw = load<unknown>(KEYS.ledger, [])
  return Array.isArray(raw) ? raw.filter(isLedgerEntry) : []
}
export const saveLedger = (entries: LedgerEntry[]): boolean => save(KEYS.ledger, entries)
