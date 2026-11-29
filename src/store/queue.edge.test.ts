import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { KEYS } from './storage'
import { MAX_TRIES, clearDone, enqueue, loadQueue, resetTries, saveQueue, setJob, waiting } from './queue'

let data: Map<string, string>
beforeEach(() => {
  data = new Map()
  vi.stubGlobal('localStorage', { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) })
})
afterEach(() => vi.unstubAllGlobals())

describe('queue edges', () => {
  it('a job stops retrying itself after MAX_TRIES and waits for the Retry button', () => {
    let q = enqueue([], 'appeal', 'P6', 1)
    for (let i = 0; i < MAX_TRIES; i++) q = setJob(q, q[0].id, 'error', '429')
    expect(q[0].tries).toBe(MAX_TRIES)
    expect(waiting(q)).toHaveLength(0)
    const retried = resetTries(q)
    expect(retried[0]).toMatchObject({ tries: 0, status: 'queued' })
    expect(waiting(retried)).toHaveLength(1)
  })
  it('the same point with a different kind is a separate job, and a done job lets the point queue again', () => {
    let q = enqueue([], 'appeal', 'P6', 1)
    q = enqueue(q, 'report', 'P6', 2)
    expect(q).toHaveLength(2)
    q = setJob(q, q[0].id, 'done')
    expect(enqueue(q, 'appeal', 'P6', 3)).toHaveLength(3)
  })
  it('a session-less report job carries an empty session id and an "all" id', () => {
    const q = enqueue([], 'report', null, 5)
    expect(q[0].sessionId).toBe('')
    expect(q[0].id).toBe('report-all-5')
  })
  it('records the session on an appeal job', () => {
    expect(enqueue([], 'appeal', 'P2', 5, '123')[0].sessionId).toBe('123')
  })
  it('persists: a job that was running at reload comes back queued, never stuck running', () => {
    const q = setJob(enqueue([], 'appeal', 'P6', 1), 'appeal-P6-1', 'running')
    saveQueue(q)
    expect(data.has(KEYS.queue)).toBe(true)
    expect(loadQueue()[0].status).toBe('queued')
  })
  it('corrupt storage gives an empty queue', () => {
    data.set(KEYS.queue, '[[')
    expect(loadQueue()).toEqual([])
  })
  it('clearDone keeps queued and errored jobs', () => {
    let q = enqueue([], 'appeal', 'P1', 1)
    q = enqueue(q, 'appeal', 'P2', 2)
    q = setJob(q, q[0].id, 'done')
    q = setJob(q, q[1].id, 'error', 'x')
    expect(clearDone(q).map(j => j.status)).toEqual(['error'])
  })
  it('setJob on an unknown id changes nothing', () => {
    const q = enqueue([], 'appeal', 'P1', 1)
    expect(setJob(q, 'nope', 'done')).toEqual(q)
  })
})
