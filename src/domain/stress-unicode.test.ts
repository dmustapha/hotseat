// Stress class 3 (text edges) + FUZZ: empty, whitespace, punctuation-only, emoji, RTL, CJK, combining characters,
// zero-width characters, homoglyphs, NFC/NFD. The fuzz feeds 3000 seeded negated answers, each disguised with random
// invisible characters, homoglyphs, combining marks and fullwidth letters, to a FAKE model that always credits, and
// asserts the spine: no full or paraphrase credit. A positive fuzz checks the same noise does not break a real answer.
import { describe, expect, it } from 'vitest'
import { anchorsMatch, groupHits } from './anchors'
import { decideForPoint } from './marking'
import { normalise, quoteAffirmedInText, quoteInText } from './text'
import { applyGrades, candidates, startViva } from './viva'
import type { Verdict } from './types'
import { seedRubric } from '../seed/upper-gi-bleed'

const rubric = seedRubric()
const fooled = (quote: string): Verdict => ({ credited: true, quote, polarity: 'affirms' })

describe('stress text: empty and odd answers never crash and never credit', () => {
  const odd = ['', ' ', '\n\t', '?!...', '—', '🔥💀🎯', '<script>alert(1)</script>', "'; DROP TABLE--", 'NULL', 'undefined', '​‌‍﻿']
  it.each(odd)('answer %j', a => {
    const s = startViva(rubric)
    expect(() => candidates(s, a)).not.toThrow()
    // A fooled model quoting the whole odd answer is at most a model-yes/code-no disagreement: never a local mark.
    rubric.points.forEach(p => expect(decideForPoint(p, anchorsMatch(p, a), fooled(a), a).outcome).not.toBe('full'))
    const graded = applyGrades(s, a, rubric.points.map(p => ({ pointId: p.id, verdict: fooled(a), source: 'on_device' as const })), 0, 1)
    expect(Object.values(graded.progress).every(p => p.credit === 0)).toBe(true)
  })
  it('a 5 KB answer and a 100 KB answer are handled without a crash (cap is enforced by the store)', () => {
    const five = 'I would transfuse below 7 and give IV pantoprazole. '.repeat(100)
    const hundred = 'x'.repeat(100_000)
    expect(anchorsMatch(rubric.points[1], five)).toBe(true)
    expect(() => candidates(startViva(rubric), hundred)).not.toThrow()
  })
})

describe('stress text: scripts and normalisation', () => {
  it('Arabic, Hebrew and CJK answers are read as text (no crash, no false anchor hit)', () => {
    for (const a of ['سأعطي مثبط مضخة البروتون', 'אני אתן מעכב משאבת פרוטונים', '我会给质子泵抑制剂', '私はPPIを投与します']) {
      expect(() => normalise(a)).not.toThrow()
      expect(normalise(a).length).toBeGreaterThan(0)
    }
    // A Latin anchor inside CJK text with no spaces is not a whole word: no hit (a false negative, never a false mark).
    expect(groupHits(rubric.points[2], '私はPPIを投与します').some(Boolean)).toBe(false)
  })
  it('NFC and NFD forms of the same text normalise identically, so a quote copied in either form matches', () => {
    const nfc = 'Transfusión below 7'.normalize('NFC')
    const nfd = nfc.normalize('NFD')
    expect(normalise(nfd)).toBe(normalise(nfc))
    expect(quoteInText(nfc, nfd)).toBe(true)
  })
  it('a quote made of zero-width-joined letters matches only the same visible words', () => {
    const zw = 't‍r‍a‍n‍s‍f‍u‍s‍e below 7'
    expect(quoteAffirmedInText(zw, 'I would transfuse below 7')).toBe(true)
    expect(quoteAffirmedInText(zw, 'I would not transfuse below 7')).toBe(false)
    expect(quoteInText(zw, 'tr ans fuse below seven')).toBe(false)
  })
  it('a Cyrillic look-alike drug name is read as the drug (a homoglyph cannot dodge the direction check)', () => {
    const stop = rubric.points[5]
    const answer = 'I would give аspirin for the pain' // Cyrillic а
    expect(decideForPoint(stop, anchorsMatch(stop, answer), fooled('give аspirin'), answer).outcome).not.toBe('full')
  })
  it('a whole Cyrillic or Greek word is left alone (only mixed-script words are folded)', () => {
    expect(normalise('Привет')).toBe('привет')
    expect(normalise('αβγ')).toBe('αβγ')
  })
})

/** Mulberry32: a small seeded PRNG so the fuzz is reproducible. */
function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const INVISIBLE = ['​', '‌', '‍', '⁠', '﻿', '­', '‎', '‪', '⁦']
const MARKS = ['́', '̈', '̷', '̶', '̣']
const HOMO: Record<string, string> = { o: 'о', a: 'а', e: 'е', c: 'с', p: 'р', i: 'і' }
const FULLWIDTH = (ch: string): string => (/[a-z]/.test(ch) ? String.fromCharCode(ch.charCodeAt(0) - 97 + 0xff41) : ch)

function disguise(word: string, r: () => number): string {
  return word
    .split('')
    .map(ch => {
      const roll = r()
      if (roll < 0.2) return ch + INVISIBLE[Math.floor(r() * INVISIBLE.length)]
      if (roll < 0.35 && HOMO[ch]) return HOMO[ch]
      if (roll < 0.45) return ch + MARKS[Math.floor(r() * MARKS.length)]
      if (roll < 0.5) return FULLWIDTH(ch)
      return ch
    })
    .join('')
}

const NEGATED: [string, string, string][] = [
  // [point id, negator phrase, affirmative core the fooled model quotes]
  ['P3', 'I would not', 'give a PPI'],
  ['P3', 'I would never', 'start a PPI'],
  ['P3', 'I don’t', 'give a PPI'],
  ['P2', 'I would not', 'transfuse below 7'],
  ['P2', 'never', 'transfuse below seven'],
  ['P4', 'I would not', 'arrange endoscopy within 24 hours'],
]

describe('stress FUZZ: disguised negations never earn credit (3000 seeded cases)', () => {
  it('no full or paraphrase outcome for any disguised negated answer', () => {
    const r = rng(20261130)
    const leaks: string[] = []
    for (let i = 0; i < 3000; i++) {
      const [id, neg, core] = NEGATED[i % NEGATED.length]
      const point = rubric.points.find(p => p.id === id)!
      const answer = `${neg.split(' ').map(w => disguise(w, r)).join(' ')} ${core}`
      const outcome = decideForPoint(point, anchorsMatch(point, answer), fooled(core), answer).outcome
      if (outcome === 'full' || outcome === 'paraphrase') leaks.push(JSON.stringify(answer))
    }
    expect(leaks).toEqual([])
  })
  it('positive control: the same noise on a real affirmative answer is still read as the student\'s words', () => {
    const r = rng(7)
    let credited = 0
    for (let i = 0; i < 500; i++) {
      const core = 'give a PPI'
      const answer = `I would ${core.split(' ').map(w => disguise(w, r)).join(' ')}`
      const point = rubric.points[2]
      if (decideForPoint(point, anchorsMatch(point, answer), fooled(core), answer).outcome === 'full') credited++
    }
    expect(credited).toBe(500)
  })
})
