import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  generateContent: vi.fn(),
  initializeDeviceModel: vi.fn(),
  getGenerativeModel: vi.fn(),
  availability: vi.fn(),
  getToken: vi.fn(),
}))

vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  h.getGenerativeModel.mockImplementation(() => ({ generateContent: h.generateContent, initializeDeviceModel: h.initializeDeviceModel }))
  return { ...actual, getGenerativeModel: h.getGenerativeModel }
})
vi.mock('firebase/app-check', () => ({ getToken: h.getToken }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))
vi.mock('./device', () => ({ deviceAvailability: h.availability }))

import { Schema } from 'firebase/ai'
import { CLOUD_MODEL } from './models'
import { CLOUD_TIMEOUT_MS, appCheckStatus, callFeature, onRoute, wakeDeviceModel } from './hybrid'

const schema = Schema.object({ properties: { ok: Schema.boolean() } })
const reply = (source: string) => ({ response: { text: () => '{"ok":true}', inferenceSource: source } })
const base = { feature: 'marking', schema, system: 's', prompt: 'p' } as const

describe('hybrid adapter edges', () => {
  beforeEach(() => {
    h.generateContent.mockReset()
    h.initializeDeviceModel.mockReset()
    h.getGenerativeModel.mockClear()
    h.availability.mockReset()
    h.getToken.mockReset()
    h.availability.mockResolvedValue('unavailable')
  })

  it('discards an only_on_device call that the cloud answered, but still publishes the true chip', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    const seen: string[] = []
    const off = onRoute(e => seen.push(`${e.mode}:${e.source}`))
    await expect(callFeature({ ...base, mode: 'only_on_device' })).rejects.toThrow(/discarded/)
    off()
    expect(seen).toContain('only_on_device:in_cloud')
  })

  it('turns a hung cloud request into an error instead of freezing', async () => {
    vi.useFakeTimers()
    h.generateContent.mockReturnValue(new Promise(() => undefined))
    const call = callFeature({ ...base, mode: 'only_in_cloud' })
    const assertion = expect(call).rejects.toThrow(/did not answer within 25 seconds/)
    await vi.advanceTimersByTimeAsync(CLOUD_TIMEOUT_MS + 10)
    await assertion
    vi.useRealTimers()
  })

  it('does not publish a diagnostic call to the Routing Board', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    const seen: string[] = []
    const off = onRoute(e => seen.push(e.feature))
    await callFeature({ ...base, mode: 'only_in_cloud', diagnostic: true })
    await callFeature({ ...base, mode: 'only_in_cloud' })
    off()
    expect(seen).toHaveLength(1)
  })

  it('uses the default cloud model, and a per-call cloud model when given (ADR-E1 switch)', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    await callFeature({ ...base, feature: 'forge', mode: 'only_in_cloud' })
    await callFeature({ ...base, feature: 'appeal', mode: 'only_in_cloud', cloudModel: 'other-model' })
    const models = h.getGenerativeModel.mock.calls.map(c => c[1].inCloudParams.model)
    expect(models).toEqual([CLOUD_MODEL, 'other-model'])
  })

  it('builds one model per feature, mode and schema and reuses it', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    await callFeature({ ...base, feature: 'report', mode: 'prefer_in_cloud' })
    await callFeature({ ...base, feature: 'report', mode: 'prefer_in_cloud' })
    expect(h.getGenerativeModel).toHaveBeenCalledTimes(1)
  })

  it('hands the same schema to the cloud responseSchema and the device responseConstraint', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    await callFeature({ ...base, feature: 'appeal', mode: 'only_in_cloud', system: 'unique system text' })
    const params = h.getGenerativeModel.mock.calls[0][1]
    expect(params.inCloudParams.generationConfig.responseSchema).toBe(schema)
    expect(params.onDeviceParams.promptOptions.responseConstraint).toBe(schema)
  })

  it('never initialises the device model for a cloud-only call, nor when Nano is not downloaded', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    await callFeature({ ...base, feature: 'forge', mode: 'only_in_cloud', system: 'a' })
    await callFeature({ ...base, feature: 'report', mode: 'prefer_on_device', system: 'b' })
    expect(h.initializeDeviceModel).not.toHaveBeenCalled()
  })

  it('initialises the device model once per instance when Nano is already available', async () => {
    h.availability.mockResolvedValue('available')
    h.generateContent.mockResolvedValue(reply('on_device'))
    const o = { ...base, feature: 'marking', mode: 'prefer_on_device', system: 'instance once' } as const
    await callFeature(o)
    await callFeature(o)
    expect(h.initializeDeviceModel).toHaveBeenCalledTimes(1)
  })

  it('propagates a rejected generateContent and publishes nothing', async () => {
    h.generateContent.mockRejectedValue(new Error('429'))
    const seen: unknown[] = []
    const off = onRoute(e => seen.push(e))
    await expect(callFeature({ ...base, feature: 'forge', mode: 'only_in_cloud', system: 'err' })).rejects.toThrow('429')
    off()
    expect(seen).toHaveLength(0)
  })

  it('appCheckStatus reports ok, no token, or the error message', async () => {
    h.getToken.mockResolvedValueOnce({ token: 'abc' })
    expect(await appCheckStatus()).toBe('ok')
    h.getToken.mockResolvedValueOnce({ token: '' })
    expect(await appCheckStatus()).toBe('no token')
    h.getToken.mockRejectedValueOnce(new Error('403 forbidden'))
    expect(await appCheckStatus()).toBe('403 forbidden')
  })

  it('wakeDeviceModel passes the progress callback to initializeDeviceModel', async () => {
    h.initializeDeviceModel.mockResolvedValue(undefined)
    const progress = vi.fn()
    await wakeDeviceModel(progress)
    expect(h.initializeDeviceModel).toHaveBeenCalledWith(progress)
  })
})
