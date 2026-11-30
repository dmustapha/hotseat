// File: src/App.tsx
import { Suspense, lazy, useEffect, useRef } from 'react'
import { summariseRoutes } from './domain/routing'
import { speechDebug } from './speech/recognizer'
import { actions, store } from './store/session-store'
import Closing from './ui/Closing'
import EmptyState from './ui/EmptyState'
import Home from './ui/Home'
import RoutingBar from './ui/RoutingBar'
import RubricCard from './ui/RubricCard'
import ThemeToggle from './ui/ThemeToggle'
import Viva from './ui/Viva'
import { markDeviceChecked } from './ui/deviceChecked'
import { useRoute } from './ui/hooks'
import './App.css'

const CalibrationPage = lazy(() => import('./ui/CalibrationPage'))
const SmokePage = lazy(() => import('./ui/SmokePage'))

const TITLES: Record<string, string> = { home: 'Home', rubric: 'Rubric', viva: 'Viva', calibration: 'Calibration', close: 'Closing', smoke: 'Diagnostics' }

function exposeDebugHook(): void {
  const hook = {
    get routes() {
      return summariseRoutes(store.get().routes).last
    },
    get state() {
      return store.get()
    },
    speech: speechDebug,
  }
  ;(window as unknown as { __hotseat: typeof hook }).__hotseat = hook
}

function Screen({ route }: { route: string }) {
  if (route === 'home') return <Home />
  if (route === 'rubric') return <RubricCard />
  if (route === 'viva') return <Viva />
  if (route === 'calibration') return <Suspense fallback={<p className="help" role="status">Loading this page.</p>}><CalibrationPage /></Suspense>
  if (route === 'close') return <Closing />
  if (route === 'smoke') return <Suspense fallback={<p className="help" role="status">Loading this page.</p>}><SmokePage /></Suspense>
  return <EmptyState title="That page does not exist" action={<a className="btn-link" href="#/">Go home</a>}>Check the address, or start from Home.</EmptyState>
}

function Footer() {
  return (
    <footer className="foot">
      <p>Exam practice against your own notes. Seed topics are drafts. Needs desktop Chrome for the offline mode.</p>
      <details className="limits">
        <summary>Limitations</summary>
        <ul>
          <li>Hot Seat tests you against your own notes. It never says what is clinically true, and the sample topic is a draft that no clinician has signed.</li>
          <li>The offline private mode needs desktop Chrome on a laptop that can run Gemini Nano. On other machines the cloud marks your answers and the chips say so.</li>
          <li>The three-voter result on the Calibration page is one rubric, 66 checks, one run, non-deterministic. It is not an accuracy figure.</li>
          <li>English only. No accounts, no patient data, nothing is stored outside this browser except what you send to the cloud.</li>
        </ul>
      </details>
      <p className="foot-links"><a href="#/calibration">Judge it yourself</a> <a href="#/smoke">Diagnostics</a> <ThemeToggle /></p>
    </footer>
  )
}

/** Keep --bar-h equal to the sticky routing bar's height (0 when the bar is not sticky, as on narrow screens). */
function trackBarHeight(): () => void {
  const bar = document.querySelector<HTMLElement>('.bar')
  if (!bar) return () => undefined
  const measure = () => document.documentElement.style.setProperty('--bar-h', getComputedStyle(bar).position === 'sticky' ? `${bar.offsetHeight}px` : '0px')
  measure()
  const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
  watcher?.observe(bar)
  window.addEventListener('resize', measure)
  return () => {
    watcher?.disconnect()
    window.removeEventListener('resize', measure)
  }
}

/** Move focus to main for keyboard and screen-reader users without letting the browser scroll it under the sticky bar. */
function focusMain(main: HTMLElement | null, toTop: boolean): void {
  main?.focus({ preventScroll: true })
  if (toTop) window.scrollTo({ top: 0 })
  else main?.scrollIntoView({ block: 'start' })
}

export default function App() {
  const route = useRoute()
  const main = useRef<HTMLElement>(null)
  const first = useRef(true)
  // The closing card is a presentation state: no routing bar, no footer, nothing competing with the line.
  const presenting = route === 'close'
  useEffect(() => {
    void actions.refreshDevice().finally(markDeviceChecked)
    // The on-device speech probe waits for the first real interaction (see refreshDevice): a page load alone must never touch it.
    const probeSpeech = (): void => {
      window.removeEventListener('pointerdown', probeSpeech)
      window.removeEventListener('keydown', probeSpeech)
      void actions.refreshSpeech()
    }
    window.addEventListener('pointerdown', probeSpeech)
    window.addEventListener('keydown', probeSpeech)
    // Appeals and the report that were waiting when the page was reloaded run again by themselves.
    void actions.resumeQueue()
  }, [])
  useEffect(() => {
    if (import.meta.env.DEV || route === 'smoke') exposeDebugHook()
  }, [route])
  useEffect(() => {
    document.title = `${TITLES[route] ?? 'Not found'} | Hot Seat`
    // An error belongs to the screen that raised it; it must not follow the student to the next route.
    if (store.get().error !== null) actions.clearError()
    if (first.current) first.current = false
    else focusMain(main.current, true)
  }, [route])
  useEffect(trackBarHeight, [presenting])

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); focusMain(main.current, false) }}>Skip to the main content</a>
      {!presenting && <RoutingBar route={route} />}
      <main id="main" ref={main} tabIndex={-1}>
        <Screen route={route} />
      </main>
      {!presenting && <Footer />}
    </div>
  )
}
