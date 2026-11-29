// File: src/domain/ledger.ts
import type { LedgerEntry, PointProgress, Rung } from './types'

export const MAX_BOX = 4
export const BASE_INTERVAL_DAYS = [1, 2, 4, 7, 14]
export const MS_PER_DAY = 86_400_000

export const dayNumber = (ms: number): number => Math.floor(ms / MS_PER_DAY)

/** Interval for a box, squeezed so every box comes due at least once before the exam. */
export function intervalFor(box: number, daysToExam: number | null): number {
  const base = BASE_INTERVAL_DAYS[Math.min(Math.max(box, 0), MAX_BOX)]
  if (daysToExam === null) return base
  return Math.max(1, Math.min(base, Math.floor(daysToExam / 2)))
}

/** A point climbs a box only when credited unprompted; any other result sends it back to box 0. */
export function updateLedger(
  entries: LedgerEntry[],
  topicId: string,
  progress: PointProgress[],
  today: number,
  daysToExam: number | null,
): LedgerEntry[] {
  const byId = new Map(entries.filter(e => e.topicId === topicId).map(e => [e.pointId, e]))
  const ids = new Set(progress.map(p => p.pointId))
  const rest = entries.filter(e => !(e.topicId === topicId && ids.has(e.pointId)))
  const updated = progress.map(p => {
    const prev = byId.get(p.pointId)
    const hit = p.status === 'credited' && p.creditRung === 'unprompted'
    const box = hit ? Math.min((prev?.box ?? 0) + 1, MAX_BOX) : 0
    const lastRung: Rung | null = p.creditRung
    return { topicId, pointId: p.pointId, box, dueDay: today + intervalFor(box, daysToExam), lastRung }
  })
  return [...rest, ...updated]
}

/** Tomorrow's queue: points due today or earlier for this topic, lowest box first. */
export function dueQueue(entries: LedgerEntry[], topicId: string, today: number): LedgerEntry[] {
  return entries
    .filter(e => e.topicId === topicId && e.dueDay <= today)
    .sort((a, b) => a.box - b.box || a.dueDay - b.dueDay)
}

export function daysUntil(examDateIso: string | null, today: number): number | null {
  if (!examDateIso) return null
  const ms = Date.parse(examDateIso)
  return Number.isNaN(ms) ? null : Math.max(0, dayNumber(ms) - today)
}
