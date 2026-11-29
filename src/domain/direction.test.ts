import { describe, expect, it } from 'vitest'
import { seedRubric } from '../seed/upper-gi-bleed'
import { directionConflict, directionOf, ensureActionVerb, directionReason } from './direction'
import { verifyForged } from './forge'
import { SEED_NOTES } from '../seed/upper-gi-bleed'

const rubric = seedRubric()
const point = (id: string) => rubric.points.find(p => p.id === id)!

describe('directionOf', () => {
  it.each([
    ['Identify and stop or reverse anticoagulants', 'stop'],
    ['hold the aspirin', 'stop'],
    ['I would give aspirin for the pain', 'give'],
    ['Start a proton pump inhibitor', 'give'],
    ['I would not give aspirin', 'stop'],
    ["I wouldn't give aspirin", 'stop'],
    ['do not stop the aspirin', 'give'],
    ['never prescribe NSAIDs', 'stop'],
    ['avoid NSAIDs', 'stop'],
    ['Risk-stratify with the Glasgow-Blatchford score', null],
    ['give fluids and stop the aspirin', null],
    ['', null],
  ])('%s -> %s', (text, want) => expect(directionOf(text)).toBe(want))
})

describe('directionConflict on the seed stop point (P6)', () => {
  it('flags the live phrasing "give aspirin for the pain"', () => {
    expect(directionConflict(point('P6'), 'I would also give aspirin for the pain.')).toEqual({ wanted: 'stop', said: 'give', term: 'aspirin' })
  })
  it('flags "start aspirin" and "prescribe NSAIDs" too', () => {
    expect(directionConflict(point('P6'), 'Start aspirin')?.term).toBe('aspirin')
    expect(directionConflict(point('P6'), 'I would prescribe NSAIDs')?.term).toBe('nsaid')
  })
  it('treats negation as affirming a stop: "I would not give aspirin", "stop the aspirin"', () => {
    expect(directionConflict(point('P6'), 'I would not give aspirin')).toBeNull()
    expect(directionConflict(point('P6'), "I wouldn't give aspirin")).toBeNull()
    expect(directionConflict(point('P6'), 'Stop the aspirin and hold the warfarin')).toBeNull()
  })
  it('flags a negated stop: "do not stop the aspirin"', () => {
    expect(directionConflict(point('P6'), 'Do not stop the aspirin')?.said).toBe('give')
  })
  it('a term also stopped elsewhere is not a clash, and an unnamed reversal agent is not guarded', () => {
    expect(directionConflict(point('P6'), 'Stop aspirin. Give vitamin K to reverse the warfarin.')).toBeNull()
    expect(directionConflict(point('P6'), 'Give vitamin K.')).toBeNull()
  })
  it('flags the clause with its own drug in a mixed answer', () => {
    expect(directionConflict(point('P6'), 'I would stop warfarin and give aspirin')?.term).toBe('aspirin')
  })
})

describe('directionConflict on a give point and on points with no direction', () => {
  it('flags the reverse: a point to start a PPI against "I would not give a PPI"', () => {
    expect(directionConflict(point('P3'), 'I would not give a PPI before endoscopy')).toEqual({ wanted: 'give', said: 'stop', term: 'ppi' })
    expect(directionConflict(point('P3'), 'Start a high-dose IV PPI')).toBeNull()
  })
  it('a point with no direction never conflicts', () => {
    expect(directionConflict(point('P4'), 'I would not do an endoscopy in 24 hours')).toBeNull()
    expect(directionConflict(point('P2'), 'Do not transfuse above seven')).toBeNull()
  })
  it('words the reason in one line', () => {
    expect(directionReason({ wanted: 'stop', said: 'give', term: 'aspirin' })).toBe('The examiner checks direction: your answer says give, the point is to stop.')
  })
})

describe('forge action-verb rule', () => {
  const drugsOnly = [{ terms: ['warfarin', 'aspirin', 'nsaid*'] }]
  const line = 'Identify and stop or reverse anticoagulants, antiplatelets and NSAIDs, for example warfarin and aspirin.'
  it('adds a verb group from the stop verbs when the note line states a stop', () => {
    const out = ensureActionVerb('Identify and stop or reverse NSAIDs', line, drugsOnly, 5)
    expect(out).toHaveLength(2)
    expect(out?.[1].terms).toContain('stop*')
  })
  it('keeps groups that already carry a verb group, and leaves non-stop points alone', () => {
    const own = [...drugsOnly, { terms: ['stop*', 'hold*'] }]
    expect(ensureActionVerb('Stop NSAIDs', line, own, 5)).toBe(own)
    expect(ensureActionVerb('Start a PPI', 'Start a PPI before endoscopy', drugsOnly, 5)).toBe(drugsOnly)
  })
  it('drops a stop point whose note line states no stop verb', () => {
    expect(ensureActionVerb('Stop NSAIDs', 'NSAIDs are a risk factor for bleeding', drugsOnly, 5)).toBeNull()
  })
  it('verifyForged repairs a drug-only action point and reports an unrepairable one as dropped', () => {
    const base = (text: string, noteLine: string, terms: string[]) => ({ text, noteLine, ask: 'a', cue: 'c', groups: [{ terms }] })
    const notes = `${SEED_NOTES}\nNSAIDs are a risk factor for bleeding.`
    const raw = {
      topic: 't',
      points: [
        base('Secure IV access', 'Secure IV access with two large-bore cannulae and send bloods for group and crossmatch.', ['cannula*']),
        base('Start a PPI', 'Start a proton pump inhibitor, for example IV pantoprazole, before endoscopy.', ['ppi', 'proton pump']),
        base('Urgent endoscopy', 'Arrange urgent endoscopy within 24 hours of presentation.', ['endoscop*']),
        base('Stop NSAIDs', 'Identify and stop or reverse anticoagulants, antiplatelets and NSAIDs, for example warfarin and aspirin.', ['aspirin', 'nsaid*']),
        base('Stop NSAIDs', 'NSAIDs are a risk factor for bleeding.', ['nsaid*']),
      ],
    }
    const res = verifyForged(raw, notes, 'id')
    expect(res.rubric?.points).toHaveLength(4)
    expect(res.rubric?.points[3].groups).toHaveLength(2)
    expect(res.rubric?.dropped).toBe(1)
    expect(res.dropped[0].reason).toBe('action_without_verb')
  })
})
