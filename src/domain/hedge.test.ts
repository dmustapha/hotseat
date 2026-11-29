// File: src/domain/hedge.test.ts
import { describe, expect, it } from 'vitest'
import { isHedged } from './hedge'

describe('hedge', () => {
  it('flags hedges by code', () => {
    expect(isHedged('I think probably seven')).toBe(true)
    expect(isHedged('Maybe at seven')).toBe(true)
  })
  it('does not flag a committed answer or a word that merely contains a hedge', () => {
    expect(isHedged('Transfuse at seven')).toBe(false)
    expect(isHedged('The kind regards of the registrar')).toBe(false)
  })
})
