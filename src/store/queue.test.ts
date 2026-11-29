// File: src/store/queue.test.ts
import { describe, expect, it } from 'vitest'
import { clearDone, enqueue, setJob, waiting } from './queue'

describe('queue', () => {
  it('does not enqueue a duplicate waiting job', () => {
    const q1 = enqueue([], 'appeal', 'P6', 1)
    expect(enqueue(q1, 'appeal', 'P6', 2)).toHaveLength(1)
    expect(enqueue(q1, 'appeal', 'P2', 2)).toHaveLength(2)
  })
  it('keeps errored jobs waiting for a retry and clears done jobs', () => {
    let q = enqueue([], 'appeal', 'P6', 1)
    q = setJob(q, q[0].id, 'error', '429')
    expect(waiting(q)).toHaveLength(1)
    q = setJob(q, q[0].id, 'done')
    expect(waiting(q)).toHaveLength(0)
    expect(clearDone(q)).toHaveLength(0)
  })
})
