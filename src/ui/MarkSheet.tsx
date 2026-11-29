// File: src/ui/MarkSheet.tsx
import { canAppeal } from '../domain/appeal'
import { pointById } from '../domain/viva'
import type { PointProgress, VivaState } from '../domain/types'
import { actions } from '../store/session-store'
import { SourceChip } from './Chip'
import Icon from './Icon'
import { useApp } from './hooks'
import { appealLabel, creditLabel, friendlyError } from './labels'

function Status({ p }: { p: PointProgress }) {
  const hedge = p.hedged && <span className="hedge"> hedged</span>
  if (p.status === 'credited') {
    const note = p.outcome === 'paraphrase' ? ' (paraphrase, capped)' : p.appeal.state === 'upheld' ? ' (overturned on appeal)' : ''
    return <span className="state tick"><Icon name="tick" /> Credited {creditLabel(p.credit, p.creditRung)}{note}{hedge}</span>
  }
  if (p.status === 'disputed') return <span className="state amber"><Icon name="alert" /> Disputed{hedge}</span>
  if (p.status === 'revealed') return <span className="state"><Icon name="dash" /> Revealed, 0</span>
  if (p.status === 'skipped') return <span className="state"><Icon name="dash" /> Not reached, 0</span>
  return <span className="state"><Icon name="open" /> Open{hedge}</span>
}

function Quote({ p }: { p: PointProgress }) {
  if (p.quote) return <p className="quote">Your words: <mark>{p.quote}</mark></p>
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
    <section className="marksheet" aria-labelledby="marks-title">
      <h2 id="marks-title">Mark Sheet</h2>
      <ol className="marks">
        {viva.order.map(id => {
          const p = viva.progress[id]
          return (
            <li key={id} className={`mark-row card ${p.status}`}>
              <div className="mark-head">
                <h3>{pointById(viva, id).text}</h3>
                {p.source && <SourceChip source={p.source} label="This mark" />}
              </div>
              <Status p={p} />
              <Quote p={p} />
              <Appeal viva={viva} id={id} p={p} />
            </li>
          )
        })}
      </ol>
    </section>
  )
}
