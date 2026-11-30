import { describe, expect, it } from 'vitest'
import { segmentScript } from './script'

const join = (s: { text: string }[]): string => s.map(x => x.text).join('')
const kinds = (s: { kind: string }[]): string[] => s.map(x => x.kind)

describe('segmentScript', () => {
  it('marks an accepted quote and keeps the rest plain, never changing the text', () => {
    const t = 'I would secure two large bore cannulae, then give a PPI.'
    const s = segmentScript(t, ['secure two large bore cannulae'], [])
    expect(kinds(s)).toEqual(['plain', 'quote', 'plain'])
    expect(s[1].text).toBe('secure two large bore cannulae')
    expect(join(s)).toBe(t)
  })
  it('marks a named-not-answered word as named', () => {
    const s = segmentScript('Resuscitate, fluids, transfuse.', [], ['transfuse'])
    expect(s.find(x => x.kind === 'named')?.text).toBe('transfuse')
  })
  it('matches case-insensitively and across different whitespace, returning the original text', () => {
    const t = 'I would Secure   Two\nlarge bore cannulae now'
    const s = segmentScript(t, ['secure two LARGE bore cannulae'], [])
    expect(s.find(x => x.kind === 'quote')?.text).toBe('Secure   Two\nlarge bore cannulae')
    expect(join(s)).toBe(t)
  })
  it('leaves everything plain when the quote is not in the transcript', () => {
    expect(segmentScript('give fluids', ['stop aspirin'], ['transfuse'])).toEqual([{ text: 'give fluids', kind: 'plain' }])
  })
  it('returns no segments for an empty transcript', () => {
    expect(segmentScript('', ['x'], ['y'])).toEqual([])
  })
  it('treats regex metacharacters as literal text', () => {
    const t = 'dose is (0.5 mg) [IV] + more? $5 a|b'
    const s = segmentScript(t, ['(0.5 mg) [IV] + more? $5 a|b'], [])
    expect(kinds(s)).toEqual(['plain', 'quote'])
    expect(join(s)).toBe(t)
    expect(segmentScript('abc', ['a.c'], [])).toEqual([{ text: 'abc', kind: 'plain' }])
  })
  it('marks only the first occurrence of a repeated quote', () => {
    const s = segmentScript('give PPI then give PPI', ['give PPI'], [])
    expect(kinds(s)).toEqual(['quote', 'plain'])
  })
  it('matches a named word as a whole word, not inside a longer word', () => {
    expect(segmentScript('transfusion later', [], ['transfuse'])).toEqual([{ text: 'transfusion later', kind: 'plain' }])
    expect(kinds(segmentScript('a transfuse b', [], ['transfuse']))).toEqual(['plain', 'named', 'plain'])
  })
  it('clips overlapping quotes so segments never overlap and always rebuild the transcript', () => {
    const t = 'secure two large bore cannulae and give a PPI'
    const s = segmentScript(t, ['two large bore cannulae and give', 'secure two large'], [])
    expect(join(s)).toBe(t)
    expect(kinds(s).filter(k => k === 'quote').length).toBe(2)
    expect(s[0]).toEqual({ text: 'secure two large', kind: 'quote' })
  })
  it('lets a quote win over a named word inside it', () => {
    const s = segmentScript('I would transfuse at seven', ['transfuse at seven'], ['transfuse'])
    expect(kinds(s)).toEqual(['plain', 'quote'])
  })
  it('ignores blank, null and non-string phrases and survives null inputs', () => {
    expect(segmentScript('abc', ['', '   ', null, undefined], [null])).toEqual([{ text: 'abc', kind: 'plain' }])
    expect(segmentScript(null, ['a'], ['b'])).toEqual([])
    expect(segmentScript(undefined, null, null)).toEqual([])
    expect(segmentScript('abc', null, undefined)).toEqual([{ text: 'abc', kind: 'plain' }])
    expect(segmentScript('abc', [42 as unknown as string], [])).toEqual([{ text: 'abc', kind: 'plain' }])
  })
})
