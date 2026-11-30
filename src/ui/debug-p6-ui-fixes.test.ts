/// <reference types="node" />
// Debug Phase 6: regression tests for the Phase 5 frontend critique (debug-results/phase-5-frontend-critique.md)
// plus the pure helpers the AI/speech fixes added. Labels are pure; components are server-rendered or read as text.
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../ai/marker', () => ({ markOnePoint: vi.fn() }))
vi.mock('../ai/adjudicator', () => ({ adjudicateAnswer: vi.fn() }))
vi.mock('../ai/device', () => ({ deviceAvailability: vi.fn() }))

import CalibrationPage from './CalibrationPage'
import { browserLabel, dateLabel, friendlyError, kbLabel, micOffNote, nanoSentence, rowNote } from './labels'
import { rankVoice } from '../speech/voice'

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8')

describe('M3: offline marking is claimed only when Nano is ready on this laptop', () => {
  it.each(['checking', 'downloadable', 'downloading', 'unavailable'] as const)('offline with Nano %s does not say it keeps working', nano => {
    expect(rowNote('marking', { online: false, privacy: false, nano })).toBe('Needs Gemini Nano on this laptop or a connection')
  })
  it('the ready sentence carries the page-open condition', () => {
    expect(nanoSentence('available')).toContain('while this page stays open')
  })
})

describe('M2: the Calibration page leads with one readable saved-run table', () => {
  const html = renderToString(createElement(CalibrationPage)).replace(/<!-- -->/g, '')
  it('shows "Chrome 158" and a formatted date, never the raw user agent', () => {
    expect(html).toMatch(/Chrome 158, \d{1,2} Nov 2026/)
    expect(html).not.toContain('Mozilla/5.0')
  })
  it('puts the saved run before the run-it-here controls and folds the 20 per-run tables away', () => {
    expect(html.indexOf('Saved run from the builder')).toBeLessThan(html.indexOf('Run the 66 checks on this machine'))
    expect(html).toMatch(/<details><summary>Each of the 20 saved runs<\/summary>/)
    expect(html).toContain('Across all 20 saved runs')
  })
  it('the cloud check is no longer titled with build jargon', () => {
    expect(html).not.toContain('Tripwire')
  })
  it('browserLabel and dateLabel degrade to the raw value when they cannot parse', () => {
    expect(browserLabel('Firefox/140')).toBe('Firefox/140')
    expect(dateLabel('not a date')).toBe('not a date')
  })
})

describe('M4: the drawer sticks under the measured routing bar, not a fixed 9rem', () => {
  it('uses the measured bar height', () => {
    const css = read('../App.css')
    expect(css).not.toMatch(/\.drawer \{ position: sticky; top: 9rem/)
    expect(css).toMatch(/\.drawer \{ position: sticky; top: var\(--scroll-clear\)/)
  })
})

describe('M5 and copy fixes', () => {
  it('zero bytes reads "0 KB"', () => {
    expect(kbLabel(0)).toBe('0 KB')
    expect(kbLabel(2048)).toBe('2.0 KB')
  })
  it('the microphone note is one plain sentence per state', () => {
    expect(micOffNote('downloadable')).toMatch(/^Microphone off: the speech pack/)
    expect(micOffNote('unavailable')).not.toMatch(/speech is /)
    expect(micOffNote('ready')).toBe('')
  })
  it('raw SDK errors become plain sentences', () => {
    expect(friendlyError('FirebaseError: AI/fetch-error Failed to fetch')).toMatch(/could not be reached/)
    expect(friendlyError('[429 Too Many Requests] quota')).toMatch(/quota is busy/)
    expect(friendlyError('The model did not answer within 45 seconds.')).toMatch(/took too long/)
    expect(friendlyError('On-device model is not ready. "Never send my answers" is on, so nothing was sent.')).toMatch(/nothing was sent/)
  })
})

describe('frontend M1 and S4: the silent turn button and focus after a reveal', () => {
  const viva = read('./Viva.tsx')
  it('offers "Nothing to add" at Anything else? and "I don\'t know" at a probe', () => {
    expect(viva).toContain("'Nothing to add'")
    expect(viva).toContain(`"I don't know"`)
    expect(viva).toContain('actions.passTurn()')
  })
  it('moves focus back to the answer box after Next question', () => {
    expect(viva).toMatch(/acknowledgeReveal\(\); requestAnimationFrame\(\(\) => document\.getElementById\('typed-input'\)\?\.focus\(\)\)/)
  })
})

describe('mic fixes (ai/store M-3, frontend S1, S14)', () => {
  const hook = read('./useAnswerInput.ts')
  it('the end of the examiner question never clears a mic the student started', () => {
    expect(hook).not.toMatch(/onEnd: \(\) => setMic\(null\)\s*\}\)/)
  })
  it('pressing Speak silences the examiner first, and text typed while marking is kept', () => {
    expect(hook).toMatch(/stopSpeaking\(\) \/\/ the mic must not hear/)
    expect(hook).toContain("setText(t => (t === sent ? '' : t))")
  })
})

describe('voice ranking (ai/store S-10): an unlisted English locale never outranks en-GB', () => {
  it('en-AU Karen scores below en-GB Daniel', () => {
    expect(rankVoice({ name: 'Karen', lang: 'en-AU', localService: true })).toBeLessThan(rankVoice({ name: 'Daniel', lang: 'en-GB', localService: true }))
  })
})

describe('focus ring survives forced colors (frontend S12)', () => {
  it('does not remove the outline outright', () => {
    expect(read('../index.css')).not.toMatch(/:focus-visible \{ outline: none;/)
  })
})
