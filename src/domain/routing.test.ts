// File: src/domain/routing.test.ts
import { describe, expect, it } from 'vitest'
import { effectiveMode, summariseRoutes, whyCloud } from './routing'
import type { RouteEvent } from './types'

const ev = (feature: RouteEvent['feature'], source: RouteEvent['source'], bytes: number): RouteEvent => ({ feature, mode: 'only_in_cloud', source, ms: 100, bytes, at: 1 })

describe('routing', () => {
  it('forge and appeal are cloud only; marking is prefer on device; report prefers cloud', () => {
    expect(effectiveMode('forge', false)).toBe('only_in_cloud')
    expect(effectiveMode('appeal', false)).toBe('only_in_cloud')
    expect(effectiveMode('marking', false)).toBe('prefer_on_device')
    expect(effectiveMode('report', false)).toBe('prefer_in_cloud')
  })
  it('the privacy switch pins marking on device and locks appeals and report', () => {
    expect(effectiveMode('marking', true)).toBe('only_on_device')
    expect(effectiveMode('appeal', true)).toBe('locked')
    expect(effectiveMode('report', true)).toBe('locked')
  })
  it('summarises the last event per feature and cloud bytes', () => {
    const s = summariseRoutes([ev('forge', 'in_cloud', 2048), ev('marking', 'on_device', 0), ev('appeal', 'in_cloud', 1024)])
    expect(s.cloudCalls).toBe(2)
    expect(s.deviceCalls).toBe(1)
    expect(s.cloudBytes).toBe(3072)
    expect(s.last.marking?.source).toBe('on_device')
  })
  it('says everything was local when nothing was appealed', () => {
    expect(whyCloud([])).toBe('Every mark so far was decided on this laptop.')
    expect(whyCloud([], false)).toMatch(/runs in the cloud on this machine/)
    expect(whyCloud([], false)).not.toMatch(/laptop/)
  })
  it('separates points sent to the cloud from points still waiting for data', () => {
    const p = (state: string) => ({ appeal: { state } }) as never
    expect(whyCloud([p('upheld'), p('queued')])).toBe('1 point went to the cloud, 1 point waiting for data: keyword code and the local model disagreed.')
  })
})
