// Debug Phase 4 (structural security): the "Never send my answers" switch, proved at the Firebase AI Logic SDK
// boundary. Only firebase/ai, firebase/app-check, ../firebase and the speech recognizer are fakes; the real
// session store, marker, adjudicator, reporter and hybrid adapter run. Every generateContent call is recorded with
// the InferenceMode of the model it was made on, so "answer text reached a cloud-capable mode" is checked directly.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface Sent { mode: string; prompt: string }

const h = vi.hoisted(() => ({
  sent: [] as Sent[],
  source: 'on_device' as string,
  reply: '{"credited":true,"quote":"transfuse below 7","polarity":"affirms"}',
}))

vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  const getGenerativeModel = (_ai: unknown, cfg: { mode: string }) => ({
    initializeDeviceModel: async () => undefined,
    generateContent: async (prompt: string) => {
      h.sent.push({ mode: cfg.mode, prompt })
      return { response: { text: () => h.reply, inferenceSource: h.source } }
    },
  })
  return { ...actual, getGenerativeModel }
})
vi.mock('firebase/app-check', () => ({ getToken: vi.fn() }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: async () => 'unavailable' }))

const SECRET = 'zqxj'
const ANSWER = `I would transfuse below 7 ${SECRET}`

type Mod = typeof import('./session-store')

async function fresh(): Promise<Mod> {
  vi.resetModules()
  return import('./session-store')
}

const cloudCapable = (s: Sent): boolean => s.mode !== 'only_on_device'
const leaked = (): Sent[] => h.sent.filter(s => cloudCapable(s) && s.prompt.includes(SECRET))

async function runWholeSession(mod: Mod): Promise<void> {
  mod.actions.loadSeed()
  mod.actions.startSession()
  await mod.actions.submitAnswer(ANSWER, ANSWER)
  const viva = mod.store.get().viva
  viva?.order.forEach(id => mod.actions.appealPoint(id))
  await mod.actions.drainQueue(true)
  await mod.actions.finishSession()
  await mod.actions.runReport()
}

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined })
  h.sent.length = 0
  h.source = 'on_device'
  h.reply = '{"credited":true,"quote":"transfuse below 7","polarity":"affirms"}'
})
afterEach(() => vi.unstubAllGlobals())

describe('debug p4: privacy switch at the SDK boundary', () => {
  it('positive control: with the switch OFF and no Nano, the answer does reach a cloud mode (the harness can see a leak)', async () => {
    const mod = await fresh()
    h.source = 'in_cloud'
    h.reply = JSON.stringify({ verdicts: [] })
    await runWholeSession(mod)
    expect(leaked().length).toBeGreaterThan(0)
  })

  it('switch ON, LanguageModel missing (SDK issue 10635 shape): zero SDK calls across mark, appeal, drain, finish and report', async () => {
    const mod = await fresh()
    mod.actions.setPrivacy(true)
    await runWholeSession(mod)
    expect(h.sent).toEqual([])
    expect(mod.store.get().error).toMatch(/nothing was sent/)
  })

  it('switch ON, Nano ready: every SDK call is ONLY_ON_DEVICE and no answer text reaches a cloud-capable mode', async () => {
    vi.stubGlobal('LanguageModel', { availability: async () => 'available' })
    const mod = await fresh()
    mod.actions.setPrivacy(true)
    await runWholeSession(mod)
    expect(h.sent.length).toBeGreaterThan(0)
    expect(h.sent.every(s => s.mode === 'only_on_device')).toBe(true)
    expect(leaked()).toEqual([])
    expect(mod.store.get().queue).toEqual([])
  })

  it('switch ON, Nano ready, but the SDK answers from the cloud anyway: the result is discarded and earns nothing', async () => {
    vi.stubGlobal('LanguageModel', { availability: async () => 'available' })
    h.source = 'in_cloud'
    const mod = await fresh()
    mod.actions.setPrivacy(true)
    mod.actions.loadSeed()
    mod.actions.startSession()
    await mod.actions.submitAnswer(ANSWER, ANSWER)
    const viva = mod.store.get().viva
    const credited = viva?.order.filter(id => viva.progress[id].status === 'credited') ?? []
    expect(credited).toEqual([])
    const disputed = viva?.order.filter(id => viva.progress[id].status === 'disputed') ?? []
    disputed.forEach(id => expect(viva?.progress[id].appeal.state).toBe('locked'))
  })
})
