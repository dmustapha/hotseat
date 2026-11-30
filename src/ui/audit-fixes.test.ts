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
