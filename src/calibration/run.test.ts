// Logic tests of the runner with the marker, adjudicator and device mocked at the module boundary.
// They prove counting and the quote guard; the real T2 and on-device runs are DAMI-ASSIST on #/calibration.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ markOnePoint: vi.fn(), adjudicateAnswer: vi.fn(), availability: vi.fn() }))
vi.mock('../ai/marker', () => ({ markOnePoint: h.markOnePoint }))
vi.mock('../ai/adjudicator', () => ({ adjudicateAnswer: h.adjudicateAnswer }))
vi.mock('../ai/device', () => ({ deviceAvailability: h.availability }))

import { seedRubric } from '../seed/upper-gi-bleed'
import { ANSWERS, buildExport, runAdjudicatorSpike, runCalibration } from './run'
import type { CalibrationRun } from './run'

const none = { pointId: 'x', verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'in_cloud' }

describe('calibration runner', () => {
  beforeEach(() => {
    h.markOnePoint.mockReset()
    h.adjudicateAnswer.mockReset()
    h.availability.mockReset()
  })

  it('loads the 11 canned answers', () => {
    expect(ANSWERS).toHaveLength(11)
    expect(ANSWERS.every(a => a.text.length > 0 && Array.isArray(a.truth))).toBe(true)
  })

  it('runs 66 checks, marks only_in_cloud without Nano and reports progress to the end', async () => {
    h.availability.mockResolvedValue('unavailable')
    h.markOnePoint.mockResolvedValue(none)
    const progress = vi.fn()
    const run = await runCalibration(seedRubric(), progress)
    expect(run.rows).toHaveLength(66)
    expect(run.ranOn).toBe('in_cloud')
    expect(h.markOnePoint.mock.calls[0][2]).toBe('only_in_cloud')
    expect(progress).toHaveBeenLastCalledWith(66, 66)
    expect(run.summary.checks).toBe(66)
  })
  it('marks strictly on device when Nano is ready, and a null verdict counts as no vote', async () => {
    h.availability.mockResolvedValue('available')
    h.markOnePoint.mockResolvedValue({ pointId: 'x', verdict: null, source: null })
    const run = await runCalibration(seedRubric(), () => undefined)
    expect(run.ranOn).toBe('on_device')
    expect(h.markOnePoint.mock.calls[0][2]).toBe('only_on_device')
    expect(run.rows.every(r => !r.nanoYes)).toBe(true)
  })

  it('buildExport says in_cloud unless every run was on device and keeps rows aligned with summaries', () => {
    const mk = (ranOn: CalibrationRun['ranOn']): CalibrationRun => ({ rows: [], summary: { checks: 0 } as CalibrationRun['summary'], ranOn })
    const mixed = buildExport([mk('on_device'), mk('in_cloud')], 'Chrome/158')
    expect(mixed.run?.ranOn).toBe('in_cloud')
    expect(mixed.run?.model).toMatch(/no Nano/)
    const dev = buildExport([mk('on_device')], 'Chrome/158')
    expect(dev.run?.ranOn).toBe('on_device')
    expect(dev.run?.rows).toHaveLength(dev.run?.summaries.length ?? -1)
    expect(dev.run?.chrome).toBe('Chrome/158')
  })

  it('spike: a denying adjudicator credits no fakes and misses every true pair', async () => {
    h.adjudicateAnswer.mockResolvedValue({ verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: '' }, source: 'in_cloud' })
    const r = await runAdjudicatorSpike(seedRubric(), () => undefined)
    const truePairs = ANSWERS.reduce((n, a) => n + a.truth.length, 0)
    expect(r.pairs).toBe(66)
    expect(r.fakesCredited).toBe(0)
    expect(r.trueMissed).toBe(truePairs)
    expect(r.upheldShare).toBe(0)
  })
  it('spike: an upheld verdict with an invented quote or a negating polarity is not credited', async () => {
    h.adjudicateAnswer.mockResolvedValueOnce({ verdict: { verdict: 'upheld', quote: 'words the student never said', polarity: 'affirms', reason: '' }, source: 'in_cloud' })
    const text = ANSWERS[1].text
    h.adjudicateAnswer.mockResolvedValueOnce({ verdict: { verdict: 'upheld', quote: text.slice(0, 20), polarity: 'negates', reason: '' }, source: 'in_cloud' })
    h.adjudicateAnswer.mockResolvedValue({ verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: '' }, source: 'in_cloud' })
    const r = await runAdjudicatorSpike(seedRubric(), () => undefined)
    expect(r.rows.filter(x => x.credited)).toHaveLength(0)
    expect(r.rows[0].verdict?.verdict).toBe('upheld')
  })
  it('spike: an upheld, affirming, verifiable quote is credited and a fake that gets credited is counted', async () => {
    const a = ANSWERS[0]
    const fakeFirst = !a.truth.includes(seedRubric().points[0].id)
    h.adjudicateAnswer.mockResolvedValueOnce({ verdict: { verdict: 'upheld', quote: a.text.slice(0, 12), polarity: 'affirms', reason: '' }, source: 'in_cloud' })
    h.adjudicateAnswer.mockResolvedValue({ verdict: { verdict: 'denied', quote: '', polarity: 'absent', reason: '' }, source: 'in_cloud' })
    const r = await runAdjudicatorSpike(seedRubric(), () => undefined)
    expect(r.rows[0].credited).toBe(true)
    expect(r.fakesCredited).toBe(fakeFirst ? 1 : 0)
    expect(r.upheldShare).toBe(1.5)
  })
  it('spike: a throwing adjudicator is recorded as a null verdict, never credited', async () => {
    h.adjudicateAnswer.mockRejectedValue(new Error('429'))
    const r = await runAdjudicatorSpike(seedRubric(), () => undefined)
    expect(r.rows.every(x => x.verdict === null && !x.credited)).toBe(true)
  })
})
