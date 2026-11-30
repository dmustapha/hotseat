/// <reference types="node" />
// Static design checks (node env, no DOM): palette contrast in both themes, one-file palette, the closing card, the theme choice and the focus and scope fixes.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { resolveTheme } from './theme'

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8')
const BASE = read('../index.css')
const APP_CSS = read('../App.css')

type Rgb = [number, number, number]
const tokens = (block: string): Record<string, string> => Object.fromEntries([...block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map(m => [m[1], m[2].trim()]))
const PAPER = tokens(BASE.match(/\n:root \{([^}]*)\}/)![1])
const DARK = { ...PAPER, ...tokens(BASE.match(/:root\[data-theme='dark'\] \{([^}]*)\}/)![1]) }

function parse(v: string): { rgb: Rgb; a: number } {
  const hex = v.match(/^#([0-9a-f]{6})$/i)
  if (hex) return { rgb: [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)) as Rgb, a: 1 }
  const m = v.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/)
  if (!m) throw new Error(`not a colour: ${v}`)
  return { rgb: [Number(m[1]), Number(m[2]), Number(m[3])], a: Number(m[4]) }
}
const over = (fg: { rgb: Rgb; a: number }, bg: Rgb): Rgb => fg.rgb.map((c, i) => c * fg.a + bg[i] * (1 - fg.a)) as Rgb
const lum = ([r, g, b]: Rgb): number => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a: Rgb, b: Rgb): number => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)

describe.each([['paper', PAPER], ['dark', DARK]] as const)('%s palette contrast (WCAG AA, 4.5:1 for text)', (_name, t) => {
  const surfaces = ['bg', 'surface-1', 'surface-2', 'surface-3'].map(k => parse(t[k]).rgb)
  it('ink and muted ink read on every surface', () => {
    for (const s of surfaces) {
      expect(ratio(parse(t.ink).rgb, s)).toBeGreaterThanOrEqual(4.5)
      expect(ratio(parse(t['ink-2']).rgb, s)).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('pen, green, red, cloud and slate text read on every surface and on their own soft chip fill', () => {
    for (const tone of ['pen', 'green', 'red', 'cloud', 'slate']) {
      for (const s of surfaces) {
        expect(ratio(parse(t[tone]).rgb, s), `${tone} on surface`).toBeGreaterThanOrEqual(4.5)
        if (tone !== 'slate') expect(ratio(parse(t[tone]).rgb, over(parse(t[`${tone}-soft`]), s)), `${tone} on its soft fill`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('muted ink reads on the hover surface and the primary button text reads on its fill', () => {
    expect(ratio(parse(t.ink).rgb, parse(t['surface-hover']).rgb)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(parse(t['pen-ink']).rgb, parse(t['pen-fill']).rgb)).toBeGreaterThanOrEqual(4.5)
    expect(ratio(parse(t['pen-ink']).rgb, parse(t['pen-fill-hover']).rgb)).toBeGreaterThanOrEqual(4.5)
  })
  it('the focus ring (pen) clears 3:1 against the page', () => {
    expect(ratio(parse(t.pen).rgb, parse(t.bg).rgb)).toBeGreaterThanOrEqual(3)
  })
})

describe('one palette, two themes', () => {
  it('the dark palette overrides the same tokens the paper one defines (a swap is a one-file change)', () => {
    const darkOnly = Object.keys(tokens(BASE.match(/:root\[data-theme='dark'\] \{([^}]*)\}/)![1]))
    expect(darkOnly.filter(k => !(k in PAPER))).toEqual([])
    expect(darkOnly.length).toBeGreaterThan(20)
  })
  it('no colour literal lives outside the palette blocks and the token section of index.css', () => {
    const body = BASE.replace(/:root[^{]*\{[^}]*\}/g, '')
    expect(body.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/g) ?? []).toEqual([])
    expect(APP_CSS.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(\s*\d/g) ?? []).toEqual([])
  })
})

describe('theme choice', () => {
  it('a stored choice wins, otherwise the paper script, whatever the display preference', () => {
    expect(resolveTheme('paper', false)).toBe('paper')
    expect(resolveTheme('dark', true)).toBe('dark')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme(null, true)).toBe('paper')
    expect(resolveTheme(null, false)).toBe('paper')
    expect(resolveTheme('neon', false)).toBe('paper')
  })
  it('the footer carries the toggle and main applies the theme before the first render', () => {
    expect(read('../App.tsx')).toContain('<ThemeToggle />')
    expect(read('../main.tsx')).toMatch(/applyTheme\(currentTheme\(\)\)/)
  })
})

describe('defect fixes', () => {
  it('programmatic focus on main shows no ring, controls keep theirs', () => {
    expect(BASE).toMatch(/main\[tabindex='-1'\]:focus-visible,\s*main\[tabindex='-1'\]:focus \{ outline: none; box-shadow: none; \}/)
    expect(BASE).toContain(':focus-visible { outline: 2px solid transparent')
  })
  it('the why-the-cloud line belongs to the viva route only', () => {
    expect(read('./RoutingBar.tsx')).toMatch(/route === 'viva' && <p className="why"/)
  })
  it('the sticky bar needs a tall screen as well as a wide one, and below that it flows with the page', () => {
    expect(APP_CSS).toMatch(/@media \(min-width: 1024px\) and \(min-height: 820px\) \{\s*\.bar \{ position: sticky/)
  })
  it('motion is opacity and transform only, and only under no-preference', () => {
    expect(BASE).toMatch(/@media \(prefers-reduced-motion: no-preference\) \{[^}]*animation: settle/)
    expect(BASE).toMatch(/@keyframes rise \{ from \{ opacity: 0; transform: translateY\(6px\); \} to \{ opacity: 1; transform: none; \} \}/)
    expect(APP_CSS).toMatch(/prefers-reduced-motion: no-preference\) \{ \.closing/)
  })
  it('the controls keep a 44px touch target', () => {
    expect(BASE).toMatch(/--touch: 2\.75rem/)
    expect(BASE).toMatch(/button \{\s*min-height: var\(--touch\)/)
  })
})

describe('closing card', () => {
  const closing = read('./Closing.tsx')
  it('says the closing line with the rule as the smaller line, and has a Back link', () => {
    expect(closing).toContain('A mark needs two checkers to agree.')
    expect(closing).toMatch(/<h1[^>]*>A mark needs two checkers to agree\.<\/h1>\s*<p className="closing-rule">No quote, no mark\.<\/p>/)
    expect(closing).toContain('href="#/"')
  })
  it('is routed at #/close, linked from Home, and shown without the bar or footer', () => {
    const app = read('../App.tsx')
    expect(app).toContain("route === 'close'")
    expect(app).toContain('<Closing />')
    expect(app).toMatch(/\{!presenting && <RoutingBar/)
    expect(app).toMatch(/\{!presenting && <Footer/)
    expect(read('./Home.tsx')).toContain('href="#/close"')
  })
  it('the display line is large serif and the rule is smaller', () => {
    expect(APP_CSS).toMatch(/\.closing h1 \{[^}]*font-family: var\(--font-display\)[^}]*clamp\(2\.25rem/)
    expect(APP_CSS).toMatch(/\.closing-rule \{[^}]*font-size: var\(--fs-lg\)/)
  })
})
