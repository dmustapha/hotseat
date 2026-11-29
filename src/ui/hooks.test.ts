// Only the pure `go` helper is testable in the node test environment; useApp and useRoute are React hooks and are
// exercised in the browser (build check plus the DAMI-ASSIST page checks). The store is mocked to avoid the Firebase client.
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('../store/session-store', () => ({ store: { subscribe: () => () => undefined, get: () => ({}) } }))

import { go } from './hooks'

afterEach(() => vi.unstubAllGlobals())

describe('hash routing helper', () => {
  it('go sets a hash route with the #/ prefix', () => {
    const location = { hash: '' }
    vi.stubGlobal('window', { location })
    go('smoke')
    expect(location.hash).toBe('#/smoke')
  })
  it('go keeps a nested route intact', () => {
    const location = { hash: '' }
    vi.stubGlobal('window', { location })
    go('viva/2')
    expect(location.hash).toBe('#/viva/2')
  })
})
