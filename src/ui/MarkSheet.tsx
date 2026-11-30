// File: src/ui/MarkSheet.tsx
import { canAppeal } from '../domain/appeal'
import { pointById } from '../domain/viva'
import type { PointProgress, VivaState } from '../domain/types'
import { actions } from '../store/session-store'
import { SourceChip } from './Chip'
import { useApp } from './hooks'
import { appealLabel, creditLabel, friendlyError } from './labels'

const GLYPH: Record<PointProgress['status'], string> = { credited: '\u2713', open: '\u25CB', disputed: '\u2717', revealed: '\u2013', skipped: '\u2013' }

function Status({ p }: { p: PointProgress }) {
  const hedge = p.hedged && <span className="hedge"> hedged</span>
  if (p.status === 'credited') {
    const note = p.outcome === 'paraphrase' ? ' (paraphrase, capped)' : p.appeal.state === 'upheld' ? ' (overturned on appeal)' : ''
    return <span className="state tick">Credited {creditLabel(p.credit, p.creditRung)}{note}{hedge}</span>
  }
  if (p.status === 'disputed') return <span className="state disputed">Disputed{hedge}</span>
  if (p.status === 'revealed') return <span className="state">Revealed, 0</span>
  if (p.status === 'skipped') return <span className="state">Not reached, 0</span>
  return <span className="state">Open{hedge}</span>
}

function Quote({ p }: { p: PointProgress }) {
  if (p.quote) return <p className="quote">Your words: <q className="words">{p.quote}</q></p>
  if (p.refusedClaim && p.status !== 'credited') return <p className="quote"><span className="stamp">NO QUOTE, NO MARK</span> The model claimed credit but could not quote you.</p>
  if (p.status === 'open' && p.namedWord) return <p className="quote"><span className="kw grey">{p.namedWord}</span> was named without its detail.</p>
  return null
}

function Appeal({ viva, id, p }: { viva: VivaState; id: string; p: PointProgress }) {
  const app = useApp()
  const text = appealLabel(p.appeal.state)
  const askable = canAppeal(viva, id) && p.appeal.state !== 'queued'
  return (
    <div className="appeal">
      {askable && !app.settings.privacy && (
        <button onClick={() => actions.appealPoint(id)} aria-describedby={`why-${id}`}>Appeal{app.online ? '' : ' (will queue)'}</button>
      )}
      <span id={`why-${id}`} role="status" className="appeal-text">
        {/* A failed appeal's reason is a raw SDK message ("[429 Too Many Requests]"): the student reads plain words. */}
        {text}{p.appeal.reason && p.appeal.state !== 'locked' ? ` ${p.appeal.state === 'error' ? friendlyError(p.appeal.reason) : p.appeal.reason}` : ''}
      </span>
      {askable && app.settings.privacy && <span className="appeal-text">{appealLabel('locked')}</span>}
    </div>
  )
}

export default function MarkSheet({ viva }: { viva: VivaState }) {
  return (
    <section className="marks-block" aria-labelledby="marks-title">
      <h2 id="marks-title">Mark Sheet</h2>
      <ol className="marks">
        {viva.order.map((id, i) => {
          const p = viva.progress[id]
          return (
            <li key={id} className={`mark-row ${p.status}`}>
              <span className="glyph" aria-hidden="true">{GLYPH[p.status]}</span>
              <div className="mark-body">
                <h3>{p.status === 'open' ? <span className="blank">Point {i + 1}</span> : pointById(viva, id).text}</h3>
                <Status p={p} />
                <Quote p={p} />
                <Appeal viva={viva} id={id} p={p} />
              </div>
              {p.source && <div className="mark-stamp"><SourceChip source={p.source} label="This mark" /></div>}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
