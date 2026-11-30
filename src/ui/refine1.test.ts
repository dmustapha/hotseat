/// <reference types="node" />
// Refine iteration 1: static guards for the idle slip, focus rings, tabs, forced colours, print and the lazy routes.
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SourceChip } from './Chip'

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8')
const BASE = read('../index.css')
const APP_CSS = read('../App.css')
const ALL_CSS = BASE + APP_CSS

describe('idle route slip (D1, A5)', () => {
  const bar = read('./RoutingBar.tsx')
  it('goes idle only when no feature has been used, and says why the slip matters in plain words', () => {
    expect(bar).toContain("className={last ? 'seg used' : 'seg'}")
    expect(bar).toContain('<Chip tone="idle">not used yet</Chip>')
    expect(bar).toContain('Routing Board: which path answered each feature')
  })
  it('the idle strip drops the stamp border, rotation and latency row, and goes 4 rows on a phone', () => {
    expect(APP_CSS).toMatch(/\.board\.idle \.lat \{ display: none; \}/)
    expect(APP_CSS).toMatch(/\.board\.idle li > \.chip \{[^}]*rotate: none; border: 0;/)
    expect(APP_CSS).toMatch(/\.board\.idle li \{ grid-template: 'feat mode chip'/)
    expect(APP_CSS).toMatch(/@media \(max-width: 640px\) \{ \.slip-caption \{ display: none; \} \}/)
  })
  it('the full slip reserves room for the row note and the why line so the bar height holds still', () => {
    // The path ribbon is a single sticky line under the header and never covers content; the why line lives in the on-demand details.
    expect(bar).toContain('aria-controls="board-pop"')
    expect(read('../stage.css')).toMatch(/\.ribbon \{[^}]*min-height: 2\.5rem/)
    expect(read('../stage.css')).toMatch(/\.bar \{ position: sticky; top: 0; z-index: 20; \}/)
  })
})

describe('hero and buttons (D2, D3)', () => {
  it('bluff carries a 3px solid pen underline, drawn by the pen-draw keyframe only under no-preference', () => {
    expect(APP_CSS).toMatch(/\.display em \{[^}]*linear-gradient\(var\(--pen\), var\(--pen\)\)[^}]*100% 3px/)
    expect(APP_CSS).not.toMatch(/\.display em \{[^}]*--pen-line/)
    expect(BASE.slice(BASE.indexOf('prefers-reduced-motion: no-preference'))).toContain('.script-quote, mark, .display em { animation: pen-draw')
  })
  it('a disabled primary is neutral paper, never a faded pen fill', () => {
    expect(BASE).toMatch(/button:disabled, button\.primary:disabled \{ background: var\(--surface-3\); color: var\(--ink-2\)/)
  })
})

describe('focus rings (A1)', () => {
  it('tabs and switches keep a visible ring despite their own box-shadow rules', () => {
    expect(APP_CSS).toMatch(/\.tabs button:focus-visible[^{]*\{ box-shadow: var\(--focus-ring\); \}/)
    expect(BASE).toMatch(/input\[type='checkbox'\]:focus-visible \{ box-shadow: var\(--well\), var\(--focus-ring\); \}/)
    expect(BASE.indexOf("input[type='checkbox']:focus-visible")).toBeGreaterThan(BASE.indexOf("input[type='checkbox']:checked::after"))
  })
})

describe('tabs (A2)', () => {
  const drawer = read('./Drawer.tsx')
  it('wrap, name the views, and render both panels so aria-controls always resolves', () => {
    expect(APP_CSS).toMatch(/\.tabs \{ display: flex; flex-wrap: wrap;/)
    expect(drawer).toContain('aria-label="Data window views"')
    expect(drawer).toContain('<DataWindow hidden={tab !==')
    expect(drawer).toContain('<Report hidden={tab !==')
    expect(drawer.match(/role="tabpanel"[^>]*hidden=\{hidden\}/g)).toHaveLength(2)
    expect(drawer).toContain('<span className="sr-only"> (</span>')
  })
})

describe('source chip (A3)', () => {
  it('hides the visible text from readers and speaks the full phrase once', () => {
    const html = renderToString(createElement(SourceChip, { source: 'in_cloud', ms: 420, label: 'Forge' })).replaceAll('<!-- -->', '')
    expect(html).not.toContain('aria-label')
    expect(html).toContain('<span aria-hidden="true">in the cloud<span class="ms">420 ms</span></span>')
    expect(html).toContain('<span class="sr-only">Forge answered in the cloud in 420 milliseconds</span>')
  })
})

describe('forced colours and print (A4, A7)', () => {
  it('has a forced-colors block for controls, switch, meter and stamps', () => {
    const block = BASE.slice(BASE.indexOf('@media (forced-colors: active)'))
    expect(block).toMatch(/input, textarea, button \{ border: 1px solid ButtonText; \}/)
    expect(block).toContain('Highlight')
    expect(block).toMatch(/\.meter span \{ background: Highlight; \}/)
    expect(block).toMatch(/\.chip, \.stamp \{ border: 1\.5px solid ButtonText; \}/)
  })
  it('print hides the chrome and keeps the underline as a border', () => {
    const block = BASE.slice(BASE.indexOf('@media print'))
    expect(block).toMatch(/\.bar, \.foot, \.drawer \{ display: none; \}/)
    expect(block).toMatch(/border-bottom: 2px solid; print-color-adjust: exact/)
  })
})

describe('text, direction and tables (A6)', () => {
  it('credited quotes are announced, user text follows its own direction, long words wrap', () => {
    expect(read('./Script.tsx')).toContain('<span className="sr-only"> (credited)</span>')
    expect(read('./Script.tsx')).toContain('className="script-line" dir="auto"')
    expect(read('./Viva.tsx')).toContain('id="typed-input" dir="auto"')
    expect(BASE).toMatch(/h1, h2, h3, li, \.examiner, \.mark-body h3 \{ overflow-wrap: anywhere; \}/)
  })
  it('both calibration tables scroll sideways inside a focusable, named region', () => {
    const cal = read('./CalibrationPage.tsx')
    expect(cal.match(/className="table-scroll" tabIndex=\{0\} role="region" aria-label=/g)).toHaveLength(2)
    expect(APP_CSS).toMatch(/\.table-scroll \{ overflow-x: auto;/)
  })
  it('the theme toggle states its state in words', () => {
    expect(read('./ThemeToggle.tsx')).toContain("Dark lamp look: {dark ? 'on' : 'off'}")
  })
})

describe('design polish (D4, D6, D7, D8)', () => {
  it('Do not test this is quiet ink, calibration caveats are italic ink, the run button is primary', () => {
    expect(APP_CSS).toMatch(/\.points button\.quiet \{ color: var\(--ink-2\)/)
    expect(APP_CSS).toMatch(/\.caveat \{ color: var\(--ink-2\);[^}]*font-style: italic/)
    expect(read('./CalibrationPage.tsx')).toMatch(/className="primary" disabled=\{busy\} onClick=\{rerun\}/)
  })
  it('disclosures use a CSS chevron, not the browser triangle', () => {
    expect(APP_CSS).toContain('summary::-webkit-details-marker { display: none; }')
    expect(APP_CSS).toMatch(/details\[open\] > summary::before \{ rotate: 45deg; \}/)
  })
  it('the score is a large mono status figure, and no UI text drops below 0.8125rem', () => {
    expect(read('./Viva.tsx')).toMatch(/className="score" role="status"/)
    expect(APP_CSS).toMatch(/\.score-fig \{ font-family: var\(--font-mono\)/)
    expect(BASE).toContain('--fs-cap: 0.8125rem;')
    const sizes = [...ALL_CSS.matchAll(/font-size:\s*([\d.]+)rem/g)].map(m => Number(m[1]))
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(0.8125)
  })
  it('the steps list is no narrower than its neighbours and the lede names the two checkers', () => {
    expect(APP_CSS).not.toMatch(/\.steps \{[^}]*max-width/)
    expect(read('./Home.tsx')).toContain('two independent checkers agree you really said it')
    expect(read('./Home.tsx')).toContain('Gemini Nano on your laptop when it can run. The cloud when it cannot.')
    expect(read('./Viva.tsx')).toContain("title={prompt === 'more' ? 'Ends this point. Unanswered points score 0.' : undefined}")
  })
})

describe('cleanup and lazy routes (A8, A9)', () => {
  it('dead rules are gone, and every 100vh has an svh line after it', () => {
    expect(APP_CSS).not.toContain('.appeal:empty')
    expect(APP_CSS).not.toMatch(/\.drawer \{ position: static; \}/)
    expect(BASE.match(/^button:focus-visible/gm)).toBeNull()
    expect(BASE).not.toMatch(/^\.chip\.idle \{/m)
    const lines = ALL_CSS.split('\n')
    lines.forEach((l, i) => {
      if (l.includes('100vh')) expect(l.includes('100svh') || lines[i + 1].includes('100svh'), l).toBe(true)
    })
  })
  it('the two heavy pages load on demand', () => {
    const app = read('../App.tsx')
    expect(app).toContain("lazy(() => import('./ui/CalibrationPage'))")
    expect(app).toContain("lazy(() => import('./ui/SmokePage'))")
    expect(app).not.toMatch(/^import (CalibrationPage|SmokePage) from/m)
  })
})
