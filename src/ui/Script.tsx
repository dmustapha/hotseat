// File: src/ui/Script.tsx
// "Your script": the student's own answers on ruled paper. Credited quotes are underlined in red pen, a word that was named but not answered gets a dashed underline.
import { segmentScript } from '../domain/script'
import type { VivaState } from '../domain/types'
import PenQuote from './PenQuote'

function markers(viva: VivaState): { quotes: string[]; named: string[] } {
  const points = viva.order.map(id => viva.progress[id])
  return {
    quotes: points.filter(p => p.status === 'credited' && p.quote).map(p => p.quote as string),
    named: points.filter(p => p.status === 'open' && p.namedWord).map(p => p.namedWord as string),
  }
}

function Answer({ text, quotes, named }: { text: string; quotes: string[]; named: string[] }) {
  return (
    <p className="script-line" dir="auto">
      {segmentScript(text, quotes, named).map((s, i) => {
        if (s.kind === 'quote') return <PenQuote key={i} id={s.text} text={s.text}>{s.text}<span className="sr-only"> (credited)</span></PenQuote>
        if (s.kind === 'named') return <span key={i} className="script-named">{s.text}<span className="sr-only"> (named, not answered)</span></span>
        return <span key={i}>{s.text}</span>
      })}
    </p>
  )
}

export default function Script({ viva }: { viva: VivaState }) {
  const { quotes, named } = markers(viva)
  const answers = viva.turns.map(t => t.answer).filter(a => a.trim().length > 0)
  return (
    <section className="script" aria-labelledby="script-title">
      <h2 id="script-title" className="cap">Your script</h2>
      {answers.length === 0 ? (
        <p className="script-empty">Your answers appear here, written out like an exam script. A mark underlines the words that earned it.</p>
      ) : (
        <div className="script-text">
          {answers.map((a, i) => <Answer key={i} text={a} quotes={quotes} named={named} />)}
        </div>
      )}
    </section>
  )
}
