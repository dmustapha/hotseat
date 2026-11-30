// Stress class 2: the offline queue under flapping connectivity (online/offline every few hundred ms), jobs added
// mid-drain, retries that must not duplicate appeals, and the privacy switch turned on mid-drain.
// Real store; adjudicator, marker transport, storage and window are FAKES; timers are fake.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ callFeature: vi.fn(), availability: vi.fn(), adjudicate: vi.fn(), report: vi.fn() }))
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
let mod: Mod
let handlers: Record<string, () => void>
const nav = { onLine: false }
const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })
const denied = { verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: 'not stated' }, source: 'in_cloud' }

/** The adjudicator fails while the link is down and answers after 400 ms while it is up (a slow real call). */
function linkAwareAdjudicator(): void {
  h.adjudicate.mockImplementation(
    () => new Promise((resolve, reject) => setTimeout(() => (nav.onLine ? resolve(denied) : reject(new Error('Failed to fetch'))), 400)),
  )
}
const flip = (up: boolean): void => {
  nav.onLine = up
  handlers[up ? 'online' : 'offline']()
}

beforeEach(async () => {
  vi.useFakeTimers()
  const data = new Map<string, string>()
  handlers = {}
  nav.onLine = false
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', nav)
  vi.stubGlobal('window', { addEventListener: (n: string, fn: () => void) => { handlers[n] = fn } })
  Object.values(h).forEach(f => f.mockReset())
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
  vi.resetModules()
  mod = await import('./session-store')
  mod.actions.loadSeed()
  mod.actions.startSession()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const disputedIds = (): string[] => {
  const v = mod.store.get().viva!
  return v.order.filter(id => v.progress[id].status === 'disputed')
}

describe('stress offline: flapping Wi-Fi', () => {
  it('online/offline every 300 ms for 6 s, with a dispute added mid-drain: one verdict per point, nothing stuck, no duplicate job', async () => {
    linkAwareAdjudicator()
    // Two answers that each dispute a point (anchors hit, model says no), both while offline.
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    for (let t = 0; t < 20; t++) {
      flip(t % 2 === 0)
      if (t === 5) await mod.actions.submitAnswer('pantoprazole', 'pantoprazole') // queued while a drain may be running
      await vi.advanceTimersByTimeAsync(300)
    }
    // Stable link: the backoff retries (2/4/8/16 s) or the manual Retry finish every job.
    flip(true)
    await vi.advanceTimersByTimeAsync(20_000)
    void mod.actions.drainQueue(true) // the Data Window Retry button (needed only if a job used up its 5 tries)
    await vi.advanceTimersByTimeAsync(10_000)
    const v = mod.store.get().viva!
    const ids = disputedIds().concat(v.order.filter(id => v.progress[id].appeal.state === 'denied'))
    expect(ids.length).toBeGreaterThan(0)
    for (const id of new Set(ids)) expect(['denied', 'upheld']).toContain(v.progress[id].appeal.state)
    // No job is left waiting forever, and the queue never held two waiting jobs for one point.
    expect(mod.store.get().queue.filter(j => j.status === 'queued' || j.status === 'running')).toEqual([])
    const jobsPerPoint = new Map<string, number>()
    mod.store.get().queue.forEach(j => jobsPerPoint.set(String(j.pointId), (jobsPerPoint.get(String(j.pointId)) ?? 0) + 1))
    jobsPerPoint.forEach(n => expect(n).toBeLessThanOrEqual(1))
  })

  it('a landed verdict is never applied twice even when the same job is retried after a lost reply', async () => {
    let calls = 0
    h.adjudicate.mockImplementation(async () => {
      calls += 1
      if (calls === 1) throw new Error('Failed to fetch') // the reply was lost
      return { verdict: { verdict: 'upheld', quote: 'transfuse at 7', polarity: 'affirms', reason: 'ok' }, source: 'in_cloud' }
    })
    await mod.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    flip(true)
    await vi.advanceTimersByTimeAsync(3_000)
    await mod.actions.drainQueue(true)
    const id = disputedIds()[0] ?? mod.store.get().viva!.order.find(x => mod.store.get().viva!.progress[x].appeal.state === 'upheld')!
    const before = mod.store.get().viva!.progress[id]
    await mod.actions.drainQueue(true)
    expect(mod.store.get().viva!.progress[id]).toEqual(before)
    expect(before.appeal.state).toBe('upheld')
  })
})

describe('stress offline: privacy switched on mid-drain', () => {
  it('appeals still queued when the switch goes on never leave; the one already in flight lands; nothing is retried later', async () => {
    h.adjudicate.mockImplementation(() => new Promise(resolve => setTimeout(() => resolve(denied), 1_000)))
    await mod.actions.submitAnswer('transfuse at 7. pantoprazole. two cannulae. endoscopy within 24', 'x')
    const queued = mod.store.get().queue.filter(j => j.kind === 'appeal').length
    expect(queued).toBeGreaterThan(1)
    flip(true) // the drain starts the first appeal
    await vi.advanceTimersByTimeAsync(100)
    expect(h.adjudicate).toHaveBeenCalledTimes(1)
    mod.actions.setPrivacy(true)
    await vi.advanceTimersByTimeAsync(30_000)
    flip(false)
    flip(true) // an online event under privacy must not drain
    await vi.advanceTimersByTimeAsync(30_000)
    void mod.actions.drainQueue(true)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(h.adjudicate).toHaveBeenCalledTimes(1)
    const v = mod.store.get().viva!
    const states = v.order.filter(id => v.progress[id].status === 'disputed').map(id => v.progress[id].appeal.state)
    expect(states.filter(s => s === 'locked').length).toBe(queued - 1)
    expect(mod.store.get().queue.filter(j => j.status !== 'done')).toEqual([])
    // Switch off again: a locked point is appealable, and it is sent exactly once.
    mod.actions.setPrivacy(false)
    const locked = v.order.find(id => v.progress[id].appeal.state === 'locked')!
    mod.actions.appealPoint(locked)
    mod.actions.appealPoint(locked)
    await vi.advanceTimersByTimeAsync(5_000)
    expect(h.adjudicate).toHaveBeenCalledTimes(2)
    expect(mod.store.get().viva!.progress[locked].appeal.state).toBe('denied')
  })
})
