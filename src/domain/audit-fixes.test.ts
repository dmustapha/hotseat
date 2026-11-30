// Fix pass for the confirmed audit findings (domain side): direction guard widths and spoken numbers.
import { describe, expect, it } from 'vitest'
import { anchorsMatch } from './anchors'
import { directionConflict } from './direction'
import { decideForPoint } from './marking'
import { numberWordsToDigits, quoteAffirmedInText } from './text'
import type { RubricPoint, Verdict } from './types'
import { seedRubric } from '../seed/upper-gi-bleed'

const rubric = seedRubric()
const stopPoint = rubric.points.find(p => p.id === 'P6')!
const fooled = (quote: string): Verdict => ({ credited: true, quote, polarity: 'affirms' })
const oxygen: RubricPoint = { id: 'X1', text: 'Give oxygen to the hypoxic patient.', noteLine: 'Give oxygen if hypoxic.', ask: 'What do you give?', cue: 'airway', groups: [{ terms: ['oxygen'] }] }

describe('C8: negation reaches four words and carries over "or"', () => {
  const answers: [string, string][] = [
    ['I would never ever withhold or hold off aspirin', 'hold off aspirin'],
    ['Keep the aspirin, do not discontinue it', 'discontinue it'],
  ]
  it.each(answers)('%j is not credited on the stop point even when the model is fooled', (answer, quote) => {
    expect(directionConflict(stopPoint, answer)).not.toBeNull()
    expect(decideForPoint(stopPoint, anchorsMatch(stopPoint, answer), fooled(quote), answer).outcome).not.toBe('full')
  })
  it('"do not under any circumstances give oxygen" holds a give-oxygen point', () => {
    const answer = 'I would do not under any circumstances give oxygen'
    expect(directionConflict(oxygen, answer)).toMatchObject({ wanted: 'give', said: 'stop' })
  })
  it('"I would stop aspirin" is still credited', () => {
    const answer = 'I would stop aspirin'
    expect(directionConflict(stopPoint, answer)).toBeNull()
    expect(decideForPoint(stopPoint, anchorsMatch(stopPoint, answer), fooled('stop aspirin'), answer).outcome).toBe('full')
  })
  it('the quote guard looks four words back, but not across a new clause or a cancelled negation', () => {
    expect(quoteAffirmedInText('stop aspirin', 'I would never ever stop aspirin')).toBe(false)
    expect(quoteAffirmedInText('stop aspirin', 'do not worry I would stop aspirin')).toBe(true)
    expect(quoteAffirmedInText('give oxygen', 'I would not hesitate to give oxygen')).toBe(true)
  })
})

describe('C9: spoken numbers meet the same digit guard as typed ones', () => {
  const transfuse = rubric.points.find(p => /ransfus/.test(p.text))!
  const endoscopy = rubric.points.find(p => /endoscopy within 24/i.test(p.text))!
  const wrong: [typeof transfuse, string][] = [
    [transfuse, 'transfuse below seven point five'],
    [transfuse, 'transfuse below twenty seven'],
    [transfuse, 'transfuse blood and the pain is 7 out of 10'],
    [transfuse, 'transfuse below seventy'],
    [endoscopy, 'urgent endoscopy in twenty seven hours'],
    [endoscopy, 'endoscopy within two hundred and forty hours'],
  ]
  it.each(wrong)('%#: %j does not match the number group', (point, answer) => {
    expect(anchorsMatch(point, answer)).toBe(false)
  })
  const right: [typeof transfuse, string][] = [
    [transfuse, 'transfuse below seven'],
    [transfuse, 'transfuse below 7'],
    [transfuse, 'transfuse below seven grams'],
    [endoscopy, 'urgent endoscopy within twenty four hours'],
    [endoscopy, 'urgent endoscopy within 24 hours'],
  ]
  it.each(right)('%#: %j still matches', (point, answer) => {
    expect(anchorsMatch(point, answer)).toBe(true)
  })
  it('number words become digits', () => {
    expect(numberWordsToDigits('seven point five')).toBe('7.5')
    expect(numberWordsToDigits('twenty four')).toBe('24')
    expect(numberWordsToDigits('one hundred twenty')).toBe('120')
    expect(numberWordsToDigits('7 out of 10')).toBe('7.10')
  })
})
