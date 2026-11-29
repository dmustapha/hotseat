// Server render only (no DOM in this project's test setup): proves each run has its own polite live region
// mounted next to its button. The text updates are state in the page and are a browser check (UI-COVERAGE.md).
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../ai/marker', () => ({ markOnePoint: vi.fn() }))
vi.mock('../ai/adjudicator', () => ({ adjudicateAnswer: vi.fn() }))
vi.mock('../ai/device', () => ({ deviceAvailability: vi.fn() }))

import CalibrationPage from './CalibrationPage'

describe('calibration progress status lines', () => {
  const html = renderToString(createElement(CalibrationPage))
  it('mounts one polite status region per run, directly after its button', () => {
    expect(html.match(/<p class="progress" role="status" aria-live="polite">/g)).toHaveLength(2)
    expect(html).toMatch(/Run the 66 checks on this machine<\/button><p class="progress"/)
    expect(html).toMatch(/Run the adjudicator spike<\/button><p class="progress"/)
  })
})
