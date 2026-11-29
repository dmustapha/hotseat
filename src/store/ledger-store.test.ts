import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadLedger, saveLedger } from './ledger-store'
import { KEYS } from './storage'
import type { LedgerEntry } from '../domain/types'

let data: Map<string, string>
beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

const entry: LedgerEntry = { topicId: 't', pointId: 'P1', box: 2, dueDay: 100, lastRung: 'probed' }

describe('ledger store', () => {
  it('is empty on a fresh profile', () => {
    expect(loadLedger()).toEqual([])
  })
  it('round-trips entries', () => {
    saveLedger([entry])
    expect(loadLedger()).toEqual([entry])
  })
  it('corrupt storage gives an empty ledger', () => {
    data.set(KEYS.ledger, 'oops')
    expect(loadLedger()).toEqual([])
  })
})
