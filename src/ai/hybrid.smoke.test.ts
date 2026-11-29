// File: src/ai/hybrid.smoke.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ generateContent: vi.fn(), getGenerativeModel: vi.fn() }))

vi.mock('firebase/ai', async () => {
  const actual = await vi.importActual<typeof import('firebase/ai')>('firebase/ai')
  h.getGenerativeModel.mockImplementation(() => ({ generateContent: h.generateContent, initializeDeviceModel: vi.fn() }))
  return { ...actual, getGenerativeModel: h.getGenerativeModel }
})
vi.mock('firebase/app-check', () => ({ getToken: vi.fn() }))
vi.mock('../firebase', () => ({ ai: {}, appCheck: {} }))

import { Schema } from 'firebase/ai'
import { callFeature, onRoute } from './hybrid'

const schema = Schema.object({ properties: { ok: Schema.boolean() } })
const reply = (source: string) => ({ response: { text: () => '{"ok":true}', inferenceSource: source } })

describe('hybrid adapter', () => {
  beforeEach(() => h.generateContent.mockReset())

  it('calls Firebase AI Logic once and reports on_device with zero cloud bytes', async () => {
    h.generateContent.mockResolvedValue(reply('on_device'))
    const events: string[] = []
    onRoute(e => events.push(`${e.feature}:${e.source}:${e.bytes}`))
    const r = await callFeature({ feature: 'marking', mode: 'prefer_on_device', schema, system: 's', prompt: 'p' })
    expect(h.generateContent).toHaveBeenCalledTimes(1)
    expect(r.source).toBe('on_device')
    expect(events).toContain('marking:on_device:0')
  })

  it('reports in_cloud with counted bytes when the cloud answered', async () => {
    h.generateContent.mockResolvedValue(reply('in_cloud'))
    const r = await callFeature({ feature: 'forge', mode: 'only_in_cloud', schema, system: 'sys', prompt: 'prompt' })
    expect(r.source).toBe('in_cloud')
    expect(r.bytes).toBeGreaterThan(0)
  })
})
