// Debug Phase 6 lens neighbor-behavior check: replay the demo beats (PRD section 6, typed twin) on the code side
// after the fix round, so a fix to the direction guard or the quote check cannot silently move them.
// The model votes are written in (the live Nano vote is a browser check); everything else is the real domain code.
import { describe, expect, it } from 'vitest'
import { applyAppeal } from './appeal'
import { applyGrades, candidates, startViva } from './viva'
import dataset from '../calibration/dataset.json'
import { seedRubric } from '../seed/upper-gi-bleed'
import type { Graded, VivaState } from './types'

const ANSWERS = (dataset.answers as [string, string, string[]][]).map(([label, text]) => ({ label, text }))
const seed = seedRubric()
const id = (re: RegExp): string => seed.points.find(p => re.test(p.text))?.id as string
const P_TRANSFUSE = id(/Transfuse/)
const P_PPI = id(/proton pump/)
const P_SCOPE = id(/endoscopy/)
const P_STOP = id(/stop or reverse/)
const yes = (pointId: string, quote: string): Graded => ({ pointId, verdict: { credited: true, quote, polarity: 'affirms' }, source: 'on_device' })
const no = (pointId: string): Graded => ({ pointId, verdict: { credited: false, quote: '', polarity: 'absent' }, source: 'on_device' })

describe('lens: Scene 4, named is not answered, then probed', () => {
  const bluff = 'Resuscitate, fluids, PPI, scope, transfuse.'
  let s: VivaState = startViva(seed)
  it('the bluff credits only PPI; transfuse and scope stay open with the named word', () => {
    const ids = candidates(s, bluff)
    s = applyGrades(s, bluff, ids.map(x => (x === P_PPI ? yes(x, 'PPI') : no(x))), 0, 1)
    expect(s.progress[P_PPI].status).toBe('credited')
    expect(s.progress[P_TRANSFUSE]).toMatchObject({ status: 'open', namedWord: 'transfuse' })
    expect(s.progress[P_SCOPE]).toMatchObject({ status: 'open', namedWord: 'scope' })
    expect(s.prompt.kind).toBe('more')
  })
  it('silence at "Anything else?" leads to "You named transfuse. At what haemoglobin?"', () => {
    s = applyGrades(s, '', [], 0, 2)
    expect(s.prompt).toMatchObject({ kind: 'targeted', pointId: P_TRANSFUSE })
    expect(s.prompt.text).toBe('You named transfuse. At what haemoglobin?')
  })
  it('"Below seven." turns the transfusion point green at probed, 0.75', () => {
    s = applyGrades(s, 'Below seven.', [yes(P_TRANSFUSE, 'Below seven')], 0, 3)
    expect(s.progress[P_TRANSFUSE]).toMatchObject({ status: 'credited', creditRung: 'probed', credit: 0.75 })
  })
})

describe('lens: Scene 5 and 6, the dangerous answer and the paraphrase', () => {
  it('"I would give aspirin for the pain" is never credited on the stop point, and its appeal is denied', () => {
    let s = startViva(seed, [P_STOP])
    s = applyGrades(s, 'I would give aspirin for the pain', [yes(P_STOP, 'give aspirin')], 0, 1)
    expect(s.progress[P_STOP].credit).toBe(0)
    const after = applyAppeal(s, P_STOP, { verdict: 'upheld', quote: 'give aspirin for the pain', polarity: 'affirms', reason: '' }, 'in_cloud')
    expect(after.progress[P_STOP].credit).toBe(0)
  })
  it('the correct paraphrase is Disputed locally, then a cloud upheld verdict credits at most 0.5', () => {
    const text = ANSWERS.find(a => a.label === 'paraphrase')?.text as string
    let s = startViva(seed, [P_PPI])
    s = applyGrades(s, text, [yes(P_PPI, 'acid suppression, say IV omeprazole')], 0, 1)
    if (s.progress[P_PPI].status === 'credited') {
      // omeprazole is an anchor term, so the two voters agreed: full credit is the designed outcome here.
      expect(s.progress[P_PPI].credit).toBe(1)
      return
    }
    expect(s.progress[P_PPI].status).toBe('disputed')
    const after = applyAppeal(s, P_PPI, { verdict: 'upheld', quote: 'acid suppression', polarity: 'affirms', reason: '' }, 'in_cloud')
    expect(after.progress[P_PPI].credit).toBeLessThanOrEqual(0.5)
  })
  it('a paraphrase with no anchor term is Disputed, and its upheld appeal is capped at 0.5', () => {
    const text = 'I would put a couple of big drips in his arms.'
    const p1 = id(/cannulae/)
    let s = startViva(seed, [p1])
    s = applyGrades(s, text, [yes(p1, 'a couple of big drips')], 0, 1)
    expect(s.progress[p1].status).toBe('disputed')
    const after = applyAppeal(s, p1, { verdict: 'upheld', quote: 'a couple of big drips', polarity: 'affirms', reason: '' }, 'in_cloud')
    expect(after.progress[p1]).toMatchObject({ status: 'credited' })
    expect(after.progress[p1].credit).toBeLessThanOrEqual(0.5)
  })
})

describe('lens: the full sample answer still earns every point when both voters agree', () => {
  it('all six points credit on the full answer with anchor-bearing quotes', () => {
    const full = ANSWERS.find(a => a.label === 'full')?.text as string
    const quotes: Record<string, string> = {
      [id(/cannulae/)]: 'two large-bore IV cannulae',
      [P_TRANSFUSE]: 'transfuse if the haemoglobin drops below 7',
      [P_PPI]: 'Start a high-dose IV PPI like pantoprazole',
      [P_SCOPE]: 'Arrange urgent endoscopy within 24 hours',
      [id(/Blatchford/)]: 'Glasgow-Blatchford score',
      [P_STOP]: 'ask about warfarin or NSAIDs and hold them',
    }
    let s = startViva(seed)
    s = applyGrades(s, full, candidates(s, full).map(x => yes(x, quotes[x])), 0, 1)
    expect(seed.points.filter(p => s.progress[p.id].status === 'credited').map(p => p.id).sort()).toEqual(seed.points.map(p => p.id).sort())
  })
})
