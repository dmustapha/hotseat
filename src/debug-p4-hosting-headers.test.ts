/// <reference types="node" />
// Debug Phase 4 (config audit): the hosted app must refuse to be framed and must scope powerful features to
// itself (the microphone is used by the spoken viva on this origin only). Live response headers are checked by
// wire after the next deploy; this guards the committed config.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

interface Header { key: string; value: string }
const config = JSON.parse(readFileSync(new URL('../firebase.json', import.meta.url), 'utf8')) as {
  hosting: { headers: Array<{ source: string; headers: Header[] }> }
}
const all = config.hosting.headers.find(h => h.source === '**')?.headers ?? []
const value = (key: string): string | undefined => all.find(h => h.key.toLowerCase() === key.toLowerCase())?.value

describe('debug p4: hosting security headers', () => {
  it('keeps nosniff and a strict referrer policy', () => {
    expect(value('X-Content-Type-Options')).toBe('nosniff')
    expect(value('Referrer-Policy')).toBe('strict-origin-when-cross-origin')
  })
  it('refuses to be framed (clickjacking)', () => {
    expect(value('X-Frame-Options')).toBe('DENY')
    expect(value('Content-Security-Policy')).toBe("frame-ancestors 'none'")
  })
  it('allows the microphone on its own origin only and turns off features it never uses', () => {
    const policy = value('Permissions-Policy') ?? ''
    expect(policy).toContain('microphone=(self)')
    expect(policy).toContain('camera=()')
  })
  it('the CSP restricts framing only, so it cannot block reCAPTCHA, gstatic or Firebase AI Logic scripts', () => {
    expect(value('Content-Security-Policy')).not.toMatch(/script-src|default-src|connect-src/)
  })
})
