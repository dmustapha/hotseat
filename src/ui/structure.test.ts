/// <reference types="node" />
// DOM-free structural checks for the UI (React rendering itself is verified in a real browser, see UI-COVERAGE.md).
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Every source file as raw text, keyed by its path relative to src/ (vite feature, no Node types needed).
const RAW = import.meta.glob<string>('../**/*.{ts,tsx}', { query: '?raw', eager: true, import: 'default' })
// Stylesheets are read from disk: the test runner replaces imported CSS with an empty string.
const CSS: Record<string, string> = Object.fromEntries(['index.css', 'App.css'].map(f => [`../${f}`, readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')]))
const FILES: Record<string, string> = Object.fromEntries(Object.entries({ ...RAW, ...CSS }).map(([k, v]) => [k.startsWith('./') ? `ui/${k.slice(2)}` : k.replace('../', ''), v]))
const read = (rel: string): string => FILES[rel] ?? ''
const uiFiles = Object.keys(FILES).filter(f => /\.(tsx|css)$/.test(f))

describe('ui structure', () => {
  it('reads the stylesheets (guards the CSS checks below against passing on empty input)', () => {
    expect(read('index.css').length).toBeGreaterThan(1000)
    expect(read('App.css').length).toBeGreaterThan(1000)
  })
  it('every route in the shell is reachable from the nav or the footer', () => {
    const app = read('App.tsx')
    const nav = read('ui/Nav.tsx')
    ;['#/', '#/rubric', '#/viva'].forEach(h => expect(nav).toContain(`'${h}'`))
    expect(nav).toContain('#/calibration')
    expect(app).toContain('href="#/smoke"')
    ;['Home', 'RubricCard', 'Viva', 'CalibrationPage', 'SmokePage'].forEach(c => expect(app).toContain(`<${c} />`))
  })
  it('the typed input twin exists, is labelled and shares the submit path', () => {
    const viva = read('ui/Viva.tsx')
    expect(viva).toContain('data-testid="typed-input"')
    expect(viva).toContain('htmlFor="typed-input"')
    expect(viva).toContain('input.submit')
    expect(read('ui/useAnswerInput.ts')).toContain('actions.submitAnswer')
  })
  it('the examiner line is a polite live region and alerts use role=alert', () => {
    expect(read('ui/Viva.tsx')).toMatch(/aria-live="polite"[^>]*>\s*<p className="examiner"/)
    expect(read('ui/Home.tsx')).toContain('role="alert"')
  })
  it('the routing bar renders the source chip, online state, Nano, App Check and the privacy switch', () => {
    const bar = read('ui/RoutingBar.tsx')
    ;['SourceChip', 'Online', 'Nano:', 'App Check:', 'Never send my answers', 'useAppCheck'].forEach(t => expect(bar).toContain(t))
  })
  it('chip values come from the response: no UI file sets a source literal on a chip', () => {
    const offenders = uiFiles.filter(f => f.endsWith('.tsx') && /<SourceChip source=["'{]+(on_device|in_cloud)/.test(read(f)) && !f.endsWith('Drawer.tsx'))
    expect(offenders).toEqual([])
  })
  it('the Nano-less line from E-6 is on Home', () => {
    expect(read('ui/Home.tsx')).toContain('On this machine the second checker is a cloud model, because Gemini Nano is not available here. The offline examiner needs a Nano-capable laptop.')
  })
  it('no em dash or en dash in any UI source or stylesheet', () => {
    const bad = uiFiles.filter(f => new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`).test(read(f)))
    expect(bad).toEqual([])
  })
  it('radius literals live only in :root, components use tokens', () => {
    ;['App.css', 'index.css'].forEach(f => {
      const css = read(f).replace(/:root\s*{[^}]*}/, '')
      const literals = css.match(/border-radius:\s*[0-9.]+(px|rem|%)/g) ?? []
      expect(literals, f).toEqual([])
    })
  })
  it('keyboard focus and reduced motion are handled app wide', () => {
    const css = read('index.css')
    expect(css).toContain(':focus-visible')
    expect(css).toContain('prefers-reduced-motion: reduce')
    expect(css).toContain('@media (hover: hover)')
  })
  it('no staged verdict tokens anywhere in src', () => {
    const tokens = new RegExp([['fake', 'Verdict'], ['planted', 'Failure'], ['staged', 'Dispute']].map(p => p.join('')).join('|'))
    const bad = Object.keys(FILES).filter(f => tokens.test(read(f)))
    expect(bad).toEqual([])
  })
})
