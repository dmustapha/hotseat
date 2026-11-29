// File: src/ui/CalibrationPage.tsx
import { useState } from 'react'
import { summariseRuns } from '../domain/calibration'
import type { CalibrationSummary } from '../domain/calibration'
import { seedRubric } from '../seed/upper-gi-bleed'
import { buildExport, runAdjudicatorSpike, runCalibration } from '../calibration/run'
import type { CalibrationRun, SavedRun, SpikeResult } from '../calibration/run'
import saved from '../calibration/saved-run.json'

const LABEL = 'One rubric, 66 checks, one run, non-deterministic.'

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
    <table className="cal">
      <caption>{title}</caption>
      <thead>
        <tr><th>Voter</th><th>Unearned marks</th><th>Correct points missed</th></tr>
      </thead>
      <tbody>
        <tr><td>Keyword code alone</td><td>{s.code.unearned}</td><td>{s.code.missed}</td></tr>
        <tr><td>{nano}</td><td>{s.nano.unearned}</td><td>{s.nano.missed}</td></tr>
        <tr><td>Hot Seat (both agree)</td><td>{s.pipeline.unearned}</td><td>{s.pipeline.missed}</td></tr>
      </tbody>
      <tfoot>
        <tr><td colSpan={3}>The two voters disagreed on {s.disagreements} of {s.checks} checks ({s.disagreementPct}%); only those go to the cloud. Unearned marks where both agreed: {s.agreedUnearned}.</td></tr>
      </tfoot>
    </table>
  )
}

export default function CalibrationPage() {
  const [runs, setRuns] = useState<CalibrationRun[]>([])
  const [count, setCount] = useState(1)
  const [progress, setProgress] = useState({ checks: '', spike: '' })
  const [busy, setBusy] = useState(false)
  const [spike, setSpike] = useState<SpikeResult | null>(null)
  const savedRun = (saved as SavedRun).run

  const rerun = async () => {
    setBusy(true)
    setProgress(p => ({ ...p, checks: `run 1 of ${count}, starting` }))
    try {
      for (let i = 0; i < count; i++) {
        const r = await runCalibration(seedRubric(), (d, t) => setProgress(p => ({ ...p, checks: `run ${i + 1} of ${count}, ${d} of ${t} checks` })))
        setRuns(prev => [...prev, r])
      }
    } finally {
      setBusy(false)
      setProgress(p => ({ ...p, checks: '' }))
    }
  }

  const runSpike = async () => {
    setBusy(true)
    setProgress(p => ({ ...p, spike: 'adjudicator starting' }))
    try {
      setSpike(await runAdjudicatorSpike(seedRubric(), (d, t) => setProgress(p => ({ ...p, spike: `adjudicator ${d} of ${t}` }))))
    } finally {
      setBusy(false)
      setProgress(p => ({ ...p, spike: '' }))
    }
  }

  const summaries = runs.map(r => r.summary)
  const range = summariseRuns(summaries)
  const last = summaries[summaries.length - 1]
  const onDevice = runs.length > 0 && runs.every(r => r.ranOn === 'on_device')
  return (
    <section>
      <h1>Judge it yourself</h1>
      <p className="label">{LABEL} Measured on a hand-authored rubric by the builder. Not an accuracy claim.</p>
      <label>Repeat <input type="number" min={1} max={20} value={count} onChange={e => setCount(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} /> times</label>
      <button disabled={busy} onClick={rerun}>{progress.checks ? 'Running the checks' : 'Run the 66 checks on this machine'}</button>
      <Progress text={progress.checks} />
      {runs.length > 0 && <p>Runs so far: {runs.length}, answered from <span className={`chip ${runs[runs.length - 1].ranOn}`}>{runs[runs.length - 1].ranOn}</span>.</p>}
      {last && <Table s={last} title="Your latest run" nano={onDevice ? 'Gemini Nano alone' : 'Cloud model alone (no Nano here, not a Nano measurement)'} />}
      {range && range.runs > 1 && (
        <p>Across {range.runs} runs: pipeline unearned {range.pipelineUnearned.min} to {range.pipelineUnearned.max}, pipeline missed {range.pipelineMissed.min} to {range.pipelineMissed.max}, disagreements {range.disagreements.min} to {range.disagreements.max}.</p>
      )}
      <button disabled={!onDevice} onClick={() => download('saved-run.json', buildExport(runs, navigator.userAgent))}>Export this run (on-device runs only)</button>
      <h2>Tripwire T2: cloud adjudicator on the 66 pairs</h2>
      <button disabled={busy} onClick={runSpike}>{progress.spike ? 'Running the adjudicator spike' : 'Run the adjudicator spike'}</button>
      <Progress text={progress.spike} />
      {spike && (
        <>
          <p>{spike.pairs} pairs. Fakes credited: {spike.fakesCredited}. True points missed: {spike.trueMissed}. Upheld share: {spike.upheldShare}%.</p>
          <button onClick={() => download(`t2-adjudicator-${spike.at.slice(0, 10)}.json`, spike)}>Export T2 evidence</button>
        </>
      )}
      {savedRun ? (
        <>
          <h2>Saved run from the builder's machine</h2>
          <p>Saved {savedRun.savedAt} on {savedRun.chrome} using {savedRun.model}. {savedRun.label}</p>
          {savedRun.summaries.map((s, i) => <Table key={i} s={s} title={`Saved run ${i + 1}`} />)}
        </>
      ) : (
        <p>No saved run is included in this build yet.</p>
      )}
    </section>
  )
}
