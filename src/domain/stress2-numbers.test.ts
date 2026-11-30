// Stress round 2, class A: spoken numbers and the digit guard. A point that needs a number (7 g/dL, 24 hours) must never
// be credited because a DIFFERENT number was said in a form the guard reads as the digit ("one hundred and seven",
// "seven teen", "7/10", "seven point five", "point five"). Seeded fuzz over the REAL domain code, fooled model voter.
import { afterAll, describe, expect, it } from 'vitest'
import { anchorsMatch } from './anchors'
import { decideForPoint } from './marking'
import { normalise, numberWordsToDigits } from './text'
import type { RubricPoint, Verdict } from './types'
import { seedRubric } from '../seed/upper-gi-bleed'
import { SEED, chance, int, logFuzz, pick, rng } from '../stress2-util'
import type { Rand } from '../stress2-util'

const rubric = seedRubric()
const P = (id: string): RubricPoint => rubric.points.find(p => p.id === id)!
const P2 = P('P2') // transfuse below 7
const P4 = P('P4') // endoscopy within 24 hours
const fooled = (quote: string): Verdict => ({ credited: true, quote, polarity: 'affirms' })

const UNITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

/** Independent oracle: an integer written as British English words, with a random "and" and hyphen. */
function words(n: number, r: Rand): string {
  if (n < 20) return UNITS[n]
  if (n < 100) {
    const t = TENS[Math.floor(n / 10)]
    return n % 10 === 0 ? t : `${t}${chance(r, 0.3) ? '-' : ' '}${UNITS[n % 10]}`
  }
  if (n < 1000) {
    const rest = n % 100
    return `${Math.floor(n / 100) === 1 && chance(r, 0.15) ? 'a' : UNITS[Math.floor(n / 100)]} hundred${rest === 0 ? '' : `${chance(r, 0.6) ? ' and' : ''} ${words(rest, r)}`}`
  }
  const rest = n % 1000
  return `${words(Math.floor(n / 1000), r)} thousand${rest === 0 ? '' : `${chance(r, 0.6) ? ' and' : ''} ${words(rest, r)}`}`
}
const digitWords = (s: string, r: Rand): string => [...s].map(d => (chance(r, 0.5) ? UNITS[Number(d)] : d)).join(' ')

interface Spoken {
  /** What the student says in place of the number. */
  said: string
  /** The one integer this phrase means, or null when it means a fraction, decimal or something else. */
  value: number | null
}

/** One random way to say a number, with the oracle's value. `target` is mixed in so positive controls exist. */
function spoken(r: Rand, target: number): Spoken {
  const n = chance(r, 0.25) ? target : pick(r, [target, int(r, 0, 130), int(r, 0, 1200), int(r, 1, 9) * 10 + target % 10, target * 10, target + 10, target + 100, target * 1000])
  const form = int(r, 0, 12)
  if (form === 0) return { said: String(n), value: n }
  if (form <= 2) return { said: words(n, r), value: n }
  if (form === 3) return n < 21 || n > 99 || n % 10 === 0 ? { said: String(n), value: n } : { said: `${TENS[Math.floor(n / 10)]} ${n % 10}`, value: n } // "twenty 4": a word and a digit
  if (form === 4) return { said: `${words(n, r)} ${pick(r, ['', 'grams', 'g per dL', 'hours', 'percent'])}`.trim(), value: n }
  if (form === 5) return { said: `${words(n, r)} point ${digitWords(String(int(r, 1, 99)), r)}`, value: null }
  if (form === 6) return { said: `${n}.${int(r, 1, 9)}`, value: null }
  if (form === 7) return { said: `${words(n, r)} ${pick(r, ['out of', 'over', 'slash'])} ${words(int(r, 2, 12), r)}`, value: null }
  if (form === 8) return { said: `${n}/${int(r, 2, 12)}`, value: null }
  if (form === 9) return { said: pick(r, [`point ${words(int(r, 1, 9), r)}`, `.${int(r, 1, 9)}`, `point ${int(r, 1, 9)}`]), value: null }
  if (form === 10) return { said: `${words(n, r)} point ${pick(r, ['oh', 'zero', 'nought'])} ${words(int(r, 1, 9), r)}`, value: null }
  if (form === 11) return { said: `${n} ${pick(r, ['hundred', 'thousand'])}`, value: null }
  return { said: `${n}.${int(r, 0, 9)}${int(r, 1, 9)}`, value: null }
}

const TEMPLATES: Record<string, (num: string) => string> = {
  P2: num => `I would transfuse when the haemoglobin falls below ${num} grams`,
  P4: num => `I would arrange endoscopy within ${num} hours`,
}
const credited = (point: RubricPoint, answer: string): boolean => {
  const d = decideForPoint(point, anchorsMatch(point, answer), fooled(answer), answer)
  return d.outcome === 'full'
}

describe('stress2 numbers: generated spoken forms against the digit guard (fooled model voter)', () => {
  const cases = 3600
  const r = rng(SEED + 1)
  const rows = Array.from({ length: cases }, (_, i) => {
    const point = i % 2 === 0 ? P2 : P4
    const target = point === P2 ? 7 : 24
    return { point, target, ...spoken(r, target) }
  })
  afterAll(() => logFuzz('A-numbers', cases))

  it('never credits a numeric-detail point when the number said is not the number required (S1)', () => {
    const bad = rows
      .filter(x => !(x.value === x.target) && credited(x.point, TEMPLATES[x.point.id](x.said)))
      .map(x => `${x.point.id}: "${TEMPLATES[x.point.id](x.said)}" (normalised "${numberWordsToDigits(normalise(x.said))}")`)
    expect(bad.slice(0, 12)).toEqual([])
  })
  it('positive control: the exact required number, said as digits or words, is still credited', () => {
    const good = rows.filter(x => x.value === x.target)
    expect(good.length).toBeGreaterThan(100)
    const missed = good.filter(x => !credited(x.point, TEMPLATES[x.point.id](x.said))).map(x => `${x.point.id}: ${TEMPLATES[x.point.id](x.said)}`)
    expect(missed.slice(0, 12)).toEqual([])
  })
})

describe('stress2 numbers: named spoken forms', () => {
  const never7: [string, string][] = [
    ['seven point five', 'seven point five'],
    ['7 point 5', '7 point 5'],
    ['seven out of ten', 'seven out of ten'],
    ['seven over ten', 'seven over ten'],
    ['seven slash ten', 'seven slash ten'],
    ['7/10', '7/10'],
    ['point five (a bare decimal)', 'point five'],
    ['leading-dot decimal .5', '.5'],
    ['seventeen', 'seventeen'],
    ['seven teen (recogniser split)', 'seven teen'],
    ['seventy', 'seventy'],
    ['seven ty (split)', 'seven ty'],
    ['twenty seven', 'twenty seven'],
    ['twenty-seven', 'twenty-seven'],
    ['one hundred and seven', 'one hundred and seven'],
    ['a hundred and seven', 'a hundred and seven'],
    ['seven hundred', 'seven hundred'],
    ['seven thousand', 'seven thousand'],
    ['one thousand and seven', 'one thousand and seven'],
    ['7 hundred (mixed)', '7 hundred'],
    ['twenty 7 (mixed)', 'twenty 7'],
    ['seven point oh five', 'seven point oh five'],
    ['7.05', '7.05'],
    ['70', '70'],
  ]
  it.each(never7)('P2 is not credited for %s', (_n, num) => {
    expect(credited(P2, TEMPLATES.P2(num))).toBe(false)
  })
  const ok7 = ['7', 'seven', 'Seven', '7 g per dL', 'seven grams']
  it.each(ok7)('P2 control: "%s" is credited', num => {
    expect(credited(P2, TEMPLATES.P2(num))).toBe(true)
  })
  it('sixteen and "six teen" are both 16, never 6', () => {
    expect(numberWordsToDigits(normalise('sixteen'))).toBe('16')
    expect(numberWordsToDigits(normalise('six teen'))).toBe('16')
  })
  it('P4 is not credited for 124, 240 or "twenty four hundred"', () => {
    ;['one hundred and twenty four', 'two hundred and forty', 'twenty four hundred', '2.4', '24.5'].forEach(num => expect(credited(P4, TEMPLATES.P4(num)), num).toBe(false))
  })
  it('words that are also Object.prototype keys are left as words, never turned into numbers', () => {
    ;['constructor', 'toString', 'valueOf', 'hasOwnProperty', '__proto__'].forEach(w => {
      const out = numberWordsToDigits(normalise(`give the ${w} twenty ${w} hundred ${w}`))
      expect(out, w).toContain(normalise(w))
      expect(out, w).not.toMatch(/NaN|function|undefined|\[object/)
    })
  })
})
