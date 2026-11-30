// File: src/ui/Nav.tsx
// The stepper: the task is sequential (notes, rubric, viva, report), so the nav says where you are. Routes are unchanged; Report is the finished state of the viva.
import { isDone } from '../domain/viva'
import { useApp } from './hooks'

type Step = { n: number; id: string; href: string; label: string }
const STEPS: Step[] = [
  { n: 1, id: 'home', href: '#/', label: 'Notes' },
  { n: 2, id: 'rubric', href: '#/rubric', label: 'Rubric' },
  { n: 3, id: 'viva', href: '#/viva', label: 'Viva' },
  { n: 4, id: 'report', href: '#/viva', label: 'Report' },
]

export default function Nav({ route }: { route: string }) {
  const app = useApp()
  const finished = app.viva !== null && isDone(app.viva)
  const current = route === 'home' ? 'home' : route === 'rubric' ? 'rubric' : route === 'viva' ? (finished ? 'report' : 'viva') : ''
  const currentN = STEPS.find(s => s.id === current)?.n ?? 0
  const open: Record<string, boolean> = { home: true, rubric: app.rubric !== null, viva: app.viva !== null, report: finished }
  const why: Record<string, string> = { rubric: 'Build or load a topic first', viva: 'Start a viva first', report: 'Finish the viva to unlock' }
  return (
    <nav aria-label="Main" className="nav">
      <ol className="stepper">
        {STEPS.map(s => {
          const state = s.id === current ? 'current' : s.n < currentN ? 'done' : open[s.id] ? 'open' : 'locked'
          return (
            <li key={s.id} className={`step is-${state}`}>
              {open[s.id] ? (
                <a href={s.href} aria-current={s.id === current ? 'page' : undefined}><span className="step-n" aria-hidden="true">{state === 'done' ? '\u2713' : s.n}</span>{s.label}</a>
              ) : (
                <span aria-disabled="true" title={why[s.id]}><span className="step-n" aria-hidden="true">{s.n}</span>{s.label}<span className="sr-only">. {why[s.id]}</span></span>
              )}
            </li>
          )
        })}
      </ol>
      <a className={route === 'calibration' ? 'proof on' : 'proof'} href="#/calibration" aria-current={route === 'calibration' ? 'page' : undefined} title="Calibration: judge it yourself">Proof</a>
    </nav>
  )
}
