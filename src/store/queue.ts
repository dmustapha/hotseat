// File: src/store/queue.ts
import { KEYS, load, save } from './storage'

export type JobKind = 'appeal' | 'report'
export type JobStatus = 'queued' | 'running' | 'done' | 'error'

export interface Job {
  id: string
  kind: JobKind
  pointId: string | null
  /** Session the job belongs to (VivaState.startedAt as a string); empty for session-less jobs. */
  sessionId: string
  /** Attempts so far; a job stops retrying itself after MAX_TRIES and waits for the Retry button. */
  tries: number
  status: JobStatus
  createdAt: number
  error: string | null
}

/** Stored data from an older build may have any shape: anything that is not a list of jobs is treated as empty. */
const STATUSES: JobStatus[] = ['queued', 'running', 'done', 'error']
const isJob = (j: unknown): j is Job =>
  typeof j === 'object' && j !== null && typeof (j as Job).id === 'string' && typeof (j as Job).kind === 'string' && STATUSES.includes((j as Job).status)
export const loadQueue = (): Job[] => {
  const raw = load<unknown>(KEYS.queue, [])
  return (Array.isArray(raw) ? raw.filter(isJob) : []).map(j => (j.status === 'running' ? { ...j, status: 'queued' as const } : j))
}
export const saveQueue = (jobs: Job[]): boolean => save(KEYS.queue, jobs)

/** One try plus four retries on the backoff in session-store (RETRY_DELAYS_MS), about 30 s in all. */
export const MAX_TRIES = 5

export const waiting = (jobs: Job[]): Job[] => jobs.filter(j => j.status === 'queued' || (j.status === 'error' && j.tries < MAX_TRIES))

/** The Retry button: give every errored job a fresh set of tries. */
export const resetTries = (jobs: Job[]): Job[] => jobs.map(j => (j.status === 'error' ? { ...j, tries: 0, status: 'queued' as const } : j))

/** Add a job unless an identical one is already waiting or running (a running one that fails goes back to waiting by itself). */
export function enqueue(jobs: Job[], kind: JobKind, pointId: string | null, now: number, sessionId = ''): Job[] {
  const live = [...waiting(jobs), ...jobs.filter(j => j.status === 'running')]
  if (live.some(j => j.kind === kind && j.pointId === pointId && j.sessionId === sessionId)) return jobs
  return [...jobs, { id: `${kind}-${pointId ?? 'all'}-${now}`, kind, pointId, sessionId, tries: 0, status: 'queued', createdAt: now, error: null }]
}

export function setJob(jobs: Job[], id: string, status: JobStatus, error: string | null = null): Job[] {
  return jobs.map(j => (j.id === id ? { ...j, status, error, tries: status === 'error' ? j.tries + 1 : j.tries } : j))
}

export const clearDone = (jobs: Job[]): Job[] => jobs.filter(j => j.status !== 'done')
