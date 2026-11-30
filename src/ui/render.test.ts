// Server-render smoke for every screen over the real store. The AI adapter, storage and window are FAKES at the module
// boundary (as in session-store.test.ts): this proves the components render the states the store produces, not that
// Firebase, Nano or a browser work (those are DAMI-ASSIST items in UI-COVERAGE.md). Effects do not run in a server render.
import { createElement } from 'react'
import type { ComponentType } from 'react'
import { renderToString } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  callFeature: vi.fn(),
  availability: vi.fn(),
  app: (): unknown => ({}),
}))

vi.mock('../ai/hybrid', () => ({
  callFeature: h.callFeature,
  wakeDeviceModel: vi.fn(),
  appCheckStatus: vi.fn().mockResolvedValue('ok'),
  onRoute: () => () => undefined,
}))
vi.mock('../ai/device', async () => {
  const actual = await vi.importActual<typeof import('../ai/device')>('../ai/device')
  return { ...actual, deviceAvailability: h.availability }
})
vi.mock('../ai/adjudicator', () => ({ adjudicate: vi.fn() }))
vi.mock('../ai/forge', () => ({ forgeRubric: vi.fn() }))
vi.mock('../ai/reporter', () => ({ cloudReport: vi.fn().mockRejectedValue(new Error('no cloud')) }))
vi.mock('../speech/recognizer', () => ({ localSpeechStatus: vi.fn().mockResolvedValue('unavailable'), speechDebug: { processLocally: false } }))
vi.mock('./hooks', () => ({ useApp: () => h.app(), useRoute: () => 'home', go: vi.fn() }))

type Store = typeof import('../store/session-store')
let s: Store

async function render(file: string): Promise<string> {
  const mod = (await import(file)) as { default: ComponentType }
  return renderToString(createElement(mod.default)).replaceAll('<!-- -->', '')
}

async function boot(online: boolean): Promise<void> {
  vi.stubGlobal('navigator', { onLine: online })
  vi.resetModules()
  s = await import('../store/session-store')
  h.app = () => s.store.get()
}

beforeEach(async () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
  vi.stubGlobal('navigator', { onLine: true })
  vi.stubGlobal('window', { addEventListener: () => undefined, location: { hash: '' } })
  h.availability.mockResolvedValue('available')
  h.callFeature.mockResolvedValue({ text: JSON.stringify({ credited: false, quote: '', polarity: 'absent' }), source: 'on_device', ms: 3, bytes: 0 })
  await boot(true)
})
afterEach(() => vi.unstubAllGlobals())

describe('screens render the states the store produces', () => {
  it('Home states the promise, the one primary action and the paste path', async () => {
    await s.actions.refreshDevice()
    ;(await import('./deviceChecked')).markDeviceChecked()
    const html = await render('./Home')
    // The word bluff carries a pen underline (an em), so the headline is compared without that tag.
    expect(html.replace(/<\/?em>/g, '')).toContain('The examiner you cannot bluff or flatter.')
    expect(html).toContain('Try a sample topic')
    expect(html).toContain('Forge my rubric')
    expect(html).toContain('Judge quick-start')
    expect(html).not.toContain('On this machine the second checker is a cloud model')
  })
  it('Home adds the E-6 line on a machine without Nano', async () => {
    h.availability.mockResolvedValue('unavailable')
    await s.actions.refreshDevice()
    ;(await import('./deviceChecked')).markDeviceChecked()
    expect(await render('./Home')).toContain('On this machine the second checker is a cloud model, because Gemini Nano is not available here.')
  })
  it('the Routing Board lists every feature as not used yet, with online, Nano, App Check and the privacy switch', async () => {
    const html = await render('./RoutingBar')
    expect(html).toContain('Rubric Forge')
    expect(html).toContain('Examiner&#x27;s Report')
    expect(html.match(/not used yet/g)).toHaveLength(4)
    expect(html).toContain('class="board idle"')
    expect(html).toContain('Every answer shows whether your laptop or the cloud decided it, and how fast.')
    expect(html).toContain('Nano: checking')
    expect(html).toContain('Online')
    expect(html).toContain('Nano:')
    expect(html).toContain('App Check: checking')
    expect(html).toContain('Never send my answers')
  })
  it('Rubric and Viva show an empty state with a way forward when there is no state', async () => {
    s.actions.deletePoint('none')
    const rubric = await render('./RubricCard')
    expect(rubric).toContain('No rubric yet')
    expect(await render('./Viva')).toContain('No viva running')
  })
  it('Rubric Card shows the DRAFT label, receipts and the start button', async () => {
    s.actions.loadSeed()
    const html = await render('./RubricCard')
    expect(html).toContain('DRAFT, not signed by a clinician')
    expect(html).toContain('From your notes')
    expect(html).toContain('<mark>')
    expect(html).toContain('Start the viva')
  })
  it('a disputed answer offline shows the response chip, the queued appeal, the typed input and the Data Window with one waiting job', async () => {
    await boot(false)
    s.actions.loadSeed()
    s.actions.startSession()
    await s.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    const html = await render('./Viva')
    expect(html).toContain('data-testid="typed-input"')
    expect(html).toContain('Disputed')
    expect(html).toContain('on_device')
    expect(html).toMatch(/1 cloud job waiting/)
    expect(html).toContain('Appeal queued. It runs when data is available.')
    expect(html).toContain('You are offline. Appeals queue here and run when data returns.')
    expect(html).toContain('Mark Sheet')
  })
  it('a failed appeal job shows its error and offers a retry (error state, not a blank)', async () => {
    s.actions.loadSeed()
    s.actions.startSession()
    await s.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    const html = await render('./Viva')
    expect(html).toContain('The appeal did not complete. You can try again.')
    expect(html).toContain('failed')
    expect(html).toContain('Run waiting jobs now')
  })
  it('under the privacy switch an appeal is locked, not offered', async () => {
    s.actions.setPrivacy(true)
    s.actions.loadSeed()
    s.actions.startSession()
    await s.actions.submitAnswer('transfuse at 7', 'transfuse at 7')
    const html = await render('./Viva')
    expect(html).not.toContain('>Appeal<')
    expect(html).not.toContain('Appeal (will queue)')
    expect(html).toContain('Appeals are locked while Never send my answers is on.')
  })
})
