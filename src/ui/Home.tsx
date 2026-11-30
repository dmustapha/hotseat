// File: src/ui/Home.tsx
import { useState } from 'react'
import { daysToExam, dueQueue } from '../domain/ledger'
import { MAX_NOTES_CHARS } from '../domain/limits'
import { isDone } from '../domain/viva'
import { SEED_NOTES } from '../seed/upper-gi-bleed'
import { actions } from '../store/session-store'
import KeywordStrip from './KeywordStrip'
import { useDeviceChecked } from './deviceChecked'
import { go, useApp } from './hooks'
import { examLine, friendlyError, markingPlace, nanoSentence, notesCapNote, speechLabel } from './labels'
import { useToday } from './useToday'

const MIN_NOTES = 80

function Hero() {
  const app = useApp()
  const checked = useDeviceChecked()
  const busy = app.busy !== null
  const useSample = () => {
    actions.loadSeed()
    go('rubric')
  }
  const judgeQuickStart = () => {
    actions.loadSeed()
    actions.startSession()
    go('viva')
  }
  return (
    <div className="hero">
      <p className="eyebrow">Oral exam practice for final-year health students</p>
      <h1 className="display">The examiner you cannot <em>bluff</em> or flatter.</h1>
      <p className="lead">Hot Seat examines you out loud from your own notes. It gives a mark only when two independent checkers agree you really said it.</p>
      {checked && app.device.availability === 'unavailable' && (
        <p className="callout" role="status">On this machine the second checker is a cloud model, because Gemini Nano is not available here. The offline examiner needs a Nano-capable laptop.</p>
      )}
      <p className="sub">For MBBS, nursing, pharmacy and dental finalists, and house officers preparing for orals. It practises you against your own notes and never says what is clinically true.</p>
      <div className="cta">
        <button className="primary big" disabled={busy} onClick={useSample}>Try a sample topic</button>
      </div>
      <div className="cta cta-quiet">
        <button className="quiet" onClick={() => document.getElementById('setup-title')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })}>Paste my own notes</button>
        <button className="quiet" disabled={busy} onClick={judgeQuickStart}>Judge quick-start: straight to the first question</button>
      </div>
    </div>
  )
}

function Resume() {
  const app = useApp()
  const today = useToday()
  const due = app.rubric ? dueQueue(app.ledger, app.rubric.id, today).length : 0
  const running = app.viva !== null && !isDone(app.viva)
  if (!running && due === 0) return null
  return (
    <section className="part resume" aria-label="Pick up where you left off">
      {running && <p>A viva on <strong>{app.viva!.rubric.topic}</strong> is open. <a href="#/viva">Resume it</a>.</p>}
      {due > 0 && (
        <p>
          Tomorrow's queue: <strong>{due} point{due === 1 ? '' : 's'}</strong> due today.{' '}
          <button className="quiet" onClick={() => { actions.startSession(true); go('viva') }}>Start the queue</button>
        </p>
      )}
    </section>
  )
}

function ExamDate() {
  const app = useApp()
  const today = useToday()
  const days = daysToExam(app.settings.examDate, today)
  return (
    <section className="part" aria-labelledby="exam-title">
      <h2 id="exam-title">{examLine(days)}</h2>
      <label>Exam date
        <input type="date" value={app.settings.examDate ?? ''} onChange={e => actions.setExamDate(e.target.value || null)} />
      </label>
      <small>The date only paces tomorrow's queue. It stays in this browser.</small>
    </section>
  )
}

function PasteNotes() {
  const app = useApp()
  const checked = useDeviceChecked()
  const markingWhere = markingPlace(app.device.availability, checked)
  const [notes, setNotes] = useState('')
  const forging = app.busy === 'forge'
  const short = notes.trim().length < MIN_NOTES
  const capNote = notesCapNote(notes.length, MAX_NOTES_CHARS)
  const forge = async () => {
    if (await actions.forge(notes)) go('rubric')
  }
  return (
    <section className="part wide" aria-labelledby="paste-title">
      <h2 id="paste-title">Or paste your own notes</h2>
      <label>Your revision notes
        <textarea rows={8} value={notes} onChange={e => setNotes(e.target.value)} aria-describedby="paste-help" placeholder="Paste a topic from your own notes. One fact per line works best." />
      </label>
      <p id="paste-help" className="help">Your notes go to Google's cloud once to build the exam. {markingWhere} Only points the two checkers disagree on are sent as appeals, and the privacy switch stops even those.</p>
      <div className="cta">
        <button className="primary" disabled={app.busy !== null || short || !app.online} onClick={forge} aria-busy={forging}>{forging ? 'Building your rubric' : 'Forge my rubric'}</button>
        <button className="quiet" disabled={app.busy !== null} onClick={() => setNotes(SEED_NOTES)}>Fill with the sample notes (draft)</button>
      </div>
      {!app.online && <p className="help" role="status">You are offline, so a new rubric cannot be built. The sample topic still works.</p>}
      {app.online && short && <p className="help">{notes.trim().length} of {MIN_NOTES} characters. A few full lines are enough.</p>}
      {capNote && <p className="help" role="status">{capNote}</p>}
    </section>
  )
}

function Laptop() {
  const app = useApp()
  const checked = useDeviceChecked()
  const d = app.device
  const waking = d.waking
  return (
    <section className="part" aria-labelledby="laptop-title">
      <h2 id="laptop-title">Your laptop</h2>
      <p>{nanoSentence(checked ? d.availability : 'checking')}</p>
      <p>Speech: {speechLabel(d.speech)}.</p>
      <button disabled={d.waking || d.woken || !checked || d.availability === 'unavailable'} onClick={() => void actions.wake()}>
        {waking ? `Waking the examiner ${Math.round((d.progress ?? 0) * 100)}%` : d.woken ? 'Examiner awake' : 'Wake the examiner'}
      </button>
      {waking && <div className="meter" role="progressbar" aria-label="Examiner download" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((d.progress ?? 0) * 100)}><span style={{ width: `${Math.round((d.progress ?? 0) * 100)}%` }} /></div>}
      {d.wakeNote && <p className="help" role="status">{d.wakeNote}</p>}
      <p className="help">The first wake downloads the on-device model once, on unmetered Wi-Fi. The offline mode needs desktop Chrome on a Nano-capable laptop. Anywhere else the same app marks in the cloud and says so.</p>
    </section>
  )
}

function Steps() {
  const steps = [
    ['Your notes become the exam', 'Each must-say point is tied to a line of your own notes.'],
    ['You answer out loud or typed', 'The examiner asks, probes what you only named, and never hints at the answer.'],
    ['Every mark shows your own words', 'No quote from you, no mark. Disputed points can be appealed.'],
  ]
  return (
    <ol className="steps" aria-label="How a session goes">
      {steps.map(([t, d]) => <li key={t}><strong>{t}</strong><span>{d}</span></li>)}
    </ol>
  )
}

function How() {
  return (
    <section className="how" aria-labelledby="how-title">
      <div className="how-inner">
        <p className="eyebrow">How a mark is decided</p>
        <h2 id="how-title" className="how-title">A mark needs <em>two checkers</em> to agree.</h2>
        <div className="flow">
          <div className="node you"><span className="n-cap">You say it</span><strong>Your answer</strong><span>Spoken or typed, word for word.</span></div>
          <div className="pair">
            <div className="node a"><span className="n-cap">Checker one</span><strong>Keywords from your notes</strong><span>Instant, on this page, no model.</span></div>
            <div className="node b"><span className="n-cap">Checker two</span><strong>A language model</strong><span>Gemini Nano on your laptop when it can run. The cloud when it cannot.</span></div>
          </div>
          <div className="verdicts">
            <div className="node ok"><span className="n-cap">Both agree</span><strong>A mark, with your own quote underlined</strong></div>
            <div className="node no"><span className="n-cap">They disagree</span><strong>No mark yet. You can appeal it online.</strong></div>
          </div>
        </div>
        <Steps />
      </div>
    </section>
  )
}

export default function Home() {
  const app = useApp()
  return (
    <div className="home">
      <section className="hero-stage" aria-label="Hot Seat">
        <Hero />
        <div className="hero-sheet"><KeywordStrip /></div>
      </section>
      <Resume />
      <section className="setup" aria-labelledby="setup-title">
        <p className="eyebrow">Your turn</p>
        <h2 id="setup-title" className="setup-title">Set up your viva</h2>
        <div className="setup-grid">
          <PasteNotes />
          <div className="setup-side"><Laptop /><ExamDate /></div>
        </div>
        {app.error && (
          <p className="error" role="alert">{friendlyError(app.error)} <button className="quiet" onClick={() => actions.clearError()}>Dismiss</button></p>
        )}
      </section>
      <How />
      <p className="present"><a className="btn-link" href="#/close">Show the closing card</a></p>
    </div>
  )
}
