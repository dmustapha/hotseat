// File: src/ui/KeywordStrip.tsx
// The first-contact demonstration: the real keyword checker from src/domain, run on whatever you type. No model call, no recording.
import { Fragment, useState } from 'react'
import type { ReactElement } from 'react'
import { anchorsMatch, namedWord } from '../domain/anchors'
import { seedRubric } from '../seed/upper-gi-bleed'
import Icon from './Icon'

const DEMO_POINT = seedRubric().points[1]
const BLUFF = 'Resuscitate, fluids, PPI, scope, transfuse.'
type Span = { start: number; end: number; kind: 'named' | 'full' }
/** Which of the visitor's own words hit the point's keyword groups. Same terms the real checker uses; shown as the red pen under those words. */
function spans(text: string): Span[] {
  const full = anchorsMatch(DEMO_POINT, text)
  const out: Span[] = []
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const w = m[0].toLowerCase()
    const hit = DEMO_POINT.groups.some(g => g.terms.some(t => {
      const body = t.replace(/\*+$/, '').toLowerCase()
      return !body.includes(' ') && (t.endsWith('*') ? w.startsWith(body) : w === body)
    }))
    if (hit && m.index !== undefined) out.push({ start: m.index, end: m.index + m[0].length, kind: full ? 'full' : 'named' })
  }
  return out
}

function Ghost({ text }: { text: string }) {
  const parts: ReactElement[] = []
  let at = 0
  spans(text).forEach(s => {
    if (s.start > at) parts.push(<Fragment key={`t${at}`}>{text.slice(at, s.start)}</Fragment>)
    parts.push(<u key={`u${s.start}`} className={s.kind}>{text.slice(s.start, s.end)}</u>)
    at = s.end
  })
  parts.push(<Fragment key="end">{text.slice(at)}{'\n'}</Fragment>)
  return <div className="ghost" aria-hidden="true">{parts}</div>
}

const WITH_NUMBER = 'Resuscitate, fluids, PPI, scope, transfuse below 7.'

function Verdict({ said }: { said: string }) {
  const full = anchorsMatch(DEMO_POINT, said)
  const named = namedWord(DEMO_POINT, said)
  if (full) return <p className="kw green"><Icon name="tick" /> Credited: {DEMO_POINT.text}</p>
  if (named) {
    return (
      <>
        <p className="kw grey"><Icon name="open" /> You named "{named}". Named is not answered.</p>
        <p className="ask">Examiner: {DEMO_POINT.cue}</p>
      </>
    )
  }
  return <p className="kw grey"><Icon name="dash" /> Nothing credited yet.</p>
}

export default function KeywordStrip() {
  const [said, setSaid] = useState(BLUFF)
  return (
    <section className="strip" aria-labelledby="strip-title">
      <div className="script-head" aria-hidden="true"><span>Viva script</span><span>Upper GI bleed &middot; draft topic</span></div>
      <h2 id="strip-title" className="cap">See it in ten seconds</h2>
      <p className="sheet-q">When do you give blood?</p>
      <label>Answer like a bluffer. Name things, skip the number.
        <span className="ghost-wrap"><Ghost text={said} /><textarea rows={1} value={said} onChange={e => setSaid(e.target.value.replace(/\n/g, ' '))} spellCheck={false} /></span>
      </label>
      <div className="strip-result" aria-live="polite" aria-atomic="true"><Verdict said={said} /></div>
      <div className="strip-actions">
        <button onClick={() => setSaid(WITH_NUMBER)}>Add the number</button>
        <button className="quiet" onClick={() => setSaid(BLUFF)}>Start again</button>
      </div>
      <span className="sheet-stamp" aria-hidden="true">No quote, no mark</span>
      <small>This is the keyword checker running live on one point of the sample topic. In a viva a second checker, a language model, must also agree before a mark is given.</small>
    </section>
  )
}
