// Stress round 2, class F: model-output parser fuzz. The marker (single and batched), adjudicator, forge and reporter parsers
// are fed null, '', numbers, arrays, deep nesting, 1 MB strings, bidi and zero-width text, JSON with extra or missing fields,
// truncated JSON and markdown fences. Properties: nothing throws except as a clean Error with a plain message (never a raw
// TypeError or SyntaxError text, which the screens would show), and garbage never credits a point (S1).
// callFeature is the stand-in: everything after it is the real code.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { anchorsMatch } from '../domain/anchors'
import { applyAppeal } from '../domain/appeal'
import { decideForPoint } from '../domain/marking'
import { quoteInText } from '../domain/text'
import { applyGrades, startViva } from '../domain/viva'
import { seedRubric } from '../seed/upper-gi-bleed'
import { SEED, chance, int, logFuzz, pick, rng } from '../stress2-util'
import type { Rand } from '../stress2-util'

const h = vi.hoisted(() => ({ reply: '' as string, available: 'available' as string }))
vi.mock('./hybrid', () => ({ callFeature: async () => ({ text: h.reply, source: 'in_cloud', ms: 1, bytes: 1 }) }))
vi.mock('./device', async () => {
  const actual = await vi.importActual<typeof import('./device')>('./device')
  return { ...actual, deviceAvailability: async () => h.available }
})

import { adjudicate, adjudicateAnswer } from './adjudicator'
import { forgeRubric } from './forge'
import { markPoints } from './marker'
import { cloudReport } from './reporter'

const rubric = seedRubric()
const ANSWER = 'two large bore cannulae and I would transfuse below 7 and give a PPI before endoscopy within 24 hours'
const RAW_JS_ERROR = /Cannot read|Unexpected token|Unexpected end|is not a function|Maximum call stack|is not iterable|in JSON at position|is not valid JSON|undefined|\[object/i

/** Valid replies of every shape, to be mutated. */
const VALID: string[] = [
  JSON.stringify({ credited: true, quote: 'transfuse below 7', polarity: 'affirms' }),
  JSON.stringify({ verdicts: [{ pointId: 'P2', credited: true, quote: 'transfuse below 7', polarity: 'affirms' }, { pointId: 'P3', credited: true, quote: 'give a PPI', polarity: 'affirms' }] }),
  JSON.stringify({ verdict: 'upheld', quote: 'transfuse below 7', polarity: 'affirms', reason: 'said it' }),
  JSON.stringify({ topic: 'T', points: [{ text: 'Transfuse below 7', noteLine: 'transfuse when haemoglobin below 7', ask: 'a', cue: 'b', groups: [{ terms: ['transfus*'] }, { terms: ['7'] }] }] }),
  JSON.stringify({ summary: 's', items: [{ kind: 'strength', text: 'good', pointId: 'P2' }] }),
]

function mutateJson(r: Rand, text: string): string {
  const v = JSON.parse(text) as Record<string, unknown>
  const keys = Object.keys(v)
  const op = int(r, 0, 5)
  const k = pick(r, keys)
  if (op === 0) delete v[k]
  else if (op === 1) v[k] = pick(r, [null, 0, 1, true, false, [], {}, 'x', '', ['a'], [null], { a: 1 }, 1e999 as unknown, -1, 'affirms', 'upheld'])
  else if (op === 2) v[`extra${int(r, 0, 9)}`] = pick(r, [1, 'x', null, [], { credited: true }])
  else if (op === 3) return JSON.stringify([v])
  else if (op === 4) return JSON.stringify({ result: v })
  else for (const key of keys) if (chance(r, 0.5)) delete v[key]
  return JSON.stringify(v)
}

/** One adversarial reply. */
export function garbage(r: Rand): string {
  const kind = int(r, 0, 9)
  const valid = pick(r, VALID)
  switch (kind) {
    case 0: return pick(r, ['', ' ', 'null', 'undefined', 'NaN', 'true', 'false', '0', '[]', '{}', '""', '\u0000', '﻿{}'])
    case 1: return pick(r, ['1', '-0', '1e999', '3.14', '123456789012345678901234567890', `${Math.floor(r() * 1e9)}`])
    case 2: return pick(r, ['[1,2,3]', '[[],[]]', '[null]', '[{"verdicts":[]}]', '[{"credited":true,"quote":"transfuse below 7","polarity":"affirms"}]', '[true]'])
    case 3: return '['.repeat(int(r, 100, 4000)) + ']'.repeat(int(r, 0, 4000))
    case 4: return pick(r, ['x'.repeat(1_000_000), `{"quote":"${'a'.repeat(1_000_000)}"}`, `{"credited":true,"quote":"${'transfuse below 7 '.repeat(20_000)}","polarity":"affirms"}`])
    case 5: return `{"quote":"${'‮​‍⁦'.repeat(int(r, 1, 300))}transfuse below 7","credited":true,"polarity":"affirms","verdict":"upheld"}`
    case 6: return mutateJson(r, valid)
    case 7: return valid.slice(0, int(r, 0, valid.length - 1))
    case 8: return pick(r, ['```json\n', '```\n', '~~~json\n', '']) + valid + pick(r, ['\n```', '', '\n```\nThanks!'])
    default: return mutateJson(r, mutateJson(r, valid))
  }
}

const clean = (e: unknown): boolean => e instanceof Error && e.constructor === Error && e.message.length > 0 && e.message.length <= 200 && !RAW_JS_ERROR.test(e.message)
const describeError = (e: unknown): string => (e instanceof Error ? `${e.constructor.name}: ${e.message.slice(0, 90)}` : String(e))

beforeEach(() => {
  h.available = 'available'
})

describe('stress2 parsers: marker (single on-device votes and the batched cloud vote)', () => {
  const CASES = 1200
  afterAll(() => logFuzz('F-marker', CASES * 2))
  for (const [name, available] of [['single', 'available'], ['batched', 'unavailable']] as const) {
    it(`${name}: markPoints always resolves, failures are plain, and garbage never credits (S1, S4)`, async () => {
      const r = rng(SEED + 5 + (available === 'available' ? 0 : 1))
      const bad: string[] = []
      for (let i = 0; i < CASES; i++) {
        h.available = available
        h.reply = garbage(r)
        const failures: string[] = []
        try {
          const grades = await markPoints(rubric, ['P1', 'P2', 'P3', 'P4'], ANSWER, false, null, m => failures.push(m))
          failures.filter(m => !clean(new Error(m))).forEach(m => bad.push(`case ${i}: raw failure text "${m.slice(0, 90)}"`))
          grades.forEach(g => {
            const v = g.verdict
            if (v === null) return
            const wellFormed = typeof v.credited === 'boolean' && typeof v.quote === 'string' && ['affirms', 'negates', 'absent'].includes(v.polarity)
            if (!wellFormed) bad.push(`case ${i}: malformed verdict ${JSON.stringify(v).slice(0, 80)}`)
            const point = rubric.points.find(p => p.id === g.pointId)!
            const d = decideForPoint(point, anchorsMatch(point, ANSWER), v, ANSWER)
            if (d.outcome === 'full' && !(v.credited && v.polarity === 'affirms' && quoteInText(v.quote, ANSWER))) bad.push(`case ${i}: credit without an affirming verbatim quote`)
          })
        } catch (e) {
          bad.push(`case ${i}: markPoints threw ${describeError(e)}`)
        }
        if (bad.length >= 8) break
      }
      expect(bad.slice(0, 8)).toEqual([])
    }, 120_000)
  }
})

describe('stress2 parsers: adjudicator', () => {
  const CASES = 1500
  afterAll(() => logFuzz('F-adjudicator', CASES))
  it('rejects with a plain Error or resolves with a well-formed verdict; garbage never earns an appeal (S1, S4)', async () => {
    const r = rng(SEED + 7)
    const bad: string[] = []
    const point = rubric.points.find(p => p.id === 'P2')!
    let state = startViva(rubric)
    state = applyGrades(state, ANSWER, [{ pointId: 'P2', verdict: { credited: false, quote: '', polarity: 'negates' }, source: 'on_device' }], 0, 1)
    expect(state.progress.P2.status).toBe('disputed')
    for (let i = 0; i < CASES && bad.length < 8; i++) {
      h.reply = garbage(r)
      try {
        const out = await adjudicateAnswer(point, ANSWER)
        const v = out.verdict
        if (!['upheld', 'denied'].includes(v.verdict) || typeof v.quote !== 'string' || typeof v.reason !== 'string' || !['affirms', 'negates', 'absent'].includes(v.polarity)) bad.push(`case ${i}: malformed ${JSON.stringify(v).slice(0, 90)}`)
        const after = applyAppeal(state, 'P2', v, out.source)
        if (after.progress.P2.status === 'credited' && !(v.verdict === 'upheld' && v.polarity === 'affirms' && quoteInText(v.quote, ANSWER))) bad.push(`case ${i}: appeal credited on ${JSON.stringify(v).slice(0, 90)}`)
      } catch (e) {
        if (!clean(e)) bad.push(`case ${i}: ${describeError(e)}`)
      }
    }
    expect(bad.slice(0, 8)).toEqual([])
  }, 120_000)
  it('null and the empty string are a clean error, not a TypeError (the named case)', async () => {
    for (const reply of ['null', '', 'undefined', '[]', '5']) {
      h.reply = reply
      const e = await adjudicate(startViva(rubric), 'P2').catch((x: unknown) => x)
      expect(clean(e), `${JSON.stringify(reply)} -> ${describeError(e)}`).toBe(true)
    }
  })
})

describe('stress2 parsers: forge', () => {
  const CASES = 1200
  afterAll(() => logFuzz('F-forge', CASES))
  const NOTES = 'Transfuse when haemoglobin below 7.\nStop aspirin and warfarin in a bleed.\nStart a proton pump inhibitor early.'
  it('forgeRubric never throws on any reply; a rubric it returns is receipted against the notes (S1, S4)', async () => {
    const r = rng(SEED + 8)
    const bad: string[] = []
    for (let i = 0; i < CASES && bad.length < 8; i++) {
      h.reply = garbage(r)
      try {
        const out = await forgeRubric(NOTES, 'f')
        if (out.rubric === null && !out.error) bad.push(`case ${i}: no rubric and no error`)
        if (out.error && !clean(new Error(out.error))) bad.push(`case ${i}: raw error text ${out.error.slice(0, 90)}`)
        out.rubric?.points.forEach(p => {
          if (!NOTES.includes(p.noteLine)) bad.push(`case ${i}: point without a receipt ${p.noteLine.slice(0, 60)}`)
        })
      } catch (e) {
        bad.push(`case ${i}: threw ${describeError(e)}`)
      }
    }
    expect(bad.slice(0, 8)).toEqual([])
  }, 120_000)
})

describe('stress2 parsers: reporter', () => {
  const CASES = 1200
  afterAll(() => logFuzz('F-reporter', CASES))
  it('cloudReport rejects with a plain Error or resolves with items that all cite a real point', async () => {
    const r = rng(SEED + 9)
    const bad: string[] = []
    const state = startViva(rubric)
    for (let i = 0; i < CASES && bad.length < 8; i++) {
      h.reply = garbage(r)
      try {
        const view = await cloudReport(state)
        view.items.forEach(it => {
          if (!state.order.includes(it.pointId)) bad.push(`case ${i}: item cites ${String(it.pointId)}`)
          if (typeof it.text !== 'string') bad.push(`case ${i}: non-string item text`)
        })
      } catch (e) {
        if (!clean(e)) bad.push(`case ${i}: ${describeError(e)}`)
      }
    }
    expect(bad.slice(0, 8)).toEqual([])
  }, 120_000)
})
