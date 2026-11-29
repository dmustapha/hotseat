// Stress class 1: rapid double-submit and double-click on Answer, Appeal, Forge and Wake, over the real store.
// AI adapters, storage and window are FAKES at the module boundary.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn(), adjudicate: vi.fn(), forge: vi.fn(), report: vi.fn(), wake: vi.fn() }))
vi.mock('../ai/hybrid', () => ({ callFeature: h.callFeature, wakeDeviceModel: h.wake, onRoute: () => () => undefined }))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: h.adjudicate }))
vi.mock('../ai/forge', () => ({ forgeRubric: h.forge }))
vi.mock('../ai/reporter', () => ({ cloudReport: h.report }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: async () => 'unavailable' }))

type Mod = typeof import('./session-store')
let mod: Mod
let handlers: Record<string, (e?: unknown) => void> = {}
const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })
const deferred = <T,>() => {
  let resolve!: (v: T) => void
  const promise = new Promise<T>(r => (resolve = r))
  return { promise, resolve }
}

beforeEach(async () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  handlers = {}
  vi.stubGlobal('window', { addEventListener: (n: string, fn: (e?: unknown) => void) => { handlers[n] = fn } })
  Object.values(h).forEach(f => f.mockReset())
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
  vi.resetModules()
  mod = await import('./session-store')
  mod.actions.loadSeed()
  mod.actions.startSession()
})
afterEach(() => vi.unstubAllGlobals())

describe('stress concurrency: Answer', () => {
  it('five submits in one frame record one turn and mark once', async () => {
    const a = 'transfuse below 7'
    await Promise.all([1, 2, 3, 4, 5].map(() => mod.actions.submitAnswer(a, a)))
    expect(mod.store.get().viva?.turns).toHaveLength(1)
    // One on-device call per candidate point (P2 only) for the single accepted submit.
    expect(h.callFeature).toHaveBeenCalledTimes(1)
  })
  it('"Nothing to add" pressed while an answer is being marked does nothing', async () => {
    const gate = deferred<{ text: string; source: string; ms: number; bytes: number }>()
    h.callFeature.mockReturnValueOnce(gate.promise)
    const marking = mod.actions.submitAnswer('transfuse below 7', 'transfuse below 7')
    await mod.actions.passTurn()
    gate.resolve({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
    await marking
    expect(mod.store.get().viva?.turns).toHaveLength(1)
  })
})

describe('stress concurrency: Appeal', () => {
  it('a double click on Appeal sends ONE adjudication and lands one verdict', async () => {
    const gate = deferred<unknown>()
    h.adjudicate.mockReturnValue(gate.promise)
    vi.stubGlobal('navigator', { onLine: false })
    vi.resetModules()
    mod = await import('./session-store')
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7') // anchors hit, model says no: Disputed, queued offline
    const id = mod.store.get().viva!.order.find(x => mod.store.get().viva!.progress[x].status === 'disputed')!
    mod.actions.appealPoint(id) // offline: stays queued, nothing sent
    expect(h.adjudicate).not.toHaveBeenCalled()
    handlers.online() // data returns: the drain starts the one appeal
    mod.actions.appealPoint(id)
    mod.actions.appealPoint(id)
    mod.actions.appealPoint(id)
    gate.resolve({ verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: 'no' }, source: 'in_cloud' })
    await mod.actions.drainQueue()
    expect(h.adjudicate).toHaveBeenCalledTimes(1)
    expect(mod.store.get().viva?.progress[id].appeal.state).toBe('denied')
    mod.actions.appealPoint(id) // a final verdict cannot be re-rolled
    await mod.actions.drainQueue()
    expect(h.adjudicate).toHaveBeenCalledTimes(1)
  })
})

describe('stress concurrency: Forge and Wake', () => {
  it('a double click on Forge starts ONE cloud forge', async () => {
    const gate = deferred<unknown>()
    h.forge.mockReturnValue(gate.promise)
    const a = mod.actions.forge('notes')
    const b = mod.actions.forge('notes')
    expect(await b).toBe(false)
    gate.resolve({ rubric: null, dropped: [], error: 'x' })
    await a
    expect(h.forge).toHaveBeenCalledTimes(1)
  })
  it('a double click on Wake starts ONE download', async () => {
    const gate = deferred<void>()
    h.wake.mockReturnValue(gate.promise)
    const a = mod.actions.wake()
    const b = mod.actions.wake()
    gate.resolve()
    await Promise.all([a, b])
    expect(h.wake).toHaveBeenCalledTimes(1)
  })
})
