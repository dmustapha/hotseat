// File: src/store/session-store.ts
import { forgeRubric } from '../ai/forge'
import { adjudicate } from '../ai/adjudicator'
import { DeviceUnavailableError, deviceAvailability } from '../ai/device'
import type { DeviceAvailability } from '../ai/device'
import { onRoute, wakeDeviceModel } from '../ai/hybrid'
import { markPoints } from '../ai/marker'
import { cloudReport } from '../ai/reporter'
import { canAppeal, applyAppeal, markAppealState } from '../domain/appeal'
import { dayNumber, daysUntil, dueQueue, updateLedger } from '../domain/ledger'
import { templatedReport } from '../domain/report'
import type { ReportView } from '../domain/report'
import { afterReveal, applyGrades, candidates, isDone, startViva } from '../domain/viva'
import { editedWordCount } from '../domain/transcript'
import type { LedgerEntry, RouteEvent, Rubric, VivaState } from '../domain/types'
import { seedRubric } from '../seed/upper-gi-bleed'
import { localSpeechStatus } from '../speech/recognizer'
import type { SpeechStatus } from '../speech/recognizer'
import { loadLedger, saveLedger } from './ledger-store'
import { clearDone, enqueue, loadQueue, resetTries, saveQueue, setJob, waiting } from './queue'
import type { Job } from './queue'
import { loadSettings, saveSettings } from './settings'
import type { Settings } from './settings'
import { KEYS, load, save } from './storage'

export interface DeviceStatus {
  availability: DeviceAvailability
  woken: boolean
  progress: number | null
  speech: SpeechStatus
}

export interface AppState {
  settings: Settings
  rubric: Rubric | null
  viva: VivaState | null
  routes: RouteEvent[]
  queue: Job[]
  ledger: LedgerEntry[]
  report: ReportView | null
  device: DeviceStatus
  online: boolean
  busy: string | null
  /** True while the Data Window queue is being drained (separate from busy so a drain cannot start twice). */
  draining: boolean
  error: string | null
}

const initial = (): AppState => ({
  settings: loadSettings(),
  rubric: load<Rubric | null>(KEYS.rubric, null),
  viva: load<VivaState | null>(KEYS.viva, null),
  routes: [],
  queue: loadQueue(),
  ledger: loadLedger(),
  report: null,
  device: { availability: 'unavailable', woken: false, progress: null, speech: 'unavailable' },
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  busy: null,
  draining: false,
  error: null,
})

let state: AppState = initial()
const subs = new Set<() => void>()
let drainPromise: Promise<void> | null = null

function set(patch: Partial<AppState>): void {
  state = { ...state, ...patch }
  save(KEYS.rubric, state.rubric)
  save(KEYS.viva, state.viva)
  saveQueue(state.queue)
  saveLedger(state.ledger)
  saveSettings(state.settings)
  subs.forEach(fn => fn())
}

export const store = {
  get: (): AppState => state,
  subscribe(fn: () => void): () => void {
    subs.add(fn)
    return () => subs.delete(fn)
  },
}

onRoute(e => set({ routes: [...state.routes.slice(-199), e] }))

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    set({ online: true })
    void actions.drainQueue()
  })
  window.addEventListener('offline', () => set({ online: false }))
}

const fail = (e: unknown): void => set({ busy: null, error: e instanceof Error ? e.message : String(e) })

function queueDisputed(viva: VivaState, queue: Job[], privacy: boolean): { viva: VivaState; queue: Job[] } {
  let v = viva
  let q = queue
  viva.order.forEach(id => {
    if (v.progress[id].status !== 'disputed' || v.progress[id].appeal.state !== 'queued') return
    if (privacy) v = markAppealState(v, id, { state: 'locked', reason: 'Never send my answers is on, so this stays Disputed.' })
    else q = enqueue(q, 'appeal', id, Date.now(), String(v.startedAt))
  })
  return { viva: v, queue: q }
}

export const actions = {
  async refreshDevice(): Promise<void> {
    const availability = await deviceAvailability()
    const speech = await localSpeechStatus(state.settings.lang)
    set({ device: { ...state.device, availability, speech } })
  },

  /** Must run from a click: starts the on-device download and warms the model. */
  async wake(): Promise<void> {
    set({ busy: 'wake', error: null, device: { ...state.device, progress: 0 } })
    try {
      await wakeDeviceModel(p => set({ device: { ...state.device, progress: p } }))
      set({ busy: null, device: { ...state.device, woken: true, progress: null } })
    } catch (e) {
      fail(e)
    }
    await actions.refreshDevice()
  },

  loadSeed(): void {
    set({ rubric: seedRubric(), viva: null, report: null, error: null })
  },

  async forge(notes: string): Promise<boolean> {
    set({ busy: 'forge', error: null })
    try {
      const result = await forgeRubric(notes, `forged-${Date.now()}`)
      if (!result.rubric) {
        set({ busy: null, error: result.error })
        return false
      }
      set({ busy: null, rubric: result.rubric, viva: null, report: null })
      return true
    } catch (e) {
      fail(e)
      return false
    }
  },

  deletePoint(pointId: string): void {
    const r = state.rubric
    if (!r) return
    set({ rubric: { ...r, points: r.points.filter(p => p.id !== pointId) } })
  },

  startSession(onlyDue = false): void {
    const r = state.rubric
    if (!r) return
    const today = dayNumber(Date.now())
    const due = onlyDue ? dueQueue(state.ledger, r.id, today).map(e => e.pointId) : undefined
    set({ viva: startViva(r, due && due.length > 0 ? due : undefined), report: null, error: null })
  },

  async submitAnswer(text: string, recognised: string): Promise<void> {
    const viva = state.viva
    // busy === 'mark' guards a double submit (Cmd+Enter key repeat, or a click and the shortcut in one frame).
    if (!viva || isDone(viva) || text.trim().length === 0 || state.busy === 'mark') return
    set({ busy: 'mark', error: null })
    try {
      const ids = candidates(viva, text)
      const grades = ids.length > 0 ? await markPoints(viva.rubric, ids, text, state.settings.privacy, viva.prompt.kind === 'targeted' ? viva.prompt.text : null) : []
      // Re-read the session: an appeal may have landed while the marker was running.
      const current = state.viva ?? viva
      const advanced = applyGrades(current, text, grades, editedWordCount(recognised, text), Date.now())
      const queued = queueDisputed(advanced, state.queue, state.settings.privacy)
      set({ busy: null, viva: queued.viva, queue: queued.queue })
      if (state.online && !state.settings.privacy) void actions.drainQueue()
      if (isDone(queued.viva)) await actions.finishSession()
    } catch (e) {
      if (e instanceof DeviceUnavailableError) set({ busy: null, error: e.message })
      else fail(e)
    }
  },

  acknowledgeReveal(): void {
    if (state.viva) set({ viva: afterReveal(state.viva) })
  },

  appealPoint(pointId: string): void {
    const v = state.viva
    if (!v || !canAppeal(v, pointId)) return
    if (state.settings.privacy) {
      set({ viva: markAppealState(v, pointId, { state: 'locked', reason: 'Never send my answers is on.' }) })
      return
    }
    set({ viva: markAppealState(v, pointId, { state: 'queued', reason: null }), queue: enqueue(state.queue, 'appeal', pointId, Date.now(), String(v.startedAt)) })
    if (state.online) void actions.drainQueue()
  },

  /** Run every waiting cloud job. Called when data returns and from the Data Window button (manual resets failed jobs' tries). */
  drainQueue(manual = false): Promise<void> {
    if (state.settings.privacy) return Promise.resolve()
    if (drainPromise) return drainPromise
    if (manual) set({ queue: resetTries(state.queue) })
    set({ draining: true })
    drainPromise = (async () => {
      for (const job of waiting(state.queue)) {
        if (!state.online || state.settings.privacy) break
        await runJob(job)
      }
    })().finally(() => {
      drainPromise = null
      set({ draining: false, queue: clearDone(state.queue) })
    })
    return drainPromise
  },

  async finishSession(): Promise<void> {
    const v = state.viva
    if (!v) return
    const today = dayNumber(Date.now())
    const days = daysUntil(state.settings.examDate, today)
    if (!state.settings.privacy) await actions.drainQueue() // let in-flight and waiting appeals land before the ledger and report read the marks
    const done = state.viva ?? v
    const ledger = updateLedger(state.ledger, done.rubric.id, done.order.map(id => done.progress[id]), today, days)
    set({ ledger, report: templatedReport(done) })
    if (state.online && !state.settings.privacy) await actions.runReport()
    else if (!state.settings.privacy) set({ queue: enqueue(state.queue, 'report', null, Date.now()) })
  },

  async runReport(): Promise<void> {
    const v = state.viva
    if (!v || state.settings.privacy) return
    try {
      set({ report: await cloudReport(v) })
    } catch {
      set({ report: templatedReport(v) })
    }
  },

  setPrivacy(privacy: boolean): void {
    set({ settings: { ...state.settings, privacy } })
  },
  setExamDate(examDate: string | null): void {
    set({ settings: { ...state.settings, examDate } })
  },
  setSpoken(spoken: boolean): void {
    set({ settings: { ...state.settings, spoken } })
  },
  clearError(): void {
    set({ error: null })
  },
}

async function runJob(job: Job): Promise<void> {
  if (job.sessionId !== '' && (!state.viva || String(state.viva.startedAt) !== job.sessionId)) {
    set({ queue: setJob(state.queue, job.id, 'done', 'stale: belonged to an earlier session') })
    return
  }
  set({ queue: setJob(state.queue, job.id, 'running') })
  try {
    if (job.kind === 'report') {
      await actions.runReport()
    } else if (job.pointId && state.viva) {
      const viva = markAppealState(state.viva, job.pointId, { state: 'running' })
      set({ viva })
      const r = await adjudicate(viva, job.pointId)
      set({ viva: applyAppeal(state.viva ?? viva, job.pointId, r.verdict, r.source) })
    }
    set({ queue: setJob(state.queue, job.id, 'done') })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (state.viva && job.pointId) set({ viva: markAppealState(state.viva, job.pointId, { state: 'error', reason: message }) })
    set({ queue: setJob(state.queue, job.id, 'error', message) })
  }
}
