// File: src/store/ledger-store.ts
import { KEYS, load, save } from './storage'
import type { LedgerEntry } from '../domain/types'

export const loadLedger = (): LedgerEntry[] => load<LedgerEntry[]>(KEYS.ledger, [])
export const saveLedger = (entries: LedgerEntry[]): void => save(KEYS.ledger, entries)
