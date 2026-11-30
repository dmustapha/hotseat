import { describe, expect, it } from 'vitest'
import { appealLabel, creditLabel, examLine, friendlyError, kbLabel, modeLabel, nanoLabel, rowNote, sourcePhrase, speechLabel } from './labels'
import { highlightNotes } from './notes'

describe('labels', () => {
  it('names every mode in plain words', () => {
    expect(modeLabel('only_in_cloud')).toBe('Cloud only')
    expect(modeLabel('locked')).toBe('Locked')
    expect(modeLabel('prefer_on_device')).toBe('Laptop first')
  })
  it('says where an answer came from', () => {
    expect(sourcePhrase('on_device')).toBe('on this laptop')
    expect(sourcePhrase('in_cloud')).toBe('in the cloud')
  })
  it('reads device and speech states', () => {
    expect(nanoLabel('unavailable')).toBe('not on this machine')
    expect(speechLabel('unavailable')).toContain('typing')
  })
  it('formats the data meter and credit', () => {
    expect(kbLabel(2048)).toBe('2.0 KB')
    expect(creditLabel(0.75, 'probed')).toBe('0.75, probed')
    expect(creditLabel(1, null)).toBe('1.00')
  })
  it('has wording for each appeal state that shows text', () => {
    expect(appealLabel('none')).toBe('')
    expect(appealLabel('denied')).toContain('final')
    expect(appealLabel('locked')).toContain('Never send my answers')
  })
  it('phrases the exam date line', () => {
    expect(examLine(null)).toContain('When is your viva')
    expect(examLine(0)).toContain('today')
    expect(examLine(1)).toBe('Your viva is in 1 day. Who is examining you?')
    expect(examLine(9)).toBe('Your viva is in 9 days. Who is examining you?')
  })
})

describe('rowNote', () => {
  const base = { online: true, privacy: false, nano: 'available' as const }
  it('says nothing when a row is plainly working', () => {
    expect(rowNote('forge', base)).toBeNull()
    expect(rowNote('marking', base)).toBeNull()
  })
  it('tells a Nano-less machine that marking is in the cloud', () => {
    expect(rowNote('marking', { ...base, nano: 'unavailable' })).toBe('Cloud marking on this device')
  })
  it('locks marking visibly when privacy is on and Nano is not ready', () => {
    expect(rowNote('marking', { ...base, privacy: true, nano: 'unavailable' })).toContain('Locked')
  })
  it('locks appeals and the report under the privacy switch', () => {
    expect(rowNote('appeal', { ...base, privacy: true })).toContain('privacy switch')
    expect(rowNote('report', { ...base, privacy: true })).toContain('privacy switch')
  })
  it('describes each row offline: forge locks, marking continues, appeals queue', () => {
    const off = { ...base, online: false }
    expect(rowNote('forge', off)).toBe('Locked while offline')
    expect(rowNote('marking', off)).toBe('Keeps working offline')
    expect(rowNote('appeal', off)).toBe('Queued while offline')
    expect(rowNote('report', off)).toBe('Templated while offline')
  })
})

describe('highlightNotes', () => {
  const notes = 'Line one.\nLine two.\nLine three.'
  it('marks receipt lines and keeps the rest plain', () => {
    const segs = highlightNotes(notes, ['Line two.'])
    expect(segs.map(s => s.hit)).toEqual([false, true, false])
    expect(segs.map(s => s.text).join('')).toBe(notes)
  })
  it('ignores a receipt that is not in the notes', () => {
    expect(highlightNotes(notes, ['absent']).every(s => !s.hit)).toBe(true)
  })
  it('does not double count overlapping receipts and always rebuilds the notes', () => {
    const segs = highlightNotes(notes, ['Line two.\nLine', 'two.\nLine three.', 'Line one.'])
    expect(segs.map(s => s.text).join('')).toBe(notes)
    expect(segs.filter(s => s.hit).length).toBe(2)
  })
  it('returns the whole text plain with no receipts and nothing for empty notes', () => {
    expect(highlightNotes(notes, [])).toEqual([{ text: notes, hit: false }])
    expect(highlightNotes('', ['x'])).toEqual([])
  })
})

describe('friendlyError classifies by status, not by the SDK method name', () => {
  const SDK = (tail: string): string => `Error fetching from https://firebasevertexai.googleapis.com/v1beta/projects/x/models/gemini-3.5-flash-lite:generateContent: ${tail}`
  const cases: [string, RegExp][] = [
    [SDK('[401 ] Firebase App Check token is invalid.'), /could not verify this browser/],
    [SDK('[429 ] Resource has been exhausted (e.g. check quota). RESOURCE_EXHAUSTED'), /quota is busy/],
    [SDK('[404 ] models/gemini-3.5-flash-lite is not found'), /model is not available/],
    [SDK('[503 ] The model is overloaded. UNAVAILABLE'), /overloaded/],
    [SDK('[400 ] something odd'), /did not answer as expected/],
    ['Failed to fetch', /could not be reached/],
  ]
  it.each(cases)('%s', (message, words) => {
    const shown = friendlyError(message)
    expect(shown).toMatch(words)
    expect(shown).not.toMatch(/generateContent|googleapis/)
  })
  it('a 404 is never reported as a busy quota', () => {
    expect(friendlyError(SDK('[404 ] model not found'))).not.toMatch(/quota/)
  })
  it('our own sentences pass through', () => {
    expect(friendlyError('This answer is 9000 characters; shorten it.')).toBe('This answer is 9000 characters; shorten it.')
  })
})
