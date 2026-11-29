// Debug Phase 2 KNOWN-RISKS: the live false credit ("give aspirin for the pain" credited against "stop or reverse
// aspirin") and the cloud adjudicator crediting a fake (PRD R2, R4). Pure domain code, no fakes.
import { describe, expect, it } from 'vitest'
import { applyAppeal } from './appeal'
import { directionConflict } from './direction'
import { verifyForged } from './forge'
import { anchorsMatch } from './anchors'
import { decideForPoint } from './marking'
import { applyGrades, startViva } from './viva'
import { seedRubric } from '../seed/upper-gi-bleed'
import type { AppealVerdict, RubricPoint, VivaState } from './types'

const seed = seedRubric()
const stopPoint = seed.points.find(p => /stop or reverse/i.test(p.text)) as RubricPoint
const agree = (quote: string) => ({ credited: true, quote, polarity: 'affirms' as const })

describe('debug p2 KR-13: direction guard on the stop point', () => {
  it('the seed stop point carries a stop-verb group, so a drug name alone never matches the anchors', () => {
    expect(anchorsMatch(stopPoint, 'I would give aspirin for the pain')).toBe(false)
    expect(anchorsMatch(stopPoint, 'stop the aspirin')).toBe(true)
  })
  it.each([
    ['I would give aspirin for the pain', 'give'],
    ['i would not stop aspirin', 'give'],
    ['continue the aspirin and warfarin', 'give'],
    ['i would give aspirin for the pain and stop warfarin', 'give'],
  ])('holds "%s" (says %s, the point is stop)', (answer, said) => {
    expect(directionConflict(stopPoint, answer)?.said).toBe(said)
  })
  it.each([
    ['stop aspirin and warfarin'],
    ["don't give aspirin"],
    ['I would not give aspirin'],
    ['give vitamin K to reverse the warfarin'],
    ['stop the aspirin, then restart aspirin after endoscopy'],
  ])('does not hold the correct answer "%s"', answer => {
    expect(directionConflict(stopPoint, answer)).toBeNull()
  })
  it('both voters agreeing on "give aspirin" still earns nothing on the stop point', () => {
    const d = decideForPoint(stopPoint, true, agree('give aspirin'), 'I would give aspirin for the pain')
    expect(d.outcome).toBe('disputed')
    expect(d.quote).toBeNull()
  })
})

describe('debug p2 KR-2: a cloud verdict must pass quote, polarity and direction before it changes a mark', () => {
  const disputedSession = (answer: string): VivaState => {
    const s = startViva(seed, [stopPoint.id])
    return applyGrades(s, answer, [{ pointId: stopPoint.id, verdict: agree('give aspirin'), source: 'on_device' }], 0, 1)
  }
  const upheld = (quote: string, polarity: AppealVerdict['polarity'] = 'affirms'): AppealVerdict => ({ verdict: 'upheld', quote, polarity, reason: 'r' })

  it('the aspirin answer is Disputed (not credited) after marking', () => {
    const s = disputedSession('I would give aspirin for the pain')
    expect(s.progress[stopPoint.id].status).toBe('disputed')
    expect(s.progress[stopPoint.id].credit).toBe(0)
  })
  it.each([
    ['an upheld quote that goes the wrong way', upheld('give aspirin for the pain')],
    ['an upheld quote that is not in the student\'s words', upheld('stop aspirin')],
    ['an upheld verdict whose polarity negates', upheld('give aspirin', 'negates')],
    ['a quote shorter than three characters', upheld('as')],
  ])('denies %s', (_label, verdict) => {
    const s = applyAppeal(disputedSession('I would give aspirin for the pain'), stopPoint.id, verdict, 'in_cloud')
    expect(s.progress[stopPoint.id].status).toBe('disputed')
    expect(s.progress[stopPoint.id].credit).toBe(0)
    expect(s.progress[stopPoint.id].appeal.state).toBe('denied')
  })
})

describe('debug p2 KR-4: a cloud-forged stop point without a verb group is repaired or dropped', () => {
  const notes = 'Identify and stop or reverse anticoagulants, for example warfarin and aspirin.\nGive a PPI before endoscopy.'
  const forged = (noteLine: string) => ({
    topic: 't',
    points: [
      { text: 'Stop or reverse anticoagulants such as aspirin', noteLine, ask: 'a?', cue: 'c?', groups: [{ terms: ['aspirin', 'warfarin', 'anticoag*'] }] },
      { text: 'Give a PPI', noteLine: 'Give a PPI before endoscopy.', ask: 'a?', cue: 'c?', groups: [{ terms: ['ppi'] }] },
      { text: 'Give a PPI before endoscopy', noteLine: 'Give a PPI before endoscopy.', ask: 'b?', cue: 'd?', groups: [{ terms: ['endoscop*'] }] },
    ],
  })
  it('adds the stop-verb group when the note line states a stop verb, so "give aspirin" cannot match', () => {
    const r = verifyForged(forged('Identify and stop or reverse anticoagulants, for example warfarin and aspirin.'), notes, 'f', 'in_cloud')
    const p = r.rubric?.points.find(x => /stop/i.test(x.text))
    expect(p).toBeDefined()
    expect(anchorsMatch(p as RubricPoint, 'give aspirin for the pain')).toBe(false)
    expect(anchorsMatch(p as RubricPoint, 'stop the aspirin')).toBe(true)
  })
})
