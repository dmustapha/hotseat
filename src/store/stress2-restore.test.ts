// Stress round 2, class C: saved-state corruption, mutated at random. Saved sessions, queues, ledgers, rubrics and settings
// get fields deleted, types swapped, Infinity, huge arrays, prototype keys and deep nesting. Properties (S4): restore never
// throws, the state it returns never makes passTurn / submitAnswer / endSessionNow / finishSession / appealPoint throw or
// leave a busy flag set, and Object.prototype is untouched afterwards. Real restore code and real store; model is a stub.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyGrades, startViva } from '../domain/viva'
import { updateLedger } from '../domain/ledger'
import { enqueue } from './queue'
import { KEYS } from './storage'
import { seedRubric } from '../seed/upper-gi-bleed'
import { SEED, chance, int, logFuzz, pick, rng } from '../stress2-util'
import type { Rand } from '../stress2-util'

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

type Json = unknown
const verdictNo = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })

/** A real saved world: a session with a credited point, a disputed one, a queued appeal and a ledger. */
function validWorld(): Record<string, Json> {
  const rubric = seedRubric()
  let viva = startViva(rubric)
  viva = applyGrades(viva, 'two large bore cannulae and I would transfuse below 7', [
    { pointId: 'P1', verdict: { credited: true, quote: 'two large bore cannulae', polarity: 'affirms' }, source: 'on_device' },
    { pointId: 'P2', verdict: { credited: false, quote: '', polarity: 'negates' }, source: 'on_device' },
  ], 0, 1)
  const queue = enqueue([], 'appeal', 'P2', 5, String(viva.startedAt))
  const ledger = updateLedger([], rubric.id, viva.order.map(id => viva.progress[id]), 20000, null)
  return {
    [KEYS.rubric]: rubric,
    [KEYS.viva]: viva,
    [KEYS.queue]: queue,
    [KEYS.ledger]: ledger,
    [KEYS.settings]: { privacy: false, examDate: '2026-12-20', spoken: false, lang: 'en-NG' },
  }
}

const PROTO_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'hasOwnProperty']
const clone = (v: Json): Json => JSON.parse(JSON.stringify(v))

function paths(v: Json, here: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] {
  out.push(here)
  if (here.length < 7 && typeof v === 'object' && v !== null) {
    const entries = Array.isArray(v) ? Array.from({ length: Math.min(12, v.length) }, (_, i) => [i, v[i]] as const) : Object.entries(v).map(([k, x]) => [k, x] as const)
    entries.forEach(([k, x]) => paths(x, [...here, k], out))
  }
  return out
}
const at = (root: Json, path: (string | number)[]): Json => path.reduce<Json>((v, k) => (v as Record<string | number, Json>)[k], root)

const deep = (n: number): Json => {
  let v: Json = {}
  for (let i = 0; i < n; i++) v = { self: v }
  return v
}
function ownProto(value: Json): Json {
  const o: Record<string, Json> = {}
  Object.defineProperty(o, '__proto__', { value, enumerable: true, writable: true, configurable: true })
  return o
}

/** One random corruption of the value at a random path. */
function corrupt(r: Rand, root: Json): Json {
  const ps = paths(root).filter(p => p.length > 0)
  if (ps.length === 0) return root
  const path = pick(r, ps)
  const parent = at(root, path.slice(0, -1)) as Record<string | number, Json>
  const key = path[path.length - 1]
  const swapIn: Json[] = [null, '', 0, -1, 1.5, true, false, 'x', [], {}, '__INF__', '__NEG__', 'constructor', ['a'], { terms: 'x' }, 10 ** 15, ownProto({ polluted: true }), { constructor: { prototype: { polluted: true } } }, Array.from({ length: 4_000 }, (_, i) => `P${i}`), deep(1500)]
  const op = int(r, 0, 4)
  if (op === 0) {
    if (Array.isArray(parent)) Array.prototype.splice.call(parent, Number(key), 1)
    else delete parent[key]
  } else if (op === 1 || op === 2) parent[key] = clone(pick(r, swapIn))
  else if (op === 3) {
    const target = at(root, path)
    if (typeof target === 'object' && target !== null && !Array.isArray(target)) Object.defineProperty(target, pick(r, PROTO_KEYS), { value: pick(r, [{ polluted: true }, 'x', null, 7]), enumerable: true, writable: true, configurable: true })
  } else if (Array.isArray(parent)) Array.prototype.push.apply(parent, Array.from({ length: int(r, 1, 800) }, () => clone(parent[0] ?? 'x')))
  else parent[key] = parent[key] === undefined ? 0 : [parent[key], parent[key]]
  return root
}

function serialise(r: Rand, v: Json): string {
  let text = JSON.stringify(v)
  text = text.replaceAll('"__INF__"', '1e999').replaceAll('"__NEG__"', '-1e999')
  if (chance(r, 0.05)) text = text.slice(0, int(r, 0, text.length)) // truncated write
  if (chance(r, 0.03)) text = text.replace(/\d+/, 'NaN')
  return text
}

/** One corrupted browser: every key may be corrupted 0 to 3 times. */
function corruptedWorld(r: Rand): Record<string, string> {
  const world = validWorld()
  const out: Record<string, string> = {}
  Object.entries(world).forEach(([key, value]) => {
    let v = clone(value)
    if (chance(r, 0.7)) for (let n = int(r, 1, 3); n > 0; n--) v = corrupt(r, v)
    out[key] = serialise(r, v)
  })
  return out
}

const protoNames = (): string[] => [...Object.getOwnPropertyNames(Object.prototype), ...Object.getOwnPropertyNames(Array.prototype), ...Object.getOwnPropertyNames(Function.prototype)].sort()
const PROTO_BEFORE = protoNames().join(',')
const clean = (): void => {
  expect(protoNames().join(',')).toBe(PROTO_BEFORE)
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  expect(([] as unknown as Record<string, unknown>).polluted).toBeUndefined()
}

type Mod = typeof import('./session-store')
let data = new Map<string, string>()
let mod: Mod | null = null
async function boot(saved: Record<string, string>): Promise<Mod> {
  data = new Map(Object.entries(saved))
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined })
  vi.resetModules()
  return import('./session-store')
}

beforeEach(() => {
  Object.values(h).forEach(f => f.mockReset())
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: verdictNo, source: 'on_device', ms: 1, bytes: 0 })
  h.report.mockRejectedValue(new Error('no cloud'))
  h.adjudicate.mockRejectedValue(new Error('no cloud'))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  mod = null
})

describe('stress2 restore: validators over thousands of corrupted saves', () => {
  const CASES = 3000
  afterAll(() => logFuzz('C-restore-validators', CASES))
  it('isRubric, isViva, loadQueue, loadLedger and loadSettings never throw, and what passes is safe for the domain code (S4)', async () => {
    const { isRubric, isViva, settleInterrupted } = await import('./restore')
    const { loadQueue } = await import('./queue')
    const { loadLedger } = await import('./ledger-store')
    const { loadSettings } = await import('./settings')
    const { endViva, afterReveal, score, isDone } = await import('../domain/viva')
    const { templatedReport } = await import('../domain/report')
    const { canAppeal } = await import('../domain/appeal')
    const r = rng(SEED + 3)
    const failures: string[] = []
    let accepted = 0
    for (let i = 0; i < CASES; i++) {
      const saved = corruptedWorld(r)
      data = new Map(Object.entries(saved))
      vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: () => undefined })
      try {
        const { load } = await import('./storage')
        const rubric = load<unknown>(KEYS.rubric, null)
        const viva = load<unknown>(KEYS.viva, null)
        loadQueue()
        loadLedger()
        loadSettings()
        isRubric(rubric)
        if (!isViva(viva)) continue
        accepted++
        const settled = settleInterrupted(viva, () => chance(r, 0.5))
        endViva(settled)
        afterReveal(settled)
        score(settled)
        isDone(settled)
        templatedReport(settled)
        settled.order.forEach(id => canAppeal(settled, id))
      } catch (e) {
        failures.push(`case ${i}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 160))
      }
    }
    expect(accepted).toBeGreaterThan(100)
    expect(failures.slice(0, 8)).toEqual([])
    clean()
  }, 120_000)
})

describe('stress2 restore: the real store booted on corrupted saves, then driven (S4)', () => {
  const CASES = 250
  afterAll(() => logFuzz('C-restore-store', CASES))
  it('every action on a restored state resolves, leaves no busy flag, and pollutes nothing', async () => {
    const r = rng(SEED + 4)
    const failures: string[] = []
    for (let i = 0; i < CASES; i++) {
      const saved = corruptedWorld(r)
      const stage = `case ${i}`
      try {
        mod = await boot(saved)
        const { actions, store } = mod
        await actions.passTurn()
        await actions.submitAnswer('transfuse below 7 and two large bore cannulae', 'transfuse below 7 and two large bore cannulae')
        store.get().viva?.order.forEach(id => actions.appealPoint(id))
        await actions.drainQueue()
        actions.acknowledgeReveal()
        await actions.endSessionNow()
        await actions.finishSession()
        await actions.resumeQueue()
        actions.startSession()
        actions.setPrivacy(chance(r, 0.5))
        await actions.drainQueue(true)
        if (store.get().busy !== null) failures.push(`${stage}: busy stuck on ${store.get().busy}`)
      } catch (e) {
        failures.push(`${stage}: ${e instanceof Error ? `${e.message} @ ${(e.stack ?? '').split('\n').slice(1, 3).join(' | ')}` : String(e)}`.slice(0, 400))
      }
      vi.unstubAllGlobals()
    }
    expect(failures.slice(0, 8)).toEqual([])
    clean()
  }, 120_000)
})

describe('stress2 restore: named hostile saves', () => {
  it('a saved appeal job for a point the session does not have fails as a job, never as an exception out of drainQueue', async () => {
    const saved = Object.fromEntries(Object.entries(validWorld()).map(([k, v]) => [k, JSON.stringify(v)]))
    const queue = JSON.parse(saved[KEYS.queue]) as { pointId: string }[]
    queue[0].pointId = 'P99'
    saved[KEYS.queue] = JSON.stringify(queue)
    mod = await boot(saved)
    await expect(mod.actions.drainQueue()).resolves.toBeUndefined()
    expect(mod.store.get().draining).toBe(false)
  })
  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])('a rubric whose point id is %j runs a whole session without throwing or polluting', async id => {
    const world = validWorld()
    const rubric = seedRubric()
    rubric.points = rubric.points.map((p, i) => (i === 0 ? { ...p, id } : p))
    const viva = startViva(rubric)
    world[KEYS.rubric] = rubric
    world[KEYS.viva] = viva
    world[KEYS.queue] = []
    mod = await boot(Object.fromEntries(Object.entries(world).map(([k, v]) => [k, JSON.stringify(v)])))
    const { actions, store } = mod
    await actions.submitAnswer('two large bore cannulae and transfuse below 7', 'two large bore cannulae and transfuse below 7')
    await actions.passTurn()
    store.get().viva?.order.forEach(i => actions.appealPoint(i))
    await actions.endSessionNow()
    expect(store.get().busy).toBeNull()
    clean()
  })
})
