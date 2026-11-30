// File: src/ui/ReturnedScript.tsx
// The report as a returned exam paper: the mark circled in red pen, then what the examiner noticed, each with the line of your own notes it rests on.
import { dueQueue } from '../domain/ledger'
import { score } from '../domain/viva'
import type { VivaState } from '../domain/types'
import { actions } from '../store/session-store'
import { ReportOrigin } from './Drawer'
import { useApp } from './hooks'
import { useToday } from './useToday'

export default function ReturnedScript({ viva }: { viva: VivaState }) {
  const app = useApp()
  const today = useToday()
  const s = score(viva)
  const r = app.report
  const due = app.rubric ? dueQueue(app.ledger, app.rubric.id, today).length : 0
  return (
    <section className="returned" aria-labelledby="returned-title">
      <p className="eyebrow">Returned script</p>
      <h2 id="returned-title" className="sr-only">Your mark and the examiner's report</h2>
      <div className="mark-big">
        <span className="mark-fig">{s.earned.toFixed(1)}</span>
        <svg className="circle" viewBox="0 0 300 160" aria-hidden="true" preserveAspectRatio="none"><path pathLength="1" d="M150 10 C 60 8 8 44 12 84 C 16 128 90 152 160 150 C 242 148 292 112 288 70 C 284 30 220 6 138 12" /></svg>
        <span className="mark-of">of {s.possible}</span>
        {r && <span className="mark-sign" aria-hidden="true">Examiner</span>}
      </div>
      <div className="returned-body">
        {r ? (
          <>
            <p className="returned-summary">{r.summary} <ReportOrigin origin={r.origin} /></p>
            <ul className="notices">
              {r.items.map((it, i) => (
                <li key={i}><strong>{it.kind}</strong><span>{it.text}</span><blockquote>Your notes: "{it.noteLine}"</blockquote></li>
              ))}
            </ul>
            {r.dropped > 0 && <small>{r.dropped} uncited sentence{r.dropped === 1 ? ' was' : 's were'} dropped.</small>}
          </>
        ) : (
          <p className="returned-summary">{app.busy === 'report' ? 'Your report is being written.' : 'No report was kept for this session (the page was reloaded). Run the viva again to get one.'}</p>
        )}
        <div className="cta">
          {due > 0 ? (
            <>
              <button className="primary" onClick={() => actions.startSession(true)}>Start tomorrow's queue</button>
              <span className="help">{due} point{due === 1 ? '' : 's'} due today.</span>
            </>
          ) : (
            <button className="primary" onClick={() => actions.startSession()}>Run the viva again</button>
          )}
        </div>
      </div>
    </section>
  )
}
