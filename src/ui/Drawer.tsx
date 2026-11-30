// File: src/ui/Drawer.tsx
import type { KeyboardEvent } from 'react'
import { dueQueue } from '../domain/ledger'
import { isDone } from '../domain/viva'
import { summariseRoutes } from '../domain/routing'
import type { LedgerEntry } from '../domain/types'
import { waiting } from '../store/queue'
import type { Job } from '../store/queue'
import { actions } from '../store/session-store'
import { SourceChip } from './Chip'
import { useApp } from './hooks'
import { friendlyError, kbLabel } from './labels'
import { useToday } from './useToday'

export type DrawerTab = 'window' | 'report'
const TABS: { id: DrawerTab; label: string }[] = [
  { id: 'window', label: 'Data Window' },
  { id: 'report', label: "Examiner's Report" },
]

function jobName(j: Job, texts: Record<string, string>): string {
  if (j.kind === 'report') return 'Examiner\'s Report'
  return `Appeal: ${j.pointId ? texts[j.pointId] ?? j.pointId : 'a point'}`
}

const JOB_STATE: Record<Job['status'], string> = { queued: 'waiting for data', running: 'running', done: 'done', error: 'failed' }

function DataWindow({ hidden }: { hidden: boolean }) {
  const app = useApp()
  const sum = summariseRoutes(app.routes)
  const pending = app.queue.filter(j => j.status !== 'done')
  const count = waiting(app.queue).length
  const texts = Object.fromEntries((app.viva?.rubric.points ?? []).map(p => [p.id, p.text]))
  const label = app.settings.privacy ? 'Locked: never send my answers' : app.draining ? 'Running cloud jobs' : app.online ? 'Run waiting jobs now' : 'Waiting for data'
  return (
    <div role="tabpanel" id="panel-window" aria-labelledby="tab-window" tabIndex={0} hidden={hidden}>
      <p className="meter-line" role="status">{count} cloud job{count === 1 ? '' : 's'} waiting, about {kbLabel(sum.cloudBytes)} used this session.</p>
      {pending.length === 0 ? (
        <p className="help">{app.device.availability === 'available' ? 'Nothing is waiting. Every mark so far was decided on this laptop, or the cloud has already answered.' : 'Nothing is waiting. Marking on this machine runs in the cloud, and every answer so far has been decided.'}</p>
      ) : (
        <ul className="jobs">
          {pending.map(j => (
            <li key={j.id}>
              <span>{jobName(j, texts)}</span>
              <span className="job-state">{JOB_STATE[j.status]}{j.error ? `: ${friendlyError(j.error)}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      <button disabled={pending.length === 0 || !app.online || app.settings.privacy || app.draining} onClick={() => void actions.drainQueue(true)}>{label}</button>
      {!app.online && <p className="help">You are offline. Appeals queue here and run when data returns.</p>}
    </div>
  )
}

function Queue({ due, scheduled, today }: { due: LedgerEntry[]; scheduled: LedgerEntry[]; today: number }) {
  const nextIn = scheduled.length > 0 ? Math.min(...scheduled.map(e => e.dueDay)) - today : null
  return (
    <>
      <h3>Tomorrow's queue</h3>
      <p>
        {due.length === 0 ? 'Nothing due today.' : `${due.length} point${due.length === 1 ? '' : 's'} due, lowest box first.`}
        {scheduled.length > 0 && ` ${scheduled.length} more scheduled, next in ${nextIn} day${nextIn === 1 ? '' : 's'}.`}
      </p>
      <button disabled={due.length === 0} onClick={() => actions.startSession(true)}>Start tomorrow's queue</button>
    </>
  )
}

function Report({ hidden }: { hidden: boolean }) {
  const app = useApp()
  const today = useToday()
  const due = app.rubric ? dueQueue(app.ledger, app.rubric.id, today) : []
  const scheduled = app.rubric ? app.ledger.filter(e => e.topicId === app.rubric!.id && e.dueDay > today) : []
  const r = app.report
  return (
    <div role="tabpanel" id="panel-report" aria-labelledby="tab-report" tabIndex={0} hidden={hidden}>
      {r ? (
        <>
          <p>{r.summary} <ReportOrigin origin={r.origin} /></p>
          <ul className="report-items">
            {r.items.map((it, i) => (
              <li key={i}><strong>{it.kind}</strong> {it.text}<blockquote>Your notes: "{it.noteLine}"</blockquote></li>
            ))}
          </ul>
          {r.dropped > 0 && <small>{r.dropped} uncited sentence{r.dropped === 1 ? ' was' : 's were'} dropped.</small>}
          <p className="help">Bluffs {r.stats.bluffs}, hedges {r.stats.hedges}, unprompted {r.stats.unprompted}, probed {r.stats.probed}, prompted {r.stats.prompted}.</p>
        </>
      ) : (
        <p className="help">{app.viva && isDone(app.viva) ? 'No report was kept for this session (the page was reloaded). Run the viva again to get one.' : 'The report appears when the viva ends. It cites a line of your own notes beside every weakness.'}</p>
      )}
      <Queue due={due} scheduled={scheduled} today={today} />
    </div>
  )
}

export function ReportOrigin({ origin }: { origin: 'cloud' | 'on_device' | 'templated' }) {
  if (origin === 'cloud') return <SourceChip source="in_cloud" label="This report" />
  if (origin === 'on_device') return <SourceChip source="on_device" label="This report" />
  return <span className="chip idle">templated, offline</span>
}

export default function Drawer({ tab, onTab }: { tab: DrawerTab; onTab: (t: DrawerTab) => void }) {
  const app = useApp()
  const ready = app.report ? (app.report.origin === 'cloud' ? 'ready, cloud' : 'ready') : ''
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const next = e.key === 'Home' ? 'window' : e.key === 'End' ? 'report' : tab === 'window' ? 'report' : 'window'
    onTab(next)
    document.getElementById(`tab-${next}`)?.focus()
  }
  return (
    <section className="drawer note" aria-label="Data Window and Examiner's Report">
      <div role="tablist" aria-label="Data window views" className="tabs" onKeyDown={onKey}>
        {TABS.map(t => (
          <button key={t.id} role="tab" id={`tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} tabIndex={tab === t.id ? 0 : -1} onClick={() => onTab(t.id)}>{t.label}{t.id === 'report' && ready && <span className="tab-state"><span className="sr-only"> (</span>{ready}<span className="sr-only">)</span></span>}</button>
        ))}
      </div>
      <DataWindow hidden={tab !== 'window'} />
      <Report hidden={tab !== 'report'} />
    </section>
  )
}
