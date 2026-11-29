// File: src/domain/receipts.test.ts
import { describe, expect, it } from 'vitest'
import { groupsWithReceipt, lineInNotes } from './receipts'

const notes = 'Start a proton pump inhibitor.\nTransfuse when haemoglobin falls below 7 g/dL.'

describe('receipts', () => {
  it('accepts a verbatim note line and rejects an invented one', () => {
    expect(lineInNotes('Transfuse when haemoglobin falls below 7 g/dL.', notes)).toBe(true)
    expect(lineInNotes('Always give two units of blood', notes)).toBe(false)
  })
  it('keeps only groups with a term in the note line', () => {
    const groups = groupsWithReceipt([{ terms: ['transfus*'] }, { terms: ['zebra'] }, { terms: ['  ', '*'] }], 'Transfuse at 7')
    expect(groups).toEqual([{ terms: ['transfus*'] }])
  })
})
