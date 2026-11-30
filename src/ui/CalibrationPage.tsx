// File: src/ui/CalibrationPage.tsx
import { useEffect, useState } from 'react'
import { summariseRuns } from '../domain/calibration'
import type { CalibrationSummary } from '../domain/calibration'
import { seedRubric } from '../seed/upper-gi-bleed'
import { buildExport, runAdjudicatorSpike, runCalibration } from '../calibration/run'
import type { CalibrationRun, SavedRun, SpikeResult } from '../calibration/run'
import saved from '../calibration/saved-run.json'
import { deviceAvailability } from '../ai/device'
import { browserLabel, calibrationCostNote, dateLabel } from './labels'

const LABEL = 'One rubric, 66 checks, one run, non-deterministic.'

const span = (xs: number[]): string => {
  const lo = Math.min(...xs)
  const hi = Math.max(...xs)
  return lo === hi ? `${lo}` : `${lo} to ${hi}`
}

/** One table for many saved runs: each cell is the range seen across them, read from the run file. */
function RangeTable({ runs }: { runs: CalibrationSummary[] }) {
  const cell = (f: (s: CalibrationSummary) => number): string => span(runs.map(f))
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Range across all saved runs">
    <table className="cal">
      <caption>Across all {runs.length} saved runs (each cell is the lowest to highest count seen)</caption>
      <thead>
        <tr><th>Checker</th><th>Unearned marks</th><th>Correct points missed</th></tr>
      </thead>
      <tbody>
        <tr><td>Keyword code alone</td><td>{cell(s => s.code.unearned)}</td><td>{cell(s => s.code.missed)}</td></tr>
        <tr><td>Gemini Nano alone</td><td>{cell(s => s.nano.unearned)}</td><td>{cell(s => s.nano.missed)}</td></tr>
        <tr><td>Hot Seat (both agree)</td><td>{cell(s => s.pipeline.unearned)}</td><td>{cell(s => s.pipeline.missed)}</td></tr>
      </tbody>
      <tfoot>
        <tr><td colSpan={3}>The two checkers disagreed on {cell(s => s.disagreements)} of {runs[0].checks} checks per run; only those go to the cloud.</td></tr>
      </tfoot>
    </table>
    </div>
  )
}

function download(name: string, data: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** A visible, polite status line beside the work that is running. The region stays mounted so screen readers hear changes. */
function Progress({ text }: { text: string }) {
  return <p className="progress" role="status" aria-live="polite">{text}</p>
}

function Table({ s, title, nano = 'Gemini Nano alone' }: { s: CalibrationSummary; title: string; nano?: string }) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={title}>
    <table className="cal">
      <caption>{title}</caption>
      <thead>
        <tr><th>Checker</th><th>Unearned marks</th><th>Correct points missed</th></tr>
      </thead>
      <tbody>
        <tr><td>Keyword code alone</td><td>{s.code.unearned}</td><td>{s.code.missed}</td></tr>
        <tr><td>{nano}</td><td>{s.nano.unearned}</td><td>{s.nano.missed}</td></tr>
        <tr><td>Hot Seat (both agree)</td><td>{s.pipeline.unearned}</td><td>{s.pipeline.missed}</td></tr>
      </tbody>
      <tfoot>
        <tr><td colSpan={3}>The two checkers disagreed on {s.disagreements} of {s.checks} checks ({s.disagreementPct}%); only those go to the cloud. Unearned marks where both agreed: {s.agreedUnearned}.</td></tr>
      </tfoot>
    </table>
    </div>
  )
}

export default function CalibrationPage() {
  const [nano, setNano] = useState<string | null>(null)
  useEffect(() => {
    void deviceAvailability().then(setNano)
  }, [])
  const costNote = nano === null ? null : calibrationCostNote(nano, true)
  const [runs, setRuns] = useState<CalibrationRun[]>([])
  const [count, setCount] = useState(1)
  const [progress, setProgress] = useState({ checks: '', spike: '' })
  const [busy, setBusy] = useState(false)
  const [spike, setSpike] = useState<SpikeResult | null>(null)
  const savedRun = (saved as SavedRun).run

  const [failure, setFailure] = useState('')
  const rerun = async () => {
    setBusy(true)
    setFailure('')
    setProgress(p => ({ ...p, checks: `run 1 of ${count}, starting` }))
    try {
      for (let i = 0; i < count; i++) {
        const r = await runCalibration(seedRubric(), (d, t) => setProgress(p => ({ ...p, checks: `run ${i + 1} of ${count}, ${d} of ${t} checks` })))
        setRuns(prev => [...prev, r])
      }
    } catch (e) {
      setFailure(`The run stopped: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
      setProgress(p => ({ ...p, checks: '' }))
    }
  }

  const runSpike = async () => {
    setBusy(true)
    setProgress(p => ({ ...p, spike: 'adjudicator starting' }))
    setFailure('')
    try {
      setSpike(await runAdjudicatorSpike(seedRubric(), (d, t) => setProgress(p => ({ ...p, spike: `adjudicator ${d} of ${t}` }))))
    } catch (e) {
      setFailure(`The cloud check stopped: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
      setProgress(p => ({ ...p, spike: '' }))
    }
  }

  const summaries = runs.map(r => r.summary)
  const range = summariseRuns(summaries)
  const last = summaries[summaries.length - 1]
  const onDevice = runs.length > 0 && runs.every(r => r.ranOn === 'on_device')
  const failedCalls = runs.reduce((n, r) => n + (r.errors ?? 0), 0)
  return (
    <section className="page calibration">
      <h1>Judge it yourself</h1>
      {savedRun ? (
        <>
          <h2 className="saved-title">Saved run from the builder's laptop</h2>
          <p className="caveat">{browserLabel(savedRun.chrome)}, {dateLabel(savedRun.savedAt)}, Gemini Nano on the laptop. One rubric, 66 checks, {savedRun.summaries.length} runs, non-deterministic. Measured on a hand-authored rubric by the builder. Not an accuracy claim.</p>
          <p className="caveat">Saved before the last marking fixes of 30 Nov (spoken numbers, negation reach, privacy re-read). Run it here to measure the current build.</p>
          <RangeTable runs={savedRun.summaries} />
          <details>
            <summary>Each of the {savedRun.summaries.length} saved runs</summary>
            {savedRun.summaries.map((s, i) => <Table key={i} s={s} title={`Saved run ${i + 1} of ${savedRun.summaries.length}`} />)}
          </details>
        </>
      ) : (
        <p>No saved run is included in this build yet.</p>
      )}
      <h2>Run it here</h2>
      <p className="caveat">{LABEL} Your numbers can differ from the saved ones: the model is non-deterministic.</p>
      <label>Repeat <input type="number" min={1} max={20} value={count} onChange={e => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} /> times</label>
      <button className="primary" disabled={busy} onClick={rerun}>{progress.checks ? 'Running the checks' : 'Run the 66 checks on this machine'}</button>
      {costNote && <p className="help" role="status">{costNote}</p>}
      <Progress text={progress.checks} />
      {failure && <p role="alert">{failure}</p>}
      {failedCalls > 0 && <p role="alert">{failedCalls} model calls failed (rate limit, timeout or a bad reply), so these runs are not a measurement and cannot be exported.</p>}
      {runs.length > 0 && <p>Runs so far: {runs.length}, answered from <span className={`chip ${runs[runs.length - 1].ranOn}`}>{runs[runs.length - 1].ranOn}</span>.</p>}
      {last && <Table s={last} title="Your latest run" nano={onDevice ? 'Gemini Nano alone' : 'Cloud model alone (no Nano here, not a Nano measurement)'} />}
      {range && range.runs > 1 && (
        <p>Across {range.runs} runs: pipeline unearned {range.pipelineUnearned.min} to {range.pipelineUnearned.max}, pipeline missed {range.pipelineMissed.min} to {range.pipelineMissed.max}, disagreements {range.disagreements.min} to {range.disagreements.max}.</p>
      )}
      <button disabled={!onDevice || failedCalls > 0} onClick={() => download('saved-run.json', buildExport(runs, navigator.userAgent))}>Export this run (on-device runs only)</button>
      <details>
        <summary>Cloud appeal check (66 cloud calls, uses the free quota)</summary>
        <button disabled={busy} onClick={runSpike}>{progress.spike ? 'Running the adjudicator spike' : 'Run the adjudicator spike'}</button>
        <Progress text={progress.spike} />
        {spike && (
          <>
            <p>{spike.pairs} pairs. Fakes credited: {spike.fakesCredited}. True points missed: {spike.trueMissed}. Upheld share: {spike.upheldShare}%.{spike.errors > 0 ? ` ${spike.errors} calls failed, so this is not a measurement.` : ''}</p>
            <button onClick={() => download(`t2-adjudicator-${spike.at.slice(0, 10)}.json`, spike)}>Export T2 evidence</button>
          </>
        )}
      </details>
    </section>
  )
}
