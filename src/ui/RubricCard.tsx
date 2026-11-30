// File: src/ui/RubricCard.tsx
import { actions } from '../store/session-store'
import { Chip } from './Chip'
import EmptyState from './EmptyState'
import { go, useApp } from './hooks'
import { highlightNotes } from './notes'
import type { Rubric } from '../domain/types'

function Provenance({ rubric }: { rubric: Rubric }) {
  if (rubric.forgedBy === 'seed') return <Chip tone="draft">DRAFT, not signed by a clinician</Chip>
  return (
    <>
      <Chip tone={rubric.forgedBy}>{rubric.forgedBy}</Chip>
      {rubric.draft && <Chip tone="draft">DRAFT, not signed by a clinician</Chip>}
    </>
  )
}

function NotesWithReceipts({ rubric }: { rubric: Rubric }) {
  const segments = highlightNotes(rubric.notes, rubric.points.map(p => p.noteLine))
  return (
    <details className="card notes">
      <summary>Your notes, with each receipt highlighted</summary>
      <p className="notes-text">{segments.map((s, i) => (s.hit ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}</p>
    </details>
  )
}

export default function RubricCard() {
  const { rubric } = useApp()
  if (!rubric) {
    return <EmptyState title="No rubric yet" action={<a className="btn-link" href="#/">Go home and pick a topic</a>}>The rubric is built from your notes, or from the sample topic. Start from Home.</EmptyState>
  }
  const kept = rubric.points.length
  const start = () => {
    actions.startSession()
    go('viva')
  }
  return (
    <section className="rubric page" aria-labelledby="rubric-title">
      <h1 id="rubric-title">{rubric.topic}</h1>
      <p className="meta"><Provenance rubric={rubric} /></p>
      <p className="counts" role="status">
        {kept} must-say point{kept === 1 ? '' : 's'} kept, each tied to a line of your own notes.
        {rubric.dropped > 0 && ` ${rubric.dropped} forged point${rubric.dropped === 1 ? ' was' : 's were'} dropped because its note line was not found in your notes, or it said to stop something without naming the action.`}
      </p>
      {kept === 0 ? (
        <p className="callout" role="status">Every point has been removed. Go home to build a new rubric.</p>
      ) : (
        <ol className="points">
          {rubric.points.map(p => (
            <li key={p.id} className="card">
              <h2>{p.text}</h2>
              <blockquote>From your notes: "{p.noteLine}"</blockquote>
              <small>Needs: {p.groups.map(g => g.terms.slice(0, 3).join(' / ')).join(' AND ')}</small>
              <button className="quiet" onClick={() => actions.deletePoint(p.id)} aria-label={`Do not test this: ${p.text}`}>Do not test this</button>
            </li>
          ))}
        </ol>
      )}
      <NotesWithReceipts rubric={rubric} />
      <div className="cta">
        <button className="primary" disabled={kept === 0} onClick={start}>Start the viva</button>
        <a className="btn-link" href="#/">Back to Home</a>
      </div>
    </section>
  )
}
