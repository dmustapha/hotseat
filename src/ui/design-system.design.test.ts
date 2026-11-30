// Emitted by design_forge (formalize): the formalized design system must agree with the code that ships.
// DESIGN_SYSTEM.md and brand.json are contracts; these tests fail when either drifts from src/index.css.
/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (p: string): string => readFileSync(p, 'utf8')
const css = read('src/index.css')
const doc = read('DESIGN_SYSTEM.md')
const brand = JSON.parse(read('brand.json')) as {
  accent: string
  brandColor: string
  accentText: string
  signatureObject: { name: string; thesis: string; perSurface: { landing: string; console: string } }
  invariantPhrase: string
  statusLegend: Array<{ color: string; token: string; meaning: string }>
  radii: Record<string, number>
  shadowPhilosophy: string
  logoPath: string
}
const paperBlock = css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='dark']"))
const hex = (s: string): string => s.toLowerCase()

describe('brand.json is extracted from the shipped palette', () => {
  it('the accent fill and the accent text colour are the paper palette values', () => {
    expect(hex(paperBlock)).toContain(`--pen-fill: ${hex(brand.accent)}`)
    expect(hex(paperBlock)).toContain(`--pen: ${hex(brand.accentText)}`)
    expect(brand.brandColor).toBe(brand.accent)
  })
  it('every status legend colour is a colour the paper palette really defines', () => {
    for (const row of brand.statusLegend) expect(hex(paperBlock)).toContain(hex(row.color))
  })
  it('the radius scale in brand.json equals the radius tokens in the CSS', () => {
    for (const [name, px] of Object.entries(brand.radii)) {
      if (name === 'full') expect(css).toContain(`--radius-full: ${px}px`)
      else expect(css).toContain(`--radius-${name}: ${px}px`)
    }
  })
  it('declares one named shadow philosophy and the CSS implements it as an elevation ladder', () => {
    expect(brand.shadowPhilosophy).toBe('soft-elevation')
    expect(css).toContain('--elev-1:')
    expect(css).toContain('--elev-2:')
  })
})

describe('DESIGN_SYSTEM.md carries the required contract', () => {
  it('has Identity, Tokens, Status Legend, Craft, Primitives and Motion sections', () => {
    for (const h of ['## Identity', '## Tokens', '## Status Legend', '## Craft', '## Primitives', '## Motion']) expect(doc).toContain(h)
  })
  it('states the invariant phrase and the authored signature, and brand.json agrees', () => {
    expect(doc).toContain(brand.invariantPhrase)
    expect(doc.toLowerCase()).toContain('red-pen receipt')
    expect(brand.signatureObject.name).toBe('Red-pen receipt')
    expect(brand.signatureObject.thesis.length).toBeGreaterThan(40)
    expect(brand.signatureObject.perSurface.landing).not.toBe(brand.signatureObject.perSurface.console)
  })
  it('lists every paper palette hex of the key tokens', () => {
    for (const t of ['#ece3ce', '#fbf7ec', '#231c13', '#a8321b', '#b83a22', '#1a5e26', '#184a8c']) expect(hex(doc)).toContain(t)
  })
  it('ships a ready-to-paste block and a do and do-not list', () => {
    expect(doc).toContain('Ready-to-paste')
    expect(doc).toContain('### Do and do not')
  })
})

describe('the brand mark files exist', () => {
  it('logoPath and the icon set are present and non-trivial', () => {
    for (const f of [brand.logoPath, 'public/favicon.svg', 'public/favicon.ico', 'public/apple-touch-icon.png', 'public/og-image.png', 'public/logo.png']) {
      expect(readFileSync(f).length, f).toBeGreaterThan(200)
    }
  })
})
