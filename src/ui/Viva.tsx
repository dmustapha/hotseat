// File: src/ui/Viva.tsx
import { useRef, useState } from 'react'
import type { ClipboardEvent, KeyboardEvent } from 'react'
import { ANSWERS } from '../calibration/run'
import { COMMIT_LINE, isHedged } from '../domain/hedge'
import { editedWordCount } from '../domain/transcript'
import { isDone, score } from '../domain/viva'
import type { VivaState } from '../domain/types'
import { actions } from '../store/session-store'
import Drawer from './Drawer'
import type { DrawerTab } from './Drawer'
import EmptyState from './EmptyState'
import MarkSheet from './MarkSheet'
import ReturnedScript from './ReturnedScript'
import Script from './Script'
import { summariseRoutes } from '../domain/routing'
import { useApp } from './hooks'
import { PASTE_NOTE, answerLengthNote, friendlyError, micOffNote } from './labels'
import { MAX_ANSWER_CHARS } from '../domain/limits'
import { speechHints } from '../domain/speechhints'
import { useAnswerInput } from './useAnswerInput'
import type { AnswerInput } from './useAnswerInput'

const TRAY: { label: string; name: string }[] = [
  { label: 'bluff', name: 'Bluff: names things, no numbers' },
  { label: 'wrong', name: 'Wrong detail' },
  { label: 'paraphrase', name: 'Correct, in other words' },
  { label: 'full', name: 'Full answer' },
]

function SampleTray({ input, focus }: { input: AnswerInput; focus: () => void }) {
  return (
    <details className="tray">
      <summary>Judge quick-start: sample answers</summary>
      <p className="help">These fill the answer box with typed text. You still press Answer, and the real marking runs on it.</p>
      <div className="cta">
        {TRAY.map(t => {
          const a = ANSWERS.find(x => x.label === t.label)
          if (!a) return null
          return <button key={t.label} onClick={() => { input.fill(a.text); focus() }} title={a.text}>{t.name}</button>
        })}
      </div>
    </details>
  )
}

function MicControl({ input }: { input: AnswerInput }) {
  const app = useApp()
  const ready = app.device.speech === 'ready'
  return (
    <div className="mic">
      <button onClick={input.toggleMic} disabled={!ready} aria-pressed={input.listening} title={ready ? 'Speak your answer' : 'Local speech recognition is not ready, so typing is the way'}>
        {input.listening ? 'Listening, press to stop' : 'Speak'}
      </button>
      <span className="help" role="status">{input.micNote || micOffNote(app.device.speech)}</span>
    </div>
  )
}

function AnswerBox({ input }: { input: AnswerInput }) {
  const app = useApp()
  const prompt = app.viva?.prompt.kind
  const ref = useRef<HTMLTextAreaElement>(null)
  const [pasteNote, setPasteNote] = useState(false)
  const marking = app.busy === 'mark'
  const tooLong = input.text.length > MAX_ANSWER_CHARS
  const lengthNote = answerLengthNote(input.text.length, MAX_ANSWER_CHARS)
  const canSend = !marking && !tooLong && input.text.trim().length > 0
  const edited = input.recognised ? editedWordCount(input.recognised, input.text) : 0
  const send = async () => {
    await input.submit()
    ref.current?.focus()
  }
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault()
    setPasteNote(true)
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSend) {
      e.preventDefault()
      void send()
    }
  }
  return (
    <div className="answer">
      <label htmlFor="typed-input">Your answer</label>
      <textarea id="typed-input" dir="auto" data-testid="typed-input" ref={ref} rows={4} value={input.text} onChange={e => { setPasteNote(false); input.setText(e.target.value) }} onKeyDown={onKey} onPaste={onPaste} aria-describedby="answer-help" placeholder="Type your answer, or press Speak" />
      <p id="answer-help" className="help">Press Control or Command plus Enter to send. Typing and speaking go through the same marking.</p>
      {pasteNote && <p className="help" role="status">{PASTE_NOTE}</p>}
      {isHedged(input.text) && <p className="hedge" role="status">{COMMIT_LINE}</p>}
      {lengthNote && <p className="help" role="status">{lengthNote}</p>}
      {input.recognised && <small>{edited} word{edited === 1 ? '' : 's'} corrected. The corrected text is what gets marked.</small>}
      <div className="cta">
        <button className="primary" disabled={!canSend} onClick={() => void send()} aria-busy={marking}>{marking ? 'Marking' : 'Answer'}</button>
        {(prompt === 'more' || prompt === 'targeted') && <button disabled={marking} title={prompt === 'more' ? 'Ends this point. Unanswered points score 0.' : undefined} onClick={() => { void actions.passTurn(); ref.current?.focus() }}>{prompt === 'more' ? 'Nothing to add' : "I don't know"}</button>}
        <MicControl input={input} />
        <label className="switch"><input type="checkbox" role="switch" checked={app.settings.spoken} onChange={e => actions.setSpoken(e.target.checked)} /> Examiner speaks the questions</label>
      </div>
      <SampleTray input={input} focus={() => ref.current?.focus()} />
    </div>
  )
}

function Examiner({ viva }: { viva: VivaState }) {
  const app = useApp()
  const resolved = viva.order.filter(id => viva.progress[id].status !== 'open').length
  const thinking = app.busy === 'mark'
  return (
    <div className={`examiner-block${thinking ? ' thinking' : ''}${viva.prompt.kind === 'reveal' ? ' reveal' : ''}`}>
      <div className="ask-col">
        <div className="eyebrow-row">
          <span className="seat" aria-hidden="true"><span className="orb" /><span className="orb o2" /></span>
          <p className="eyebrow">{viva.prompt.kind === 'reveal' ? 'The examiner reveals the point' : `Question ${Math.min(resolved + 1, viva.order.length)} of ${viva.order.length}`}</p>
          <span className="seat-label">{thinking ? 'The examiner is marking' : 'The examiner is asking'}</span>
        </div>
        <div aria-live="polite" aria-atomic="true"><p className="examiner">{viva.prompt.text}</p></div>
        <ol className="dots" aria-label="Points settled so far">
          {viva.order.map(id => <li key={id} className={viva.progress[id].status}><span className="sr-only">{viva.progress[id].status}</span></li>)}
        </ol>
        <p className="progress-line">{resolved} of {viva.order.length} points settled</p>
      </div>
    </div>
  )
}

function Countersign() {
  const app = useApp()
  const last = [...app.routes].reverse().find(r => r.feature === 'marking' || r.feature === 'appeal')
  if (!last) return null
  const device = last.source === 'on_device'
  const words = device ? (app.settings.privacy ? 'Kept on this laptop' : 'On this laptop') : 'In the cloud'
  const sentence = `${last.feature === 'appeal' ? 'Appeal' : 'Mark'} decided ${device ? 'on this laptop' : 'in the cloud'} in ${last.ms} milliseconds.`
  return (
    <div key={app.routes.length} className={`countersign ${last.source}`} role="status" aria-live="polite">
      <span className="cs-stamp">{words}</span>
      <span className="cs-ms">{last.ms}<small>ms</small></span>
      <span className="cs-cap">{last.feature === 'appeal' ? 'Appeal decided by' : 'Last mark decided by'} the {device ? 'laptop' : 'cloud'}, {summariseRoutes(app.routes).cloudCalls} cloud {summariseRoutes(app.routes).cloudCalls === 1 ? 'call' : 'calls'} so far</span>
      <span className="sr-only">{sentence}</span>
    </div>
  )
}

function lastRouteSentence(routes: ReturnType<typeof useApp>['routes'], marking: boolean): string {
  if (marking) return 'Marking your answer.'
  const last = [...routes].reverse().find(r => r.feature === 'marking' || r.feature === 'appeal')
  if (!last) return ''
  return `${last.feature === 'appeal' ? 'Appeal' : 'Mark'} decided ${last.source === 'on_device' ? 'on this laptop' : 'in the cloud'} in ${last.ms} milliseconds.`
}

function Checkers() {
  return (
    <ul className="pips" aria-hidden="true">
      <li><span className="pip" />Checker one: keywords from your notes</li>
      <li><span className="pip" />Checker two: language model</li>
    </ul>
  )
}

function Finished({ viva, onReport }: { viva: VivaState; onReport: () => void }) {
  const s = score(viva)
  return (
    <div className="finished-note" role="status">
      <p>Viva finished. Score {s.earned.toFixed(2)} of {s.possible}. Disputed points can still be appealed on the Mark Sheet.</p>
      <button className="quiet" onClick={onReport}>Open the report</button>
    </div>
  )
}

export default function Viva() {
  const app = useApp()
  const viva = app.viva
  const [tab, setTab] = useState<DrawerTab>('window')
  const input = useAnswerInput(viva?.prompt.text ?? '', app.settings.spoken, app.settings.lang, speechHints(app.rubric))
  if (!viva) {
    return <EmptyState title="No viva running" action={<a className="btn-link" href="#/rubric">Open the rubric</a>}>Pick a topic first. The sample topic works with no account and no cloud call.</EmptyState>
  }
  const done = isDone(viva)
  const s = score(viva)
  return (
    <section className="viva" aria-labelledby="viva-title">
      <h1 id="viva-title" className="sr-only">{viva.rubric.topic}</h1>
      <div className="viva-grid">
        <div className="viva-main">
          {done ? <ReturnedScript viva={viva} /> : <Examiner viva={viva} />}
          <div className="desk">
            <Script viva={viva} />
            <p className="sr-only" role="status">{lastRouteSentence(app.routes, app.busy === 'mark')}</p>
            {app.busy === 'mark' ? <Checkers /> : <Countersign />}
            {viva.prompt.kind === 'reveal' && <button className="primary" onClick={() => { void actions.acknowledgeReveal(); requestAnimationFrame(() => document.getElementById('typed-input')?.focus()) }}>Next question</button>}
            {!done && viva.prompt.kind !== 'reveal' && <AnswerBox input={input} />}
            {!done && <button className="quiet" disabled={app.busy === 'mark'} onClick={() => void actions.endSessionNow()}>Finish now and see my report</button>}
            {done && <Finished viva={viva} onReport={() => { setTab('report'); document.getElementById('tab-report')?.focus() }} />}
            {app.error && <p className="error" role="alert">{friendlyError(app.error)} <button className="quiet" onClick={() => actions.clearError()}>Dismiss</button></p>}
          </div>
        </div>
        <aside className={done ? 'viva-side done' : 'viva-side'}>
          <p className="score" role="status"><span className="score-label">Score so far</span> <span className="score-fig">{s.earned.toFixed(2)}</span> <span className="score-of">of {s.possible}</span></p>
          <MarkSheet viva={viva} />
          <Drawer tab={tab} onTab={setTab} />
        </aside>
      </div>
    </section>
  )
}
