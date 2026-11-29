// Stress class 6 + 7: storage quota on setItem, corrupt JSON in every key, an old saved shape, private mode where
// localStorage throws, refresh mid-viva and mid-appeal, two tabs. Real store over FAKE storage, window and AI adapters.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KEYS } from './storage'
import { OTHER_TAB_NOTE, RESTORE_NOTE, STORAGE_NOTE } from './restore'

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
let data: Map<string, string>
let handlers: Record<string, (e?: unknown) => void>
const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })

const storage = (opts: { throwGet?: boolean; throwSet?: boolean } = {}) => ({
  getItem: (k: string) => {
    if (opts.throwGet) throw new DOMException('denied', 'SecurityError')
    return data.get(k) ?? null
  },
  setItem: (k: string, v: string) => {
    if (opts.throwSet) throw new DOMException('full', 'QuotaExceededError')
    data.set(k, v)
  },
})
async function boot(opts: { throwGet?: boolean; throwSet?: boolean } = {}): Promise<Mod> {
  vi.stubGlobal('localStorage', storage(opts))
  vi.resetModules()
  return import('./session-store')
}

beforeEach(() => {
  data = new Map()
  handlers = {}
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: (n: string, fn: (e?: unknown) => void) => { handlers[n] = fn } })
  Object.values(h).forEach(f => f.mockReset())
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
})
afterEach(() => vi.unstubAllGlobals())

describe('stress storage: the browser refuses or breaks storage', () => {
  it('quota exceeded on every setItem: the viva still runs in memory and the student is told once', async () => {
    const mod = await boot({ throwSet: true })
    mod.actions.loadSeed()
    expect(mod.store.get().error).toBe(STORAGE_NOTE)
    mod.actions.clearError()
    mod.actions.startSession()
    await mod.actions.submitAnswer('transfuse below 7', 'transfuse below 7')
    expect(mod.store.get().viva?.turns).toHaveLength(1)
    expect(mod.store.get().error).toBeNull() // said once per page view, not on every write
  })
  it('private mode where localStorage itself throws: defaults load, nothing crashes', async () => {
    const mod = await boot({ throwGet: true, throwSet: true })
    expect(mod.store.get().rubric).toBeNull()
    expect(mod.store.get().settings.privacy).toBe(false)
    mod.actions.loadSeed()
    mod.actions.startSession()
    expect(mod.store.get().viva).not.toBeNull()
  })
  it.each(Object.values(KEYS))('corrupt JSON in %s: the app loads with that part empty', async key => {
    data.set(key, '{"broken": ')
    const mod = await boot()
    expect(() => mod.store.get()).not.toThrow()
    expect(mod.store.get().busy).toBeNull()
  })
  it('valid JSON of the wrong shape in every key: nothing is rendered from it, the student is told', async () => {
    data.set(KEYS.rubric, JSON.stringify({ id: 'r', points: 'many' }))
    data.set(KEYS.viva, JSON.stringify({ rubric: null, progress: [] }))
    data.set(KEYS.queue, JSON.stringify({ not: 'a list' }))
    data.set(KEYS.ledger, JSON.stringify([{ pointId: 7 }, 'x', null]))
    data.set(KEYS.settings, JSON.stringify(['privacy']))
    const mod = await boot()
    const s = mod.store.get()
    expect(s.rubric).toBeNull()
    expect(s.viva).toBeNull()
    expect(s.queue).toEqual([])
    expect(s.ledger).toEqual([])
    expect(s.error).toBe(RESTORE_NOTE)
  })
  it('an old-build viva (points without an appeal object) is dropped, the rubric is kept', async () => {
    const first = await boot()
    first.actions.loadSeed()
    first.actions.startSession()
    const old = JSON.parse(data.get(KEYS.viva)!)
    Object.values(old.progress as Record<string, Record<string, unknown>>).forEach(p => delete p.appeal)
    data.set(KEYS.viva, JSON.stringify(old))
    const mod = await boot()
    expect(mod.store.get().viva).toBeNull()
    expect(mod.store.get().rubric?.id).toBe('seed-upper-gi-bleed')
    expect(mod.store.get().error).toBe(RESTORE_NOTE)
  })
  it('a damaged privacy value fails closed (on), so answers never leave by accident', async () => {
    data.set(KEYS.settings, JSON.stringify({ privacy: 'false', examDate: 12, spoken: 'yes', lang: '<script>' }))
    const mod = await boot()
    expect(mod.store.get().settings).toEqual({ privacy: true, examDate: null, spoken: false, lang: 'en-NG' })
  })
})

describe('stress refresh: back, forward and reload mid-viva', () => {
  it('a reload mid-viva resumes on the same question with the same marks', async () => {
    const first = await boot()
    first.actions.loadSeed()
    first.actions.startSession()
    await first.actions.submitAnswer('transfuse below 7', 'transfuse below 7')
    const before = first.store.get().viva!
    const mod = await boot()
    expect(mod.store.get().viva?.prompt).toEqual(before.prompt)
    expect(mod.store.get().viva?.progress).toEqual(before.progress)
  })
  it('a reload while the cloud was deciding an appeal: the point is not stuck "running"; its job runs again by itself', async () => {
    vi.stubGlobal('navigator', { onLine: false })
    const first = await boot()
    first.actions.loadSeed()
    first.actions.startSession()
    await first.actions.submitAnswer('transfuse at 7', 'transfuse at 7') // Disputed, queued while offline
    // Simulate the crash moment: the saved point says running and the saved job says running.
    const viva = JSON.parse(data.get(KEYS.viva)!)
    const id = (viva.order as string[]).find(x => viva.progress[x].status === 'disputed')!
    viva.progress[id].appeal.state = 'running'
    data.set(KEYS.viva, JSON.stringify(viva))
    data.set(KEYS.queue, JSON.stringify(JSON.parse(data.get(KEYS.queue)!).map((j: Record<string, unknown>) => ({ ...j, status: 'running' }))))
    vi.stubGlobal('navigator', { onLine: true })
    h.adjudicate.mockResolvedValue({ verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: 'no' }, source: 'in_cloud' })
    const mod = await boot()
    expect(mod.store.get().viva?.progress[id].appeal.state).toBe('queued')
    await mod.actions.resumeQueue()
    expect(h.adjudicate).toHaveBeenCalledTimes(1)
    expect(mod.store.get().viva?.progress[id].appeal.state).toBe('denied')
  })
  it('a "running" point with no job left (the queue was lost) becomes re-appealable, never stuck', async () => {
    const first = await boot()
    first.actions.loadSeed()
    first.actions.startSession()
    await first.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    const viva = JSON.parse(data.get(KEYS.viva)!)
    const id = (viva.order as string[]).find(x => viva.progress[x].status === 'disputed')!
    viva.progress[id].appeal.state = 'running'
    data.set(KEYS.viva, JSON.stringify(viva))
    data.set(KEYS.queue, '[]')
    const { canAppeal } = await import('../domain/appeal')
    const mod = await boot()
    expect(mod.store.get().viva?.progress[id].appeal.state).toBe('error')
    expect(canAppeal(mod.store.get().viva!, id)).toBe(true)
  })
})

describe('stress two tabs', () => {
  it('another tab writing Hot Seat keys is said once; other sites\' keys are ignored', async () => {
    const mod = await boot()
    handlers.storage({ key: 'someone.else' })
    expect(mod.store.get().error).toBeNull()
    handlers.storage({ key: KEYS.viva })
    expect(mod.store.get().error).toBe(OTHER_TAB_NOTE)
    mod.actions.clearError()
    handlers.storage({ key: KEYS.viva })
    expect(mod.store.get().error).toBeNull()
  })
})
