/// <reference types="node" />
// Fix pass for the confirmed audit findings: source-level checks for screens that need a browser to render.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8')

describe('C3: the student can end the viva early', () => {
  it('the Viva screen has a quiet finish button wired to endSessionNow', () => {
    const viva = read('./Viva.tsx')
    expect(viva).toMatch(/className="quiet".*endSessionNow.*>Finish now and see my report</)
  })
})

describe('C4: the Nano download has its own state', () => {
  it('Home disables only the wake button for it, never the sample and quick-start buttons', () => {
    const home = read('./Home.tsx')
    expect(home).toContain('disabled={d.waking || d.woken')
    expect(home).not.toMatch(/busy === 'wake'/)
    expect(home).toMatch(/const busy = app\.busy !== null/)
  })
})

describe('C5: copy is true with and without Nano', () => {
  it('the Home lead names both checkers honestly and the marking sentence follows the device', async () => {
    const { markingPlace } = await import('./labels')
    expect(read('./Home.tsx')).toContain('the cloud when it cannot). Disagreements go to an online appeal.')
    expect(markingPlace('available')).toBe('Marking happens on this laptop.')
    expect(markingPlace('unavailable')).toMatch(/runs in the cloud/)
    expect(markingPlace('unavailable', false)).toMatch(/when Gemini Nano can run/)
    expect(read('./Home.tsx')).not.toContain('Marking happens on this laptop. Only points')
  })
  it('the Data Window and routing note do not claim the laptop without Nano', () => {
    expect(read('./Drawer.tsx')).toContain("app.device.availability === 'available'")
    expect(read('./RoutingBar.tsx')).toContain("whyCloud(progress, app.device.availability === 'available')")
  })
})

describe('C6: pasting into the answer box is refused with a one-line note', () => {
  it('the textarea has an onPaste that prevents the paste and shows the note in a status line', async () => {
    const viva = read('./Viva.tsx')
    expect(viva).toMatch(/const onPaste = \(e: ClipboardEvent<HTMLTextAreaElement>\) => \{\s*e\.preventDefault\(\)\s*setPasteNote\(true\)/)
    expect(viva).toContain('onPaste={onPaste}')
    expect(viva).toMatch(/role="status">\{PASTE_NOTE\}/)
    const { PASTE_NOTE } = await import('./labels')
    expect(PASTE_NOTE).toBe('Paste is off in the viva: say it or type it from memory.')
  })
  it('typing and the sample answer buttons are not blocked', () => {
    const viva = read('./Viva.tsx')
    expect(viva).toContain('input.fill(a.text)')
    expect(viva).not.toMatch(/onBeforeInput|onKeyPress/)
  })
})
