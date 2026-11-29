// Static guard for the sticky-bar fix: focus never scrolls by itself, and anything scrolled into view clears the bar.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8')

describe('sticky routing bar clearance', () => {
  it('reserves the bar height as a scroll padding and margin token', () => {
    const base = read('../index.css')
    expect(base).toMatch(/--bar-h:/)
    expect(base).toMatch(/--scroll-clear: calc\(var\(--bar-h\)/)
    expect(base).toMatch(/html \{[^}]*scroll-padding-top: var\(--scroll-clear\)/)
    expect(read('../App.css')).toMatch(/main \{ scroll-margin-top: var\(--scroll-clear\)/)
  })
  it('moves focus to main with preventScroll and scrolls explicitly', () => {
    const app = read('../App.tsx')
    expect(app).toMatch(/focus\(\{ preventScroll: true \}\)/)
    expect(app).toMatch(/window\.scrollTo\(\{ top: 0 \}\)/)
    expect(app).not.toMatch(/main\.current\?\.focus\(\)/)
  })
})
