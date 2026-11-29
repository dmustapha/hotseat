import { describe, expect, it } from 'vitest'
import { groupsWithReceipt, lineInNotes } from './receipts'

describe('receipts edges', () => {
  it('rejects a note line shorter than the minimum even when it is in the notes', () => {
    expect(lineInNotes('Hb', 'Hb under 7')).toBe(false)
  })
  it('matches a note line regardless of case and punctuation', () => {
    expect(lineInNotes('transfuse, if Hb under 7!', 'Notes: Transfuse if Hb under 7.')).toBe(true)
  })
  it('drops empty terms and groups left with none', () => {
    const kept = groupsWithReceipt([{ terms: ['  ', '*'] }, { terms: ['transfus*', ''] }], 'Transfuse if Hb under 7')
    expect(kept).toEqual([{ terms: ['transfus*'] }])
  })
  it('returns no groups when none occurs in the note line', () => {
    expect(groupsWithReceipt([{ terms: ['aspirin'] }], 'Transfuse if Hb under 7')).toEqual([])
  })
})
