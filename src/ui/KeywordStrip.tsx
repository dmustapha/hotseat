// File: src/ui/KeywordStrip.tsx
// The first-contact demonstration: the real keyword checker from src/domain, run on whatever you type. No model call, no recording.
import { useState } from 'react'
import { anchorsMatch, namedWord } from '../domain/anchors'
import { seedRubric } from '../seed/upper-gi-bleed'
import Icon from './Icon'

const DEMO_POINT = seedRubric().points[1]
const BLUFF = 'Resuscitate, fluids, PPI, scope, transfuse.'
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
    <section className="strip note" aria-labelledby="strip-title">
      <h2 id="strip-title" className="cap">See it in ten seconds</h2>
      <label>Answer like a bluffer. Name things, skip the number.
        <textarea rows={2} value={said} onChange={e => setSaid(e.target.value.replace(/\n/g, ' '))} spellCheck={false} />
      </label>
      <div className="strip-result" aria-live="polite" aria-atomic="true"><Verdict said={said} /></div>
      <div className="strip-actions">
        <button onClick={() => setSaid(WITH_NUMBER)}>Add the number</button>
        <button className="quiet" onClick={() => setSaid(BLUFF)}>Start again</button>
      </div>
      <small>This is the keyword checker running live on one point of the sample topic. In a viva a second checker, a language model, must also agree before a mark is given.</small>
    </section>
  )
}
