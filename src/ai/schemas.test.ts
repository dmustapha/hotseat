import { describe, expect, it } from 'vitest'
import { appealSchema, batchVerdictSchema, forgeSchema, reportSchema, verdictSchema } from './schemas'

const json = (s: object) => (s as { toJSON(): unknown }).toJSON() as { properties: Record<string, { enum?: string[]; items?: unknown }>; required: string[] }

describe('schemas', () => {
  it('forge requires a topic and a points array whose items carry the receipt fields', () => {
    const s = json(forgeSchema)
    expect(s.required).toEqual(['topic', 'points'])
    const item = (s.properties.points.items as { properties: Record<string, unknown> }).properties
    expect(Object.keys(item).sort()).toEqual(['ask', 'cue', 'groups', 'noteLine', 'text'])
  })
  it('verdict and batch verdict share the three polarity values', () => {
    expect(json(verdictSchema).properties.polarity.enum).toEqual(['affirms', 'negates', 'absent'])
    const row = (json(batchVerdictSchema).properties.verdicts.items as { properties: Record<string, { enum?: string[] }> }).properties
    expect(row.polarity.enum).toEqual(['affirms', 'negates', 'absent'])
    expect(row.pointId).toBeDefined()
  })
  it('appeal verdict is only upheld or denied (edge: no third value)', () => {
    expect(json(appealSchema).properties.verdict.enum).toEqual(['upheld', 'denied'])
  })
  it('report items are strength or weakness and always name a pointId', () => {
    const item = (json(reportSchema).properties.items.items as { properties: Record<string, { enum?: string[] }> }).properties
    expect(item.kind.enum).toEqual(['strength', 'weakness'])
    expect(item.pointId).toBeDefined()
  })
})
