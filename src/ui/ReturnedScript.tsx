// File: src/ui/ReturnedScript.tsx
// The report as a returned exam paper: the mark circled in red pen, then what the examiner noticed, each with the line of your own notes it rests on.
import { dueQueue } from '../domain/ledger'
import { pointById } from '../domain/viva'
import { score } from '../domain/viva'
import type { VivaState } from '../domain/types'
import { actions } from '../store/session-store'
import { ReportOrigin } from './Drawer'
import { useApp } from './hooks'
import { useToday } from './useToday'

const WHERE = { on_device: 'This laptop', in_cloud: 'The cloud' } as const
const RESULT: Record<string, string> = { credited: 'Credited', disputed: 'Disputed', open: 'Open', revealed: 'Revealed, 0', skipped: 'Not reached, 0' }

/** How every mark was decided: the point, the result, which path decided it, and the student's own words. Read straight from the marked state. */
function Receipts({ viva }: { viva: VivaState }) {
  const rows = viva.order.map(id => ({ id, p: viva.progress[id] }))
  const decided = rows.filter(r => r.p.source && (r.p.status === 'credited' || r.p.status === 'disputed'))
  const cloud = decided.filter(r => r.p.source === 'in_cloud').length
  const line = decided.length === 0 ? '' : cloud === 0 ? `Every mark here was decided on this laptop (${decided.length} of ${decided.length}). Nothing was sent to the cloud for marking.` : `${decided.length - cloud} of ${decided.length} marks were decided on this laptop and ${cloud} in the cloud.`
  return (
    <section className="receipts" aria-labelledby="receipts-title">
      <h3 id="receipts-title">How each mark was decided</h3>
      <ol>
        {rows.map(({ id, p }, i) => (
          <li key={id} className={p.status}>
            <span className="r-n" aria-hidden="true">{i + 1}</span>
            <span className="r-pt">{pointById(viva, id).text}</span>
            <span className="r-res">{RESULT[p.status] ?? p.status}</span>
            <span className="r-where">{p.source && (p.status === 'credited' || p.status === 'disputed') ? WHERE[p.source] : p.status === 'revealed' ? 'Shown by the examiner' : 'No mark decided'}</span>
            <span className="r-q">{p.quote ? <q>{p.quote}</q> : p.namedWord ? `named "${p.namedWord}", not answered` : ''}</span>
          </li>
        ))}
      </ol>
      {line && <p className="signoff">{line}</p>}
    </section>
  )
}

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
        {r ? (
          <>
            <span className="mark-fig">{s.earned.toFixed(1)}</span>
            <svg className="circle" viewBox="0 0 300 160" aria-hidden="true" preserveAspectRatio="none"><path pathLength="1" d="M150 10 C 60 8 8 44 12 84 C 16 128 90 152 160 150 C 242 148 292 112 288 70 C 284 30 220 6 138 12" /></svg>
            <span className="mark-of">of {s.possible}</span>
            <span className="mark-sign" aria-hidden="true">Examiner</span>
          </>
        ) : (
          <>
            <span className="mark-fig">{s.earned.toFixed(1)}</span>
            <span className="mark-of">of {s.possible}</span>
          </>
        )}
      </div>
      <div className="returned-body">
        <Receipts viva={viva} />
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
          <p className="returned-summary">{app.busy === 'report' ? 'Your report is being written.' : 'Nothing to return yet. Your session was cleared when the page reloaded, and marks are not stored. Run the viva again to get a report.'}</p>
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
