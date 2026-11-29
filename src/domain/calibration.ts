// File: src/domain/calibration.ts
import type { CheckResult } from './types'

export interface VoterTally {
  unearned: number
  missed: number
}
export interface CalibrationSummary {
  checks: number
  truePoints: number
  code: VoterTally
  nano: VoterTally
  pipeline: VoterTally
  disagreements: number
  disagreementPct: number
  agreedUnearned: number
}

const tally = (rows: CheckResult[], yes: (r: CheckResult) => boolean): VoterTally => ({
  unearned: rows.filter(r => yes(r) && !r.truth).length,
  missed: rows.filter(r => !yes(r) && r.truth).length,
})

export function summariseChecks(rows: CheckResult[]): CalibrationSummary {
  const disagreements = rows.filter(r => r.codeYes !== r.nanoVerified).length
  return {
    checks: rows.length,
    truePoints: rows.filter(r => r.truth).length,
    code: tally(rows, r => r.codeYes),
    nano: tally(rows, r => r.nanoYes),
    pipeline: tally(rows, r => r.outcome === 'full'),
    disagreements,
    disagreementPct: rows.length === 0 ? 0 : Math.round((disagreements / rows.length) * 1000) / 10,
    agreedUnearned: rows.filter(r => r.codeYes && r.nanoVerified && !r.truth).length,
  }
}

export interface Range {
  min: number
  max: number
}
export interface RunRange {
  runs: number
  codeUnearned: Range
  nanoMissed: Range
  pipelineUnearned: Range
  pipelineMissed: Range
  disagreements: Range
}

const range = (xs: number[]): Range => ({ min: Math.min(...xs), max: Math.max(...xs) })

/** Ranges across repeated runs (the model is non-deterministic). */
export function summariseRuns(runs: CalibrationSummary[]): RunRange | null {
  if (runs.length === 0) return null
  return {
    runs: runs.length,
    codeUnearned: range(runs.map(r => r.code.unearned)),
    nanoMissed: range(runs.map(r => r.nano.missed)),
    pipelineUnearned: range(runs.map(r => r.pipeline.unearned)),
    pipelineMissed: range(runs.map(r => r.pipeline.missed)),
    disagreements: range(runs.map(r => r.disagreements)),
  }
}
