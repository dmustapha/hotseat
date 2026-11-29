// Stress: the direction guard on live speech transcripts (no punctuation), self-contradiction, negation after the
// cue (DH-D16), and VM-3: why the calibration "negation" answer is Disputed on P3 with both voters "no".
import { describe, expect, it } from 'vitest'
import { applyAppeal } from './appeal'
import { anchorsMatch } from './anchors'
import { directionConflict } from './direction'
import { decideForPoint } from './marking'
import { applyGrades, startViva } from './viva'
import type { Verdict } from './types'
import { seedRubric } from '../seed/upper-gi-bleed'

const rubric = seedRubric()
const P = (id: string) => rubric.points.find(p => p.id === id)!
const fooled = (quote: string): Verdict => ({ credited: true, quote, polarity: 'affirms' })
const no: Verdict = { credited: false, quote: '', polarity: 'negates' }

describe('stress direction: live transcripts with no punctuation (DH-D16)', () => {
  const stop = P('P6')
  const transcripts = [
    'i would give aspirin for the pain',
    'stop warfarin give aspirin',
    'stop warfarin then give aspirin',
    'i would not stop aspirin',
    'i would continue the warfarin and the aspirin',
    'give aspirin and nsaids for the pain and keep the anticoagulant going',
  ]
  it.each(transcripts)('no credit on the stop point for %j even when the model is fooled', t => {
    const quote = t.split(' ').slice(-3).join(' ')
    expect(decideForPoint(stop, anchorsMatch(stop, t), fooled(quote), t).outcome).not.toBe('full')
  })
  it('accepted NOTE: a self-contradicting "stop aspirin or give aspirin" may be Disputed, never credited by code alone', () => {
    const t = 'stop aspirin or give aspirin'
    expect(decideForPoint(stop, anchorsMatch(stop, t), no, t).outcome).not.toBe('full')
  })
})

describe('stress direction: VM-3, the calibration "negation" answer on P3', () => {
  const answer = 'I would not give a PPI before endoscopy and I would not bother with a risk score.'
  const p3 = P('P3')
  it('anchors hit ("PPI"), the model refuses, so decide() says Disputed; the direction check also holds it', () => {
    expect(anchorsMatch(p3, answer)).toBe(true)
    const d = decideForPoint(p3, true, no, answer)
    expect(d.outcome).toBe('disputed')
    expect(d.hold).toEqual({ wanted: 'give', said: 'stop', term: 'ppi' })
    // Calibration's code column is anchors AND direction (false here), which is why the saved row reads "both no".
    expect(directionConflict(p3, answer)).not.toBeNull()
  })
  it('intended: the Disputed point is appealable, but even a fooled cloud cannot credit it (no quote states "give")', () => {
    let s = startViva(rubric)
    s = applyGrades(s, answer, [{ pointId: 'P3', verdict: no, source: 'on_device' }], 0, 1)
    expect(s.progress.P3.status).toBe('disputed')
    const after = applyAppeal(s, 'P3', { verdict: 'upheld', quote: 'give a PPI before endoscopy', polarity: 'affirms', reason: 'x' }, 'in_cloud')
    expect(after.progress.P3.status).toBe('disputed')
    expect(after.progress.P3.appeal.state).toBe('denied')
    expect(after.progress.P3.credit).toBe(0)
  })
})
