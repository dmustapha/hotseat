// File: src/calibration/run.ts
import { anchorsMatch } from '../domain/anchors'
import { summariseChecks } from '../domain/calibration'
import type { CalibrationSummary } from '../domain/calibration'
import { directionConflict } from '../domain/direction'
import { NO_VOTE, checkVerdict, decideForPoint } from '../domain/marking'
import { quoteInText } from '../domain/text'
import type { AppealVerdict, CheckResult, Mode, Rubric } from '../domain/types'
import { adjudicateAnswer } from '../ai/adjudicator'
import { deviceAvailability } from '../ai/device'
import { markOnePoint } from '../ai/marker'
import dataset from './dataset.json'

export interface CalAnswer {
  label: string
  text: string
  truth: string[]
}

export const ANSWERS: CalAnswer[] = (dataset.answers as [string, string, string[]][]).map(([label, text, truth]) => ({ label, text, truth }))

/** Export format of a saved run: one rows array per repeated run, with its summary at the same index. */
export interface SavedRun {
  run: null | {
    savedAt: string
    chrome: string
    model: string
    ranOn: 'on_device' | 'in_cloud'
    label: string
    summaries: CalibrationSummary[]
    rows: CheckResult[][]
  }
}

export interface CalibrationRun {
  rows: CheckResult[]
  summary: CalibrationSummary
  ranOn: 'on_device' | 'in_cloud'
  /** Model calls that failed (rate limit, timeout, bad JSON). A run with any failure is not a measurement. */
  errors?: number
}

/** Run all 66 checks once. */
export async function runCalibration(rubric: Rubric, onProgress: (done: number, total: number) => void): Promise<CalibrationRun> {
  const ready = (await deviceAvailability()) === 'available'
  const mode: Mode = ready ? 'only_on_device' : 'only_in_cloud'
  const rows: CheckResult[] = []
  let errors = 0
  const total = ANSWERS.length * rubric.points.length
  for (const a of ANSWERS) {
    for (const point of rubric.points) {
      const g = await markOnePoint(point, a.text, mode)
      if (g.verdict === null) errors += 1
      const verdict = g.verdict ?? NO_VOTE
      const codeYes = anchorsMatch(point, a.text) && directionConflict(point, a.text) === null
      rows.push({
        answerLabel: a.label,
        pointId: point.id,
        truth: a.truth.includes(point.id),
        codeYes,
        nanoYes: verdict.credited,
        nanoVerified: checkVerdict(verdict, a.text).verified,
        outcome: decideForPoint(point, anchorsMatch(point, a.text), verdict, a.text).outcome,
      })
      onProgress(rows.length, total)
    }
  }
  return { rows, summary: summariseChecks(rows), ranOn: ready ? 'on_device' : 'in_cloud', errors }
}

export function buildExport(runs: CalibrationRun[], chrome: string): SavedRun {
  const ranOn = runs.every(r => r.ranOn === 'on_device') ? 'on_device' : 'in_cloud'
  return {
    run: {
      savedAt: new Date().toISOString(),
      chrome,
      model: ranOn === 'on_device' ? 'Gemini Nano via Chrome Prompt API (Firebase AI Logic ONLY_ON_DEVICE)' : 'cloud (no Nano on this machine)',
      ranOn,
      label: 'One rubric, 66 checks, one run per entry, non-deterministic.',
      summaries: runs.map(r => r.summary),
      rows: runs.map(r => r.rows),
    },
  }
}

export interface SpikeRow {
  answerLabel: string
  pointId: string
  truth: boolean
  anchorsHit: boolean
  verdict: AppealVerdict | null
  credited: boolean
}

export interface SpikeResult {
  at: string
  pairs: number
  rows: SpikeRow[]
  fakesCredited: number
  trueMissed: number
  upheldShare: number
  /** Adjudicator calls that failed: a failed call is not a denial, so a spike with failures is not a measurement. */
  errors: number
}

/** Tripwire T2: the cloud adjudicator over all 66 (answer, point) pairs. credited means upheld AND verified in code. */
export async function runAdjudicatorSpike(rubric: Rubric, onProgress: (done: number, total: number) => void): Promise<SpikeResult> {
  const rows: SpikeRow[] = []
  const total = ANSWERS.length * rubric.points.length
  for (const a of ANSWERS) {
    for (const point of rubric.points) {
      let verdict: AppealVerdict | null = null
      try {
        verdict = (await adjudicateAnswer(point, a.text)).verdict
      } catch {
        verdict = null
      }
      const credited = verdict !== null && verdict.verdict === 'upheld' && verdict.polarity === 'affirms' && quoteInText(verdict.quote, a.text)
      rows.push({ answerLabel: a.label, pointId: point.id, truth: a.truth.includes(point.id), anchorsHit: anchorsMatch(point, a.text), verdict, credited })
      onProgress(rows.length, total)
    }
  }
  const upheld = rows.filter(r => r.credited).length
  return {
    at: new Date().toISOString(),
    pairs: rows.length,
    rows,
    fakesCredited: rows.filter(r => r.credited && !r.truth).length,
    trueMissed: rows.filter(r => !r.credited && r.truth).length,
    upheldShare: rows.length === 0 ? 0 : Math.round((upheld / rows.length) * 1000) / 10,
    errors: rows.filter(r => r.verdict === null).length,
  }
}
