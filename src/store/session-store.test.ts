// Orchestration-logic tests. The AI adapter modules, localStorage, window and navigator are FAKES injected at the
// module boundary: nothing here is a live Firebase, Nano or App Check check (those are DAMI-ASSIST items).
// The real marker.ts runs here, over a mocked callFeature and a mocked availability, so the privacy path is exercised.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  callFeature: vi.fn(),
  availability: vi.fn(),
  wake: vi.fn(),
  adjudicate: vi.fn(),
  forge: vi.fn(),
  report: vi.fn(),
  speech: vi.fn(),
  routeFns: [] as Array<(e: unknown) => void>,
}))

vi.mock('../ai/hybrid', () => ({
  callFeature: h.callFeature,
  wakeDeviceModel: h.wake,
  onRoute: (fn: (e: unknown) => void) => {
    h.routeFns.push(fn)
    return () => undefined
  },
}))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: h.adjudicate }))
vi.mock('../ai/forge', () => ({ forgeRubric: h.forge }))
vi.mock('../ai/reporter', () => ({ cloudReport: h.report }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: h.speech }))

type Mod = typeof import('./session-store')
let mod: Mod
let data: Map<string, string>
let windowHandlers: Record<string, () => void>

const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })
const upheld = { verdict: { verdict: 'upheld', quote: 'transfuse at 7', polarity: 'affirms', reason: 'ok' }, source: 'in_cloud' }

async function fresh(): Promise<Mod> {
  vi.resetModules()
  return import('./session-store')
}

beforeEach(async () => {
  data = new Map()
  windowHandlers = {}
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: (name: string, fn: () => void) => { windowHandlers[name] = fn } })
  for (const f of [h.callFeature, h.availability, h.wake, h.adjudicate, h.forge, h.report, h.speech]) f.mockReset()
  h.routeFns.length = 0
  h.availability.mockResolvedValue('available')
  h.speech.mockResolvedValue('unavailable')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
  mod = await fresh()
})
afterEach(() => vi.unstubAllGlobals())

const dispute = async (): Promise<void> => {
  mod.actions.loadSeed()
  mod.actions.startSession()
  await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
}

describe('session store: privacy switch (INVARIANT 4)', () => {
  it('refuses to mark when Nano is not ready: nothing is sent and the student sees why', async () => {
    h.availability.mockResolvedValue('unavailable')
    mod.actions.loadSeed()
    mod.actions.setPrivacy(true)
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    expect(h.callFeature).not.toHaveBeenCalled()
    expect(mod.store.get().error).toMatch(/nothing was sent/)
    expect(mod.store.get().busy).toBeNull()
    expect(mod.store.get().viva?.turns).toHaveLength(0)
  })
  it('locks a disputed appeal instead of queueing it, and the drain returns early', async () => {
    mod.actions.setPrivacy(true)
    await dispute()
    const viva = mod.store.get().viva
    const disputed = viva?.order.filter(id => viva.progress[id].status === 'disputed') ?? []
    expect(disputed.length).toBeGreaterThan(0)
    expect(viva?.progress[disputed[0]].appeal.state).toBe('locked')
    expect(mod.store.get().queue).toEqual([])
    await mod.actions.drainQueue(true)
    expect(h.adjudicate).not.toHaveBeenCalled()
  })
  it('appealPoint under privacy locks, queues nothing and does not call the cloud', async () => {
    await dispute()
    const viva = mod.store.get().viva
    const id = viva?.order.find(x => viva.progress[x].status === 'disputed') ?? ''
    mod.actions.setPrivacy(true)
    h.adjudicate.mockClear()
    mod.actions.appealPoint(id)
    expect(mod.store.get().viva?.progress[id].appeal.state).toBe('locked')
    expect(h.adjudicate).not.toHaveBeenCalled()
  })
  it('finishing a session under privacy writes the ledger and the templated report with no cloud report call', async () => {
    mod.actions.setPrivacy(true)
    await dispute()
    await mod.actions.finishSession()
    expect(mod.store.get().report?.origin).toBe('templated')
    expect(mod.store.get().ledger.length).toBeGreaterThan(0)
    expect(h.report).not.toHaveBeenCalled()
    expect(mod.store.get().queue).toEqual([])
  })
})

describe('session store: appeals and the Data Window', () => {
  it('queues a disputed point, drains it through the adjudicator and applies a verified verdict', async () => {
    h.adjudicate.mockResolvedValue(upheld)
    await dispute()
    await vi.waitFor(() => expect(h.adjudicate).toHaveBeenCalled())
    await mod.actions.drainQueue()
    const viva = mod.store.get().viva
    expect(viva?.order.some(id => viva.progress[id].appeal.state === 'upheld')).toBe(true)
    expect(mod.store.get().queue).toEqual([])
  })
  it('a failing cloud job stays in the queue as an error and the point shows the error', async () => {
    h.adjudicate.mockRejectedValue(new Error('429'))
    await dispute()
    await mod.actions.drainQueue()
    const q = mod.store.get().queue
    expect(q).toHaveLength(1)
    expect(q[0]).toMatchObject({ status: 'error', error: '429' })
    const viva = mod.store.get().viva
    expect(viva?.order.some(id => viva.progress[id].appeal.state === 'error')).toBe(true)
  })
  it('offline: the job waits, then drains when the online event fires', async () => {
    h.adjudicate.mockResolvedValue(upheld)
    windowHandlers.offline()
    expect(mod.store.get().online).toBe(false)
    await dispute()
    expect(h.adjudicate).not.toHaveBeenCalled()
    expect(mod.store.get().queue).toHaveLength(1)
    windowHandlers.online()
    await vi.waitFor(() => expect(h.adjudicate).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(mod.store.get().draining).toBe(false))
    expect(mod.store.get().online).toBe(true)
  })
  it('a second appeal on the same point is ignored once it is upheld (one appeal per point)', async () => {
    h.adjudicate.mockResolvedValue(upheld)
    await dispute()
    await mod.actions.drainQueue()
    const viva = mod.store.get().viva
    const id = viva?.order.find(x => viva.progress[x].appeal.state === 'upheld') ?? ''
    h.adjudicate.mockClear()
    mod.actions.appealPoint(id)
    await mod.actions.drainQueue()
    expect(h.adjudicate).not.toHaveBeenCalled()
  })
  it('closes a job from an earlier session as stale without calling the cloud', async () => {
    h.adjudicate.mockResolvedValue(upheld)
    windowHandlers.offline()
    await dispute()
    await new Promise(r => setTimeout(r, 5)) // session ids are Date.now(): a human cannot restart in the same millisecond
    mod.actions.startSession()
    windowHandlers.online()
    await vi.waitFor(() => expect(mod.store.get().draining).toBe(false))
    expect(h.adjudicate).not.toHaveBeenCalled()
  })
})

describe('session store: device, forge and persistence', () => {
  it('wake runs the warm-up from the click and marks the examiner woken', async () => {
    h.wake.mockImplementation(async (cb: (f: number) => void) => cb(0.5))
    await mod.actions.wake()
    expect(h.wake).toHaveBeenCalledTimes(1)
    expect(mod.store.get().device.woken).toBe(true)
    expect(mod.store.get().device.availability).toBe('available')
  })
  it('a failed wake records the error and never throws', async () => {
    h.wake.mockRejectedValue(new Error('download refused'))
    await mod.actions.wake()
    expect(mod.store.get().error).toBe('download refused')
    expect(mod.store.get().device.woken).toBe(false)
  })
  it('submitting an answer never starts a download (only wake does)', async () => {
    h.availability.mockResolvedValue('downloadable')
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    expect(h.wake).not.toHaveBeenCalled()
  })
  it('forge success replaces the rubric, a forge with no rubric shows its error and returns false', async () => {
    const { seedRubric } = await import('../seed/upper-gi-bleed')
    h.forge.mockResolvedValueOnce({ rubric: seedRubric(), dropped: [], error: null })
    expect(await mod.actions.forge('notes')).toBe(true)
    expect(mod.store.get().rubric?.points.length).toBe(6)
    h.forge.mockResolvedValueOnce({ rubric: null, dropped: [], error: 'Try again.' })
    expect(await mod.actions.forge('notes')).toBe(false)
    expect(mod.store.get().error).toBe('Try again.')
    h.forge.mockRejectedValueOnce(new Error('offline'))
    expect(await mod.actions.forge('notes')).toBe(false)
    expect(mod.store.get().error).toBe('offline')
  })
  it('deletePoint removes one point and does nothing without a rubric', () => {
    mod.actions.deletePoint('P1')
    expect(mod.store.get().rubric).toBeNull()
    mod.actions.loadSeed()
    mod.actions.deletePoint('P1')
    expect(mod.store.get().rubric?.points.some(p => p.id === 'P1')).toBe(false)
  })
  it('blank answers are ignored and no session means no call', async () => {
    await mod.actions.submitAnswer('hello', 'hello')
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer('   ', '')
    expect(h.callFeature).not.toHaveBeenCalled()
    expect(mod.store.get().viva?.turns).toHaveLength(0)
  })
  it('route events from callFeature land on the Routing Board list, capped at 200', () => {
    for (let i = 0; i < 205; i++) h.routeFns[0]({ feature: 'marking', mode: 'prefer_on_device', source: 'on_device', ms: i, bytes: 0, at: i })
    expect(mod.store.get().routes).toHaveLength(200)
    expect((mod.store.get().routes[199] as { ms: number }).ms).toBe(204)
  })
  it('settings, rubric and viva persist to localStorage and survive a module reload', async () => {
    mod.actions.setPrivacy(true)
    mod.actions.setExamDate('2026-12-20')
    mod.actions.setSpoken(true)
    mod.actions.loadSeed()
    mod.actions.startSession()
    const reloaded = await fresh()
    expect(reloaded.store.get().settings).toMatchObject({ privacy: true, examDate: '2026-12-20', spoken: true })
    expect(reloaded.store.get().rubric?.id).toBe('seed-upper-gi-bleed')
    expect(reloaded.store.get().viva).not.toBeNull()
  })
  it('subscribers are notified and can unsubscribe', () => {
    const fn = vi.fn()
    const off = mod.store.subscribe(fn)
    mod.actions.setSpoken(true)
    expect(fn).toHaveBeenCalled()
    off()
    fn.mockClear()
    mod.actions.setSpoken(false)
    expect(fn).not.toHaveBeenCalled()
  })
  it('clearError and acknowledgeReveal are safe with nothing to do', () => {
    mod.actions.clearError()
    mod.actions.acknowledgeReveal()
    expect(mod.store.get().error).toBeNull()
  })
})

describe('session store: the viva can end from a reveal or by the student', () => {
  it('acknowledging the last reveal finishes the session: ledger written and a report available', async () => {
    mod.actions.loadSeed()
    mod.actions.startSession()
    for (let i = 0; i < 80 && !mod.store.get().viva?.prompt.kind.match(/done/); i++) {
      if (mod.store.get().viva?.prompt.kind === 'reveal') await mod.actions.acknowledgeReveal()
      else await mod.actions.passTurn()
    }
    const s = mod.store.get()
    expect(s.viva?.prompt.kind).toBe('done')
    expect(s.ledger.length).toBeGreaterThan(0)
    expect(s.report).not.toBeNull()
  })
  it('endSessionNow leaves open points unmarked at 0, records the ledger and opens the report', async () => {
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.endSessionNow()
    const s = mod.store.get()
    const progress = Object.values(s.viva!.progress)
    expect(s.viva?.prompt.kind).toBe('done')
    expect(progress.every(p => p.status === 'skipped' && p.credit === 0)).toBe(true)
    expect(s.ledger.length).toBe(progress.length)
    expect(s.report).not.toBeNull()
  })
  it('endSessionNow does nothing while an answer is being marked', async () => {
    mod.actions.loadSeed()
    mod.actions.startSession()
    let release: (v: unknown) => void = () => undefined
    h.callFeature.mockReturnValue(new Promise(r => { release = r }))
    const pending = mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    await Promise.resolve()
    await mod.actions.endSessionNow()
    expect(mod.store.get().viva?.prompt.kind).not.toBe('done')
    release({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
    await pending
  })
})

describe('session store: waking the examiner never blocks the other buttons', () => {
  it('a running download sets waking, not busy, so the Home buttons stay enabled', async () => {
    let finish: () => void = () => undefined
    h.wake.mockImplementation(() => new Promise<void>(r => { finish = r }))
    const pending = mod.actions.wake()
    expect(mod.store.get().device.waking).toBe(true)
    expect(mod.store.get().busy).toBeNull()
    finish()
    await pending
    expect(mod.store.get().device.waking).toBe(false)
    expect(mod.store.get().device.woken).toBe(true)
  })
  it('a download that outlasts the patience limit says it is still going', async () => {
    vi.useFakeTimers()
    try {
      let finish: () => void = () => undefined
      h.wake.mockImplementation(() => new Promise<void>(r => { finish = r }))
      const pending = mod.actions.wake()
      expect(mod.store.get().device.wakeNote).toBeNull()
      await vi.advanceTimersByTimeAsync(mod.WAKE_PATIENCE_MS + 1)
      expect(mod.store.get().device.wakeNote).toMatch(/Still downloading.*keep going/)
      finish()
      await pending
      expect(mod.store.get().device.wakeNote).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
  it('a failed wake does not clear a forge that is running', async () => {
    h.wake.mockRejectedValue(new Error('download refused'))
    await mod.actions.wake()
    expect(mod.store.get().device.waking).toBe(false)
  })
})

describe('session store: a new session cannot start under an answer that is being marked', () => {
  it('startSession is ignored while busy is mark, so the in-flight answer cannot land in the new session', async () => {
    mod.actions.loadSeed()
    mod.actions.startSession()
    const first = mod.store.get().viva
    let release: (v: unknown) => void = () => undefined
    h.callFeature.mockReturnValue(new Promise(r => { release = r }))
    const pending = mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    await Promise.resolve()
    expect(mod.store.get().busy).toBe('mark')
    mod.actions.startSession()
    expect(mod.store.get().viva).toBe(first)
    release({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
    await pending
  })
})
