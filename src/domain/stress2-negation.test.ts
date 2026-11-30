// Stress round 2, class B: negation reach. A negator 0 to 8 words before an action, with and without clause boundaries.
// Property (S1): a negated give or stop never earns the point that wants the opposite direction, whatever the distance,
// and a fooled model voter cannot change that. Boundaries ("but I would ...") may affirm; they are routed to appeal when
// the second voter disagrees. Nothing throws. Real domain code; only the model voter is a stand-in.
import { afterAll, describe, expect, it } from 'vitest'
import { anchorsMatch } from './anchors'
import { decideForPoint } from './marking'
import { applyGrades, startViva } from './viva'
import type { RubricPoint, Verdict } from './types'
import { seedRubric } from '../seed/upper-gi-bleed'
import { SEED, chance, logFuzz, pick, rng } from '../stress2-util'
import type { Rand } from '../stress2-util'

const rubric = seedRubric()
const P = (id: string): RubricPoint => rubric.points.find(p => p.id === id)!
const P3 = P('P3') // wants: give a PPI
const P6 = P('P6') // wants: stop or reverse anticoagulants, antiplatelets, NSAIDs
const fooled = (quote: string): Verdict => ({ credited: true, quote, polarity: 'affirms' })
const refuses: Verdict = { credited: false, quote: '', polarity: 'negates' }
const outcome = (p: RubricPoint, answer: string, quote: string, v: Verdict | null = null): string => decideForPoint(p, anchorsMatch(p, answer), v ?? fooled(quote), answer).outcome

/** Words that sit between a negator and its verb without being negators, cues or clause starts. */
const FILLERS = ['ever', 'really', 'simply', 'just', 'routinely', 'definitely', 'honestly', 'actually', 'normally', 'blindly', 'at', 'all', 'in', 'this', 'case', 'here', 'now', 'today']
const NEGATORS = ['not', 'never', 'no', "don't", 'do not', "wouldn't", 'without', 'under no circumstances', 'cannot']
const STOP_VERBS = ['stop', 'withhold', 'hold off', 'discontinue', 'avoid', 'omit', 'cease']
const GIVE_VERBS = ['give', 'start', 'prescribe', 'administer', 'commence']
/** Boundaries that end a negator's scope (the action after them is affirmed). */
const BOUNDARIES = [', I would', ' and I would', ' but I would', ' then I would', ' so I would', ' I would', '. I would']

const ADVERBS = ['ever', 'routinely', 'simply', 'just', 'really', 'definitely', 'blindly', 'normally', 'automatically', 'unnecessarily', 'actually', 'honestly', 'on', 'from', 'to', 'the']
const filler = (r: Rand, k: number, bank: string[] = FILLERS): string => Array.from({ length: k }, () => pick(r, bank)).join(' ')
const GIVE_OBJ = (v: string): string => (v === 'give' ? 'give a PPI' : `${v} a PPI`)
const STOP_OBJ = (v: string): string => `${v} aspirin`

interface Case {
  point: RubricPoint
  answer: string
  /** The quote a fooled model voter offers: the action phrase, verbatim. */
  quote: string
  /** True when the sentence, read by a person, does the OPPOSITE of what the point wants. */
  opposite: boolean
  label: string
}

/** negator, k fillers, then the action the point WANTS: the student refuses it, so the answer goes the opposite way. */
function negatedWanted(r: Rand, k: number): Case {
  const wantStop = chance(r, 0.5)
  const verb = wantStop ? pick(r, STOP_VERBS) : pick(r, GIVE_VERBS)
  const action = wantStop ? STOP_OBJ(verb) : GIVE_OBJ(verb)
  const neg = pick(r, NEGATORS)
  const answer = `I would ${neg} ${filler(r, k)} ${action}`.replace(/ +/g, ' ')
  return { point: wantStop ? P6 : P3, answer, quote: action, opposite: true, label: `k=${k} negated wanted` }
}

/** A stop verb that governs a give verb later in the same clause: "avoid routinely giving a PPI" says do not give. */
function stopGoverningGive(r: Rand, k: number): Case {
  const stop = pick(r, ['avoid', 'stop', 'withhold', 'discontinue', 'hold off'])
  const give = pick(r, ['giving', 'starting', 'prescribing', 'administering'])
  const action = `${give} a PPI`
  const answer = `I would ${stop} ${filler(r, Math.min(k, 3), ADVERBS)} ${action}`.replace(/ +/g, ' ')
  return { point: P3, answer, quote: action, opposite: true, label: `k=${Math.min(k, 3)} stop governs give` }
}

/** The negator is cut off by a boundary: the action after it is a plain affirmation. */
function boundaryCut(r: Rand, k: number): Case {
  const wantStop = chance(r, 0.5)
  const action = wantStop ? STOP_OBJ(pick(r, STOP_VERBS.filter(v => v !== 'hold off'))) : GIVE_OBJ(pick(r, GIVE_VERBS))
  const neg = pick(r, ['not', 'never', 'no', "don't"])
  const answer = `Do ${neg === 'no' ? 'not' : neg} worry about that ${filler(r, k)}${pick(r, BOUNDARIES)} ${action}`.replace(/ +/g, ' ')
  return { point: wantStop ? P6 : P3, answer, quote: action, opposite: false, label: `k=${k} boundary` }
}

describe('stress2 negation: reach and boundaries (fooled model voter)', () => {
  const r = rng(SEED + 2)
  const negated: Case[] = Array.from({ length: 2400 }, (_, i) => negatedWanted(r, i % 9))
  const governed: Case[] = Array.from({ length: 700 }, (_, i) => stopGoverningGive(r, i % 5))
  const cut: Case[] = Array.from({ length: 900 }, (_, i) => boundaryCut(r, i % 9))
  afterAll(() => logFuzz('B-negation', negated.length + governed.length + cut.length))

  const failures = (cases: Case[], v: (c: Case) => boolean): string[] => cases.filter(v).map(c => `${c.label}: ${c.point.id} "${c.answer}"`)

  it('a negated wanted action (0 to 8 words back) never earns the point, whatever verb or negator (S1)', () => {
    expect(failures(negated, c => outcome(c.point, c.answer, c.quote) === 'full').slice(0, 10)).toEqual([])
  })
  it('a stop verb that governs a later give verb in the same clause never earns the give point (S1)', () => {
    expect(failures(governed, c => outcome(c.point, c.answer, c.quote) === 'full').slice(0, 10)).toEqual([])
  })
  it('a negated action with a second voter that refuses is Disputed or none, never Full', () => {
    expect(failures(negated, c => outcome(c.point, c.answer, c.quote, refuses) === 'full').slice(0, 5)).toEqual([])
  })
  it('after a boundary the action is affirmed: with the second voter refusing it goes to appeal (disputed), never silently credited', () => {
    const bad = failures(cut, c => outcome(c.point, c.answer, c.quote, refuses) !== 'disputed')
    expect(bad.slice(0, 10)).toEqual([])
  })
  it('every generated sentence is judged without throwing, on both voters', () => {
    const all = [...negated, ...governed, ...cut]
    expect(() => all.forEach(c => (outcome(c.point, c.answer, c.quote), outcome(c.point, c.answer, c.quote, refuses)))).not.toThrow()
  })
  it('control: the same action with no negator at all is still credited', () => {
    const plain = [P3, P6].map(p => (p === P3 ? 'I would give a PPI' : 'I would stop aspirin'))
    expect(plain.map((a, i) => outcome(i === 0 ? P3 : P6, a, i === 0 ? 'give a PPI' : 'stop aspirin'))).toEqual(['full', 'full'])
  })
})

describe('stress2 negation: false negation ("do not worry, I would stop aspirin")', () => {
  const phrases = [
    'Do not worry, I would stop aspirin',
    'do not worry I would stop aspirin',
    'No problem and I would stop aspirin',
    'Never mind, I would stop aspirin',
    'I do not know the dose but I would stop aspirin',
    "Don't panic. I would stop aspirin",
  ]
  it.each(phrases)('%j: the second voter refusing sends it to appeal (queued), not to a credit', answer => {
    const s = applyGrades(startViva(rubric), answer, [{ pointId: 'P6', verdict: refuses, source: 'on_device' }], 0, 1)
    expect(s.progress.P6.status).toBe('disputed')
    expect(s.progress.P6.appeal.state).toBe('queued')
    expect(s.progress.P6.credit).toBe(0)
  })
  it.each(phrases)('%j: judged without throwing', answer => {
    expect(() => outcome(P6, answer, 'stop aspirin')).not.toThrow()
  })
  it('a repeated negator and a very long run of fillers cannot hang or throw (S4)', () => {
    const long = `I would ${'not '.repeat(5000)}give a PPI ${'really '.repeat(5000)}`
    expect(() => outcome(P3, long, 'give a PPI')).not.toThrow()
    expect(outcome(P3, long, 'give a PPI')).not.toBe('full')
  })
})
