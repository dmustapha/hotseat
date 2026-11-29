// Replays the 66-pair calibration dataset through the code layer alone (anchors, with and without the
// direction guard) to prove the guard only ever removes unearned code credit and never a true one.
import { describe, expect, it } from 'vitest'
import { anchorsMatch } from '../domain/anchors'
import { directionConflict } from '../domain/direction'
import type { RubricPoint } from '../domain/types'
import { seedRubric } from '../seed/upper-gi-bleed'
import dataset from './dataset.json'

const answers = (dataset.answers as [string, string, string[]][]).map(([label, text, truth]) => ({ label, text, truth }))
const rubric = seedRubric()
// P6 as it was before the forge action-verb rule: one group, drug names only.
const LEGACY_P6 = { terms: ['warfarin', 'anticoag*', 'nsaid*', 'aspirin', 'clopidogrel', 'antiplatelet*', 'vitamin k', 'pcc', 'reverse*'] }
const legacyPoints: RubricPoint[] = rubric.points.map(p => (p.id === 'P6' ? { ...p, groups: [LEGACY_P6] } : p))

interface Tally {
  fakes: number
  missed: number
  pairs: number
}

function replay(points: RubricPoint[], yes: (p: RubricPoint, text: string) => boolean): Tally {
  const t: Tally = { fakes: 0, missed: 0, pairs: 0 }
  answers.forEach(a =>
    points.forEach(p => {
      const truth = a.truth.includes(p.id)
      const credited = yes(p, a.text)
      t.pairs++
      if (credited && !truth) t.fakes++
      if (!credited && truth) t.missed++
    }),
  )
  return t
}

describe('direction guard against the 66-pair calibration dataset', () => {
  const before = replay(legacyPoints, anchorsMatch)
  const guardOnly = replay(legacyPoints, (p, text) => anchorsMatch(p, text) && directionConflict(p, text) === null)
  const now = replay(rubric.points, (p, text) => anchorsMatch(p, text) && directionConflict(p, text) === null)

  it('replays all 66 pairs', () => expect(before.pairs).toBe(66))
  it('the guard alone credits no more fakes and misses no more true points than anchors alone', () => {
    expect(guardOnly.fakes).toBeLessThanOrEqual(before.fakes)
    expect(guardOnly.missed).toBeLessThanOrEqual(before.missed)
  })
  it('anchors plus the forge verb group plus the guard are no worse than the old code layer', () => {
    expect(now.fakes).toBeLessThanOrEqual(before.fakes)
    expect(now.missed).toBeLessThanOrEqual(before.missed)
  })
  it('the guard removes the known dangerous fakes: "Give aspirin" (wrong) and "not give a PPI" (negation)', () => {
    const wrong = answers.find(a => a.label === 'wrong')!.text
    const negation = answers.find(a => a.label === 'negation')!.text
    const p = (id: string) => legacyPoints.find(x => x.id === id)!
    expect(anchorsMatch(p('P6'), wrong)).toBe(true)
    expect(directionConflict(p('P6'), wrong)).not.toBeNull()
    expect(anchorsMatch(p('P3'), negation)).toBe(true)
    expect(directionConflict(p('P3'), negation)).not.toBeNull()
    expect(guardOnly.fakes).toBeLessThan(before.fakes)
  })
})
