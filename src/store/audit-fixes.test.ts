// Fix pass for the confirmed audit findings (store side): restore validation.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadLedger } from './ledger-store'
import { loadQueue } from './queue'
import { isRubric, isViva } from './restore'
import { KEYS } from './storage'
import { startViva } from '../domain/viva'
import { seedRubric } from '../seed/upper-gi-bleed'

let data: Map<string, string>
beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

const roundTrip = (v: unknown): unknown => JSON.parse(JSON.stringify(v))

describe('C11: restore refuses shapes the screens cannot use', () => {
  it('a rubric with no points is not a rubric', () => {
    expect(isRubric(roundTrip({ ...seedRubric(), points: [] }))).toBe(false)
    expect(isRubric(roundTrip(seedRubric()))).toBe(true)
  })
  it('a session whose current prompt asks about a missing point is dropped', () => {
    const viva = startViva(seedRubric())
    expect(isViva(roundTrip(viva))).toBe(true)
    const broken = { ...viva, prompt: { kind: 'targeted', pointId: 'P99', text: 'Which?' } }
    expect(isViva(roundTrip(broken))).toBe(false)
  })
  it('ledger entries need whole-number box and dueDay and string ids', () => {
    const good = { topicId: 't', pointId: 'P1', box: 2, dueDay: 100, lastRung: null }
    data.set(KEYS.ledger, JSON.stringify([good, { ...good, box: 1.5 }, { ...good, dueDay: 'soon' }, { ...good, pointId: 7 }, { ...good, box: null }]))
    expect(loadLedger()).toEqual([good])
  })
  it('queue entries without a valid status are dropped', () => {
    const job = { id: 'a', kind: 'appeal', pointId: 'P1', sessionId: '', tries: 0, status: 'queued', createdAt: 1, error: null }
    data.set(KEYS.queue, JSON.stringify([job, { ...job, id: 'b', status: 'weird' }, { ...job, id: 'c', status: undefined }]))
    expect(loadQueue().map(j => j.id)).toEqual(['a'])
  })
})
