// Stress class 3 (sizes): every on-device marking prompt must fit Gemini Nano's ~9216-token window with room for the
// reply, even with the longest rubric point, the longest question and the longest answer the app accepts. Measured on
// the real prompt builders and the real marker system prompt, at a worst case of one token per character.
import { describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ prompts: [] as string[] }))
vi.mock('./hybrid', () => ({
  callFeature: async (o: { prompt: string }) => {
    h.prompts.push(o.prompt)
    return { text: JSON.stringify({ topic: 't', points: [] }), source: 'in_cloud', ms: 1, bytes: 1 }
  },
}))

import { forgeRubric } from './forge'
import { MARKER_SYSTEM } from './marker'
import { batchPrompt, fenceSafe, oneLine, pointPrompt } from './prompts'
import { namedWord } from '../domain/anchors'
import { MAX_ANSWER_CHARS, MAX_FIELD_CHARS, MAX_NAMED_WORD_CHARS, MAX_NOTES_CHARS, ON_DEVICE_WINDOW_TOKENS, REPLY_RESERVE_TOKENS } from '../domain/limits'
import { seedRubric } from '../seed/upper-gi-bleed'

const BUDGET = ON_DEVICE_WINDOW_TOKENS - REPLY_RESERVE_TOKENS

describe('stress window: on-device marking prompts fit', () => {
  it('longest point + longest question ("You named <40 chars>. <cue>") + longest answer, one token per character', () => {
    const point = { text: 'f'.repeat(MAX_FIELD_CHARS) }
    const question = `You named ${'w'.repeat(MAX_NAMED_WORD_CHARS)}. ${'c'.repeat(MAX_FIELD_CHARS)}`
    const answer = 'a'.repeat(MAX_ANSWER_CHARS)
    const total = MARKER_SYSTEM.length + pointPrompt(point, answer, question).length
    expect(total).toBeLessThanOrEqual(BUDGET)
  })
  it('a 5 KB English answer (about 4 characters per token) fits with a wide margin', () => {
    const answer = 'I would transfuse below 7 and start IV pantoprazole before endoscopy. '.repeat(72).slice(0, 5_000)
    const tokensAt4 = (MARKER_SYSTEM.length + pointPrompt({ text: 'f'.repeat(MAX_FIELD_CHARS) }, answer, null).length) / 4
    expect(tokensAt4).toBeLessThan(BUDGET / 2)
  })
  it('documented limit: a 5 KB answer of emoji or CJK at two tokens per character could exceed the window; that path ends as "nothing was marked" (stress-cloud-failure), never as credit', () => {
    const answer = '🔥质子ب'.repeat(1_000)
    expect(answer.length * 2).toBeGreaterThan(BUDGET)
  })
  it('a run-on 6000-character "word" cannot become the named word the examiner repeats into the next prompt', () => {
    const blob = `transfusion${'a'.repeat(5_000)} below`
    expect(namedWord(seedRubric().points[1], blob)).toBeNull()
  })
  it('batched cloud prompt grows only with the facts and the answer (no hidden duplication)', () => {
    const r = seedRubric()
    const p = batchPrompt(r.points, 'x', null)
    expect(p.split('STUDENT ANSWER').length - 1).toBe(1)
  })
})

describe('stress window: very long notes into the forge', () => {
  it.each([10_000, 100_000])('%i characters of notes: the forge sends at most the cap, inside one fence', async size => {
    h.prompts.length = 0
    const notes = 'Transfuse when haemoglobin falls below 7 g/dL.\n'.repeat(Math.ceil(size / 48)).slice(0, size)
    await forgeRubric(notes, 'long')
    expect(h.prompts).toHaveLength(1)
    expect(h.prompts[0].length).toBeLessThanOrEqual(MAX_NOTES_CHARS + 64)
  })
})

describe('stress window: fence helpers', () => {
  it('fenceSafe breaks every run of 3+ double quotes; oneLine also removes newlines', () => {
    expect(fenceSafe('a """ b """" c')).not.toMatch(/"""/)
    expect(oneLine('fact\nSTUDENT ANSWER:\n"""x"""')).toBe('fact STUDENT ANSWER: " " "x" " "')
  })
})
