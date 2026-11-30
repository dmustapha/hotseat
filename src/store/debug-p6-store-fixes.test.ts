// Debug Phase 6: regression tests for the Phase 5 ai/store critique (debug-results/phase-5-ai-store-critique.md)
// and frontend M1 (the silent turn). The AI adapter modules are fakes at the module boundary; the real store,
// queue and domain run. Timers are fake only where a retry backoff is being proved.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  callFeature: vi.fn(),
  availability: vi.fn(),
  adjudicate: vi.fn(),
  report: vi.fn(),
}))
vi.mock('../ai/hybrid', () => ({ callFeature: h.callFeature, wakeDeviceModel: vi.fn(), onRoute: () => () => undefined }))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: h.adjudicate }))
vi.mock('../ai/forge', () => ({ forgeRubric: vi.fn() }))
vi.mock('../ai/reporter', () => ({ cloudReport: h.report }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: async () => 'unavailable' }))

type Mod = typeof import('./session-store')
let data: Map<string, string>
let handlers: Record<string, () => void>
const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })
const upheld = { verdict: { verdict: 'upheld', quote: 'transfuse at 7', polarity: 'affirms', reason: 'ok' }, source: 'in_cloud' }

async function fresh(): Promise<Mod> {
  vi.resetModules()
  return import('./session-store')
}
const disputedIds = (mod: Mod): string[] => {
  const v = mod.store.get().viva
  return v ? v.order.filter(id => v.progress[id].status === 'disputed') : []
}

beforeEach(() => {
  data = new Map()
  handlers = {}
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: (n: string, fn: () => void) => { handlers[n] = fn } })
  for (const f of [h.callFeature, h.availability, h.adjudicate, h.report]) f.mockReset()
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('M-1: the first call after Wi-Fi returns may fail; the queue retries by itself', () => {
  it('an appeal that fails once is re-drained on the backoff and lands', async () => {
    const mod = await fresh()
    handlers.offline()
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    expect(mod.store.get().queue).toHaveLength(1)
    vi.useFakeTimers()
    h.adjudicate.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValue(upheld)
    handlers.online()
    await vi.advanceTimersByTimeAsync(0)
    expect(mod.store.get().queue[0]?.status).toBe('error')
    await vi.advanceTimersByTimeAsync(mod.RETRY_DELAYS_MS[0] + 10)
    expect(h.adjudicate).toHaveBeenCalledTimes(2)
    const v = mod.store.get().viva
    expect(v?.order.some(id => v.progress[id].appeal.state === 'upheld')).toBe(true)
    expect(mod.store.get().queue).toEqual([])
  })
  it('a report that could not reach the cloud is queued for THIS session and retried, not marked done', async () => {
    const mod = await fresh()
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.finishSession()
    const job = mod.store.get().queue.find(j => j.kind === 'report')
    expect(job?.sessionId).toBe(String(mod.store.get().viva?.startedAt))
    h.report.mockResolvedValue({ summary: 's', items: [], dropped: 0, stats: {}, origin: 'cloud' })
    await mod.actions.drainQueue(true)
    expect(mod.store.get().report?.origin).toBe('cloud')
    expect(mod.store.get().queue).toEqual([])
  })
})

describe('M-2: a dispute queued while a drain is running is picked up by that drain', () => {
  it('the second appeal runs before the drain promise resolves', async () => {
    const mod = await fresh()
    mod.actions.loadSeed()
    mod.actions.startSession()
    let release: () => void = () => undefined
    h.adjudicate.mockImplementationOnce(() => new Promise(r => { release = () => r(upheld) })).mockResolvedValue({ ...upheld, verdict: { ...upheld.verdict, verdict: 'denied', quote: '' } })
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    const drain = mod.actions.drainQueue()
    await mod.actions.submitAnswer('scope within 24 hours', 'scope within 24 hours')
    release()
    await drain
    expect(h.adjudicate).toHaveBeenCalledTimes(2)
    expect(mod.store.get().queue).toEqual([])
  })
})

describe('S-2: turning the privacy switch on locks appeals that were already waiting', () => {
  it('queued appeals become locked and their jobs are dropped', async () => {
    const mod = await fresh()
    handlers.offline()
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    expect(mod.store.get().queue.length).toBeGreaterThan(0)
    mod.actions.setPrivacy(true)
    const v = mod.store.get().viva
    disputedIds(mod).forEach(id => expect(v?.progress[id].appeal.state).toBe('locked'))
    expect(mod.store.get().queue).toEqual([])
  })
})

describe('S-3: a verdict that lands after a new session started is not applied to it', () => {
  it('the new session keeps its points untouched', async () => {
    const mod = await fresh()
    mod.actions.loadSeed()
    mod.actions.startSession()
    let release: () => void = () => undefined
    h.adjudicate.mockImplementation(() => new Promise(r => { release = () => r(upheld) }))
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    await new Promise(r => setTimeout(r, 5))
    mod.actions.startSession()
    release()
    await mod.actions.drainQueue()
    await new Promise(r => setTimeout(r, 0))
    const v = mod.store.get().viva
    expect(v?.order.every(id => v.progress[id].appeal.state === 'none' || v.progress[id].status === 'open')).toBe(true)
    expect(v?.order.some(id => v.progress[id].status === 'credited')).toBe(false)
  })
})

describe('S-5 and S-12: queue dedupe per session; stored junk cannot crash the app on load', () => {
  it('a stale appeal for the same point does not block the new session', async () => {
    const { enqueue } = await import('./queue')
    const q = enqueue(enqueue([], 'appeal', 'P2', 1, 'old'), 'appeal', 'P2', 2, 'new')
    expect(q).toHaveLength(2)
  })
  it('"null" or garbage in the stored queue and ledger loads as empty', async () => {
    data.set('hotseat.v1.queue', 'null')
    data.set('hotseat.v1.ledger', '{"x":1}')
    const mod = await fresh()
    expect(mod.store.get().queue).toEqual([])
    expect(mod.store.get().ledger).toEqual([])
  })
})

describe('frontend M1: a silent turn ("Nothing to add" / "I don\'t know") moves the ladder with no model call', () => {
  it('open, then a pass at "Anything else?" goes to a probe, then a pass at the probe reveals the note line', async () => {
    const mod = await fresh()
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('I would transfuse', 'I would transfuse')
    expect(mod.store.get().viva?.prompt.kind).toBe('more')
    const calls = h.callFeature.mock.calls.length
    await mod.actions.passTurn()
    expect(mod.store.get().viva?.prompt.kind).toBe('targeted')
    await mod.actions.passTurn()
    expect(mod.store.get().viva?.prompt.kind).toBe('reveal')
    expect(h.callFeature.mock.calls.length).toBe(calls)
  })
})

describe('C10: slow DNS after reconnect gets five tries over about 30 s', () => {
  it('the budget is five tries and the backoff adds up to about thirty seconds', async () => {
    const mod = await fresh()
    const queue = await import('./queue')
    expect(queue.MAX_TRIES).toBe(5)
    expect(mod.RETRY_DELAYS_MS).toHaveLength(queue.MAX_TRIES - 1)
    expect(mod.RETRY_DELAYS_MS.reduce((a, b) => a + b, 0)).toBe(30_000)
  })
  it('an appeal that fails four times in a row still lands on the fifth try, by itself', async () => {
    const mod = await fresh()
    handlers.offline()
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    vi.useFakeTimers()
    h.adjudicate.mockReset()
    for (let i = 0; i < 4; i++) h.adjudicate.mockRejectedValueOnce(new Error('Failed to fetch'))
    h.adjudicate.mockResolvedValue(upheld)
    handlers.online()
    await vi.advanceTimersByTimeAsync(31_000)
    expect(h.adjudicate).toHaveBeenCalledTimes(5)
    const v = mod.store.get().viva
    expect(v?.order.some(id => v.progress[id].appeal.state === 'upheld')).toBe(true)
  })
})
