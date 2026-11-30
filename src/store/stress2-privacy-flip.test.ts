// Stress round 2, class E (S2): the privacy switch flipped at every await boundary. A marking run and an appeal run are
// started, the switch is turned on after N microtask turns (N swept from 0 through the end of the run), and the SDK boundary
// records every generateContent call with the mode of the model it was made on and whether the switch was already on.
// Property: no call that reaches the SDK after the flip carries the answer in a cloud-capable mode. Real store, marker,
// adjudicator, reporter and hybrid adapter; only firebase/ai is a stand-in. Also pins what the switch does NOT cover.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SEED, logFuzz } from '../stress2-util'

interface Sent { mode: string; prompt: string; afterFlip: boolean }
const h = vi.hoisted(() => ({ sent: [] as { mode: string; prompt: string; afterFlip: boolean }[], flipped: false, source: 'on_device', reply: '' }))

vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  const getGenerativeModel = (_ai: unknown, cfg: { mode: string }) => ({
    initializeDeviceModel: async () => undefined,
    generateContent: async (prompt: string) => {
      h.sent.push({ mode: cfg.mode, prompt, afterFlip: h.flipped })
      return { response: { text: () => h.reply, inferenceSource: h.source } }
    },
  })
  return { ...actual, getGenerativeModel }
})
vi.mock('firebase/app-check', () => ({ getToken: vi.fn() }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: async () => 'unavailable' }))

const SECRET = 'zqxjw'
const ANSWER = `I would transfuse below 7 and give a PPI ${SECRET}`
const MAX_TICKS = 70
const handlers: Record<string, () => void> = {}

type Mod = typeof import('./session-store')
const ticks = async (n: number): Promise<void> => {
  for (let i = 0; i < n; i++) await Promise.resolve()
}
const cloudCapable = (s: Sent): boolean => s.mode !== 'only_on_device'
const leakedAfterFlip = (): string[] => h.sent.filter(s => s.afterFlip && cloudCapable(s) && s.prompt.includes(SECRET)).map(s => `${s.mode}: ${s.prompt.slice(0, 60)}`)

async function fresh(nano: boolean): Promise<Mod> {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: (n: string, fn: () => void) => { handlers[n] = fn } })
  if (nano) vi.stubGlobal('LanguageModel', { availability: async () => 'available' })
  vi.resetModules()
  const mod = await import('./session-store')
  mod.actions.loadSeed()
  mod.actions.startSession()
  return mod
}

function flipAfter(mod: Mod, n: number): Promise<void> {
  return ticks(n).then(() => {
    h.flipped = true
    mod.actions.setPrivacy(true)
  })
}

beforeEach(() => {
  h.sent.length = 0
  h.flipped = false
  h.source = 'on_device'
  h.reply = JSON.stringify({ credited: false, quote: '', polarity: 'absent' })
})
afterEach(() => vi.unstubAllGlobals())

describe('stress2 privacy flip: marking', () => {
  afterAll(() => logFuzz('E-privacy-flip-ticks', (MAX_TICKS + 1) * 5))
  const variants: [string, boolean, string, string][] = [
    ['no Nano, batched cloud marking', false, 'in_cloud', JSON.stringify({ verdicts: [] })],
    ['Nano ready, one device call per point', true, 'on_device', JSON.stringify({ credited: false, quote: '', polarity: 'absent' })],
    ['Nano ready, device says yes', true, 'on_device', JSON.stringify({ credited: true, quote: 'transfuse below 7', polarity: 'affirms' })],
  ]
  it.each(variants)('%s: no answer reaches a cloud mode after the flip, at any of %d..N ticks', async (_n, nano, source, reply) => {
    const bad: string[] = []
    for (let n = 0; n <= MAX_TICKS; n++) {
      h.sent.length = 0
      h.flipped = false
      h.source = source
      h.reply = reply
      const mod = await fresh(nano)
      const run = (async () => {
        await mod.actions.submitAnswer(ANSWER, ANSWER)
        await mod.actions.drainQueue(true)
        await mod.actions.finishSession()
      })()
      await Promise.all([run, flipAfter(mod, n)])
      leakedAfterFlip().forEach(l => bad.push(`tick ${n}: ${l}`))
      if (mod.store.get().busy !== null) bad.push(`tick ${n}: busy stuck`)
      vi.unstubAllGlobals()
    }
    expect(bad.slice(0, 6)).toEqual([])
  }, 60_000)
})

describe('stress2 privacy flip: appeal', () => {
  const appealVariants: [string, boolean][] = [['appeal then flip (no Nano)', false], ['appeal then flip (Nano ready)', true]]
  it.each(appealVariants)('%s: no transcript reaches the cloud after the flip, at any tick', async (_n, nano) => {
    const bad: string[] = []
    for (let n = 0; n <= MAX_TICKS; n++) {
      h.sent.length = 0
      h.flipped = false
      h.source = nano ? 'on_device' : 'in_cloud'
      h.reply = nano ? JSON.stringify({ credited: false, quote: '', polarity: 'absent' }) : JSON.stringify({ verdicts: [] })
      const mod = await fresh(nano)
      // Disputed first (anchors hit, the model refuses), with the switch off and the appeal held back by the offline state.
      vi.stubGlobal('navigator', { onLine: false })
      await mod.actions.submitAnswer(ANSWER, ANSWER)
      vi.stubGlobal('navigator', { onLine: true })
      const disputed = mod.store.get().viva?.order.filter(id => mod.store.get().viva?.progress[id].status === 'disputed') ?? []
      h.sent.length = 0
      h.source = 'in_cloud'
      h.reply = JSON.stringify({ verdict: 'upheld', quote: 'transfuse below 7', polarity: 'affirms', reason: 'r' })
      const run = (async () => {
        disputed.forEach(id => mod.actions.appealPoint(id))
        await mod.actions.drainQueue(true)
      })()
      await Promise.all([run, flipAfter(mod, n)])
      leakedAfterFlip().forEach(l => bad.push(`tick ${n}: ${l}`))
      vi.unstubAllGlobals()
    }
    expect(bad.slice(0, 6)).toEqual([])
  }, 60_000)
})

describe('stress2 privacy flip: what the switch does not cover (pinned, see DECISIONS.md)', () => {
  it('seed answer text is never sent under the switch, but the Forge still sends the NOTES once (documented consequence)', async () => {
    const mod = await fresh(false)
    mod.actions.setPrivacy(true)
    h.source = 'in_cloud'
    h.reply = JSON.stringify({ topic: 't', points: [] })
    await mod.actions.forge(`Notes line ${SECRET} about aspirin and warfarin being stopped in a bleed`)
    expect(h.sent.filter(s => s.prompt.includes(SECRET)).map(s => s.mode)).toEqual(['only_in_cloud'])
  })
  it('after the flip nothing is queued behind a promise it cannot keep', async () => {
    const mod = await fresh(false)
    h.source = 'in_cloud'
    h.reply = JSON.stringify({ verdicts: [] })
    handlers.offline?.() // data is off: the dispute waits in the queue
    await mod.actions.submitAnswer(ANSWER, ANSWER)
    expect(mod.store.get().queue.some(j => j.status === 'queued')).toBe(true)
    mod.actions.setPrivacy(true)
    const s = mod.store.get()
    expect(s.queue.filter(j => j.status === 'queued')).toEqual([])
    s.viva?.order.forEach(id => expect(['queued', 'running']).not.toContain(s.viva?.progress[id].appeal.state))
    expect(SEED).toBeGreaterThan(0)
  })
})

describe('stress2 S3: every cloud call goes through callFeature (which uses the App Check initialised client)', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap(f => (statSync(join(dir, f)).isDirectory() ? walk(join(dir, f)) : [join(dir, f)]))
  const source = walk('src').filter(f => /\.tsx?$/.test(f) && !/\.test\.ts$/.test(f) && !f.endsWith('stress2-util.ts'))
  it('getGenerativeModel and generateContent appear only in src/ai/hybrid.ts', () => {
    const users = source.filter(f => /getGenerativeModel\(|\.generateContent\(|getAI\(/.test(readFileSync(f, 'utf8'))).map(f => f.replaceAll('\\', '/'))
    expect(users.sort()).toEqual(['src/ai/hybrid.ts', 'src/firebase.ts'].sort())
  })
  it('no source file opens its own network channel (fetch, XMLHttpRequest, sendBeacon, WebSocket, EventSource)', () => {
    const raw = source.filter(f => /\bfetch\(|XMLHttpRequest|sendBeacon|new WebSocket|new EventSource/.test(readFileSync(f, 'utf8')))
    expect(raw).toEqual([])
  })
  it('hybrid builds every model from the App Check initialised AI client in ../firebase', () => {
    const hybrid = readFileSync('src/ai/hybrid.ts', 'utf8')
    expect(hybrid).toMatch(/import \{ ai, appCheck \} from '\.\.\/firebase'/)
    expect(hybrid.match(/getGenerativeModel\(/g)).toHaveLength(1)
    expect(hybrid).toMatch(/getGenerativeModel\(ai,/)
    const firebase = readFileSync('src/firebase.ts', 'utf8')
    expect(firebase).toMatch(/initializeAppCheck\(app/)
    expect(firebase.indexOf('initializeAppCheck(app')).toBeLessThan(firebase.indexOf('getAI(app'))
  })
})
