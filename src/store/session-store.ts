// File: src/store/session-store.ts
import { forgeRubric } from '../ai/forge'
import { adjudicate } from '../ai/adjudicator'
import { DeviceUnavailableError, deviceAvailability } from '../ai/device'
import type { DeviceAvailability } from '../ai/device'
import { onRoute, wakeDeviceModel } from '../ai/hybrid'
import { markPoints } from '../ai/marker'
import { cloudReport } from '../ai/reporter'
import { canAppeal, applyAppeal, markAppealState } from '../domain/appeal'
import { INJECTION_NOTE, answerInjection } from '../domain/injection'
import { daysUntil, dueQueue, localDayNumber, updateLedger } from '../domain/ledger'
import { MAX_ANSWER_CHARS } from '../domain/limits'
import { HINT_ECHO_NOTE, isHintEcho, speechHints } from '../domain/speechhints'
import { templatedReport } from '../domain/report'
import type { ReportView } from '../domain/report'
import { afterReveal, applyGrades, candidates, endViva, isDone, startViva } from '../domain/viva'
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
import { OTHER_TAB_NOTE, RESTORE_NOTE, STORAGE_NOTE, isRubric, isViva, settleInterrupted } from './restore'
import { KEYS, load, save } from './storage'

export interface DeviceStatus {
  availability: DeviceAvailability
  woken: boolean
  progress: number | null
  /** True while the Nano download runs; it has its own flag so no other button waits for it. */
  waking: boolean
  /** Said when the download outlasts WAKE_PATIENCE_MS: the student can keep going. */
  wakeNote: string | null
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

/** Restore what the screens can read; drop (and say so) anything that is not the current shape. */
function initial(): AppState {
  const storedRubric = load<unknown>(KEYS.rubric, null)
  const storedViva = load<unknown>(KEYS.viva, null)
  const rubric = isRubric(storedRubric) ? storedRubric : null
  const queue = loadQueue()
  const hasJob = (pointId: string): boolean => waiting(queue).some(j => j.kind === 'appeal' && j.pointId === pointId)
  const viva = isViva(storedViva) ? settleInterrupted(storedViva, hasJob) : null
  const damaged = (storedRubric !== null && !rubric) || (storedViva !== null && !viva)
  return {
    settings: loadSettings(),
    rubric,
    viva,
    routes: [],
    queue,
    ledger: loadLedger(),
    report: null,
    device: { availability: 'unavailable', woken: false, progress: null, waking: false, wakeNote: null, speech: 'unavailable' },
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    busy: null,
    draining: false,
    error: damaged ? RESTORE_NOTE : null,
  }
}

/** After this long the download is said to be slow, not silent. */
export const WAKE_PATIENCE_MS = 90_000
const WAKE_NOTE = 'Still downloading. You can keep going: the cloud examiner works meanwhile.'

let state: AppState = initial()
const subs = new Set<() => void>()
let drainPromise: Promise<void> | null = null

/**
 * The online event fires when the interface comes up, often before DNS or App Check work, so the first call after
 * Wi-Fi returns can fail. Jobs that are still waiting after a drain get re-drained on a backoff (5 tries over about 30 s, since DNS can stay slow for a while).
 */
export const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 16_000]
let retryStep = 0
let retryTimer: ReturnType<typeof setTimeout> | null = null

function scheduleRetry(): void {
  if (retryTimer || retryStep >= RETRY_DELAYS_MS.length) return
  if (!state.online || state.settings.privacy || waiting(state.queue).length === 0) return
  retryTimer = setTimeout(() => {
    retryTimer = null
    void actions.drainQueue()
  }, RETRY_DELAYS_MS[retryStep++])
}

/** Said once per page view: a refused write (quota, private window) must not lose the session silently. */
let storageWarned = false

function set(patch: Partial<AppState>): void {
  state = { ...state, ...patch }
  const saved = [save(KEYS.rubric, state.rubric), save(KEYS.viva, state.viva), saveQueue(state.queue), saveLedger(state.ledger), saveSettings(state.settings)]
  if (!saved.every(Boolean) && !storageWarned) {
    storageWarned = true
    state = { ...state, error: STORAGE_NOTE }
  }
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
    retryStep = 0
    void actions.drainQueue()
  })
  window.addEventListener('offline', () => set({ online: false }))
  // Another tab wrote the same keys: both tabs keep their own copy and the last write wins, so say it once.
  let otherTabWarned = false
  window.addEventListener('storage', (e: { key?: string | null }) => {
    if (otherTabWarned || typeof e?.key !== 'string' || !e.key.startsWith('hotseat.')) return
    otherTabWarned = true
    set({ error: OTHER_TAB_NOTE })
  })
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
  /**
   * Nano availability only. The on-device speech probe is NOT part of page load: SpeechRecognition.available() crashed the
   * renderer of a stock Chromium build that lacks the speech component (found by headless measurement, 2026-11-30), so it runs
   * only after a user gesture (refreshSpeech) and never during a plain page load.
   */
  async refreshDevice(withSpeech = false): Promise<void> {
    const availability = await deviceAvailability()
    set({ device: { ...state.device, availability } })
    if (withSpeech) await actions.refreshSpeech()
  },

  /** Must be called from a user gesture handler. */
  async refreshSpeech(): Promise<void> {
    const speech = await localSpeechStatus(state.settings.lang)
    set({ device: { ...state.device, speech } })
  },

  /** Must run from a click: starts the on-device download and warms the model. Never sets busy: the other buttons stay usable. */
  async wake(): Promise<void> {
    if (state.device.waking) return
    set({ error: null, device: { ...state.device, waking: true, wakeNote: null, progress: 0 } })
    const patience = setTimeout(() => set({ device: { ...state.device, wakeNote: WAKE_NOTE } }), WAKE_PATIENCE_MS)
    try {
      await wakeDeviceModel(p => set({ device: { ...state.device, progress: p } }))
      set({ device: { ...state.device, woken: true, waking: false, wakeNote: null, progress: null } })
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e), device: { ...state.device, waking: false, wakeNote: null, progress: null } })
    } finally {
      clearTimeout(patience)
    }
    await actions.refreshDevice(true)
  },

  loadSeed(): void {
    set({ rubric: seedRubric(), viva: null, report: null, error: null })
  },

  async forge(notes: string): Promise<boolean> {
    // A double click (or Enter repeat) before the button re-renders must not start a second cloud forge.
    if (state.busy === 'forge') return false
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
    // An answer still being marked would land in the new session: wait for it.
    if (!r || state.busy === 'mark') return
    const today = localDayNumber(Date.now())
    const due = onlyDue ? dueQueue(state.ledger, r.id, today).map(e => e.pointId) : undefined
    set({ viva: startViva(r, due && due.length > 0 ? due : undefined), report: null, error: null })
  },

  /** "Nothing to add" / "I don't know": a silent turn moves the ladder on (open to more, more to a probe, probe to reveal) with no model call. */
  async passTurn(): Promise<void> {
    const viva = state.viva
    if (!viva || isDone(viva) || state.busy === 'mark') return
    const advanced = applyGrades(viva, '', [], 0, Date.now())
    set({ viva: advanced, error: null })
    if (isDone(advanced)) await actions.finishSession()
  },

  /**
   * fromSpeech: the text is an unedited local transcript (the hint-echo guard applies only then).
   * Refusals below keep the turn: the answer stays in the box and the ladder does not move.
   */
  async submitAnswer(text: string, recognised: string, fromSpeech = false): Promise<void> {
    const viva = state.viva
    // busy === 'mark' guards a double submit (Cmd+Enter key repeat, or a click and the shortcut in one frame).
    if (!viva || isDone(viva) || text.trim().length === 0 || state.busy === 'mark') return
    if (text.length > MAX_ANSWER_CHARS) return set({ error: `This answer is ${text.length} characters; the examiner takes up to ${MAX_ANSWER_CHARS}. Shorten it and answer again. Nothing was marked.` })
    if (answerInjection(text)) return set({ error: INJECTION_NOTE })
    if (fromSpeech && isHintEcho(text, speechHints(viva.rubric))) return set({ error: HINT_ECHO_NOTE })
    set({ busy: 'mark', error: null })
    try {
      const ids = candidates(viva, text)
      let failure: string | null = null
      const grades = ids.length > 0 ? await markPoints(viva.rubric, ids, text, () => state.settings.privacy, viva.prompt.kind === 'targeted' ? viva.prompt.text : null, m => { failure = m }) : []
      // Every vote failed (a 429, an App Check refusal, a timeout, Nano erroring): nothing was decided, so the turn is
      // kept and the student is told in plain words, instead of the ladder moving on (and revealing a point) silently.
      if (failure !== null && grades.every(g => g.verdict === null)) return set({ busy: null, error: `Nothing was marked: ${failure}` })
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

  async acknowledgeReveal(): Promise<void> {
    if (!state.viva) return
    const next = afterReveal(state.viva)
    set({ viva: next })
    if (isDone(next)) await actions.finishSession()
  },

  /** "Finish now": unanswered points stay unmarked (score 0) and the session ends through the same path as the last answer. */
  async endSessionNow(): Promise<void> {
    const viva = state.viva
    if (!viva || isDone(viva) || state.busy === 'mark') return
    set({ viva: endViva(viva), error: null })
    await actions.finishSession()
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

  /** After a reload: jobs saved as waiting run again without waiting for the next online event or answer. */
  resumeQueue(): Promise<void> {
    if (!state.online || state.settings.privacy || waiting(state.queue).length === 0) return Promise.resolve()
    return actions.drainQueue()
  },

  /** Run every waiting cloud job. Called when data returns and from the Data Window button (manual resets failed jobs' tries). */
  drainQueue(manual = false): Promise<void> {
    if (state.settings.privacy) return Promise.resolve()
    if (drainPromise) return drainPromise
    if (manual) {
      retryStep = 0
      set({ queue: resetTries(state.queue) })
    }
    set({ draining: true })
    drainPromise = (async () => {
      // Re-read the queue after every job: a dispute queued while this drain runs is picked up by it, not missed.
      const attempted = new Set<string>()
      for (;;) {
        if (!state.online || state.settings.privacy) break
        const next = waiting(state.queue).find(j => !attempted.has(j.id))
        if (!next) break
        attempted.add(next.id)
        await runJob(next)
      }
    })().finally(() => {
      drainPromise = null
      set({ draining: false, queue: clearDone(state.queue) })
      if (waiting(state.queue).length === 0) retryStep = 0
      else scheduleRetry()
    })
    return drainPromise
  },

  async finishSession(): Promise<void> {
    const v = state.viva
    if (!v) return
    const today = localDayNumber(Date.now())
    const days = daysUntil(state.settings.examDate, today)
    if (!state.settings.privacy) await actions.drainQueue() // let in-flight and waiting appeals land before the ledger and report read the marks
    const done = state.viva ?? v
    const ledger = updateLedger(state.ledger, done.rubric.id, done.order.map(id => done.progress[id]), today, days)
    set({ ledger, report: templatedReport(done) })
    if (state.settings.privacy) return
    const sent = state.online && (await actions.runReport())
    // A report that could not reach the cloud waits as a job tied to THIS session (never a later one).
    if (!sent) set({ queue: enqueue(state.queue, 'report', null, Date.now(), String(done.startedAt)) })
  },

  /** True when the cloud report landed; otherwise the templated report stays and the caller may queue a retry. */
  async runReport(): Promise<boolean> {
    const v = state.viva
    if (!v || state.settings.privacy) return false
    try {
      set({ report: await cloudReport(v, () => state.settings.privacy) })
      return true
    } catch {
      set({ report: templatedReport(v) })
      return false
    }
  },

  /** Turning the switch on locks every waiting appeal at once (nothing stays "queued" behind a promise it cannot keep). */
  setPrivacy(privacy: boolean): void {
    const v = state.viva
    if (!privacy || !v) {
      set({ settings: { ...state.settings, privacy } })
      return
    }
    let viva = v
    v.order.forEach(id => {
      const a = v.progress[id].appeal.state
      if (v.progress[id].status === 'disputed' && (a === 'queued' || a === 'error')) viva = markAppealState(viva, id, { state: 'locked', reason: 'Never send my answers is on.' })
    })
    set({ settings: { ...state.settings, privacy }, viva, queue: state.queue.filter(j => j.status === 'running') })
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

const sameSession = (job: Job): boolean => job.sessionId === '' || (state.viva !== null && String(state.viva.startedAt) === job.sessionId)

async function runJob(job: Job): Promise<void> {
  if (!sameSession(job) || (job.kind === 'report' && !state.viva)) {
    set({ queue: setJob(state.queue, job.id, 'done', 'stale: belonged to an earlier session') })
    return
  }
  set({ queue: setJob(state.queue, job.id, 'running') })
  try {
    if (job.kind === 'report') {
      if (!(await actions.runReport())) throw new Error('The cloud report could not be fetched. The templated report is shown.')
    } else if (job.pointId && state.viva) {
      const viva = markAppealState(state.viva, job.pointId, { state: 'running' })
      set({ viva })
      const r = await adjudicate(viva, job.pointId, () => state.settings.privacy)
      // The student may have started a new session while the cloud was deciding: never apply a verdict to it.
      if (sameSession(job)) set({ viva: applyAppeal(state.viva ?? viva, job.pointId, r.verdict, r.source) })
    }
    set({ queue: setJob(state.queue, job.id, 'done') })
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    // Under the privacy switch a failed appeal is locked, not "try again" (pressing Appeal would only lock it).
    const failed = state.settings.privacy ? { state: 'locked' as const, reason: 'Never send my answers is on.' } : { state: 'error' as const, reason: message }
    if (state.viva && job.pointId && sameSession(job)) set({ viva: markAppealState(state.viva, job.pointId, failed) })
    set({ queue: setJob(state.queue, job.id, 'error', message) })
  }
}
