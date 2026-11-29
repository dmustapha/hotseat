// File: src/seed/upper-gi-bleed.test.ts
import { describe, expect, it } from 'vitest'
import { anchorsMatch } from '../domain/anchors'
import { seedRubric } from './upper-gi-bleed'

describe('seed topic', () => {
  const r = seedRubric()
  it('has six receipted points labelled draft with ids P1 to P6', () => {
    expect(r.points.map(p => p.id)).toEqual(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'])
    expect(r.draft).toBe(true)
  })
  it('credits the full answer from the calibration dataset by keyword code', () => {
    const full = 'First I would resuscitate, get two large-bore IV cannulae, give crystalloid. I would transfuse if the haemoglobin drops below 7. Start a high-dose IV PPI like pantoprazole. Risk stratify with the Glasgow-Blatchford score. Arrange urgent endoscopy within 24 hours. And ask about warfarin or NSAIDs and hold them.'
    expect(r.points.every(p => anchorsMatch(p, full))).toBe(true)
  })
  it('keeps a wrong threshold from matching the transfusion anchors', () => {
    expect(anchorsMatch(r.points[1], 'Restrictive transfusion strategy, threshold of 9 g per dL.')).toBe(false)
  })
})
