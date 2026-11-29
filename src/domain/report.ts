// File: src/domain/report.ts
import { anchorsMatch } from './anchors'
import { pointById, transcriptOf } from './viva'
import type { VivaState } from './types'

export interface ReportItem {
  kind: 'strength' | 'weakness'
  text: string
  pointId: string
}
export interface CitedItem extends ReportItem {
  noteLine: string
}
export interface ReportDraft {
  summary: string
  items: ReportItem[]
}
export interface SessionStats {
  total: number
  credited: number
  unprompted: number
  probed: number
  prompted: number
  disputed: number
  revealed: number
  skipped: number
  bluffs: number
  hedges: number
}
export interface ReportView {
  summary: string
  items: CitedItem[]
  dropped: number
  stats: SessionStats
  origin: 'cloud' | 'on_device' | 'templated'
}

export function sessionStats(state: VivaState): SessionStats {
  const ps = state.order.map(id => state.progress[id])
  const count = (f: (p: (typeof ps)[number]) => boolean): number => ps.filter(f).length
  return {
    total: ps.length,
    credited: count(p => p.status === 'credited'),
    unprompted: count(p => p.creditRung === 'unprompted'),
    probed: count(p => p.creditRung === 'probed'),
    prompted: count(p => p.creditRung === 'prompted'),
    disputed: count(p => p.status === 'disputed'),
    revealed: count(p => p.status === 'revealed'),
    skipped: count(p => p.status === 'skipped'),
    bluffs: count(p => p.namedWord !== null || (p.outcome === 'none' && p.refusedClaim)),
    hedges: count(p => p.hedged),
  }
}

/** Keep only items citing a real point; attach the student's own note line. Uncited sentences are dropped. */
export function citeItems(draft: ReportDraft, state: VivaState): { items: CitedItem[]; dropped: number } {
  const items: CitedItem[] = []
  let dropped = 0
  draft.items.forEach(item => {
    // Model output: a null item or a non-string field is dropped, never thrown.
    const usable = typeof item?.pointId === 'string' && typeof item?.text === 'string' && (item.kind === 'strength' || item.kind === 'weakness')
    if (!usable || !state.order.includes(item.pointId) || item.text.trim().length === 0) {
      dropped += 1
      return
    }
    items.push({ ...item, noteLine: pointById(state, item.pointId).noteLine })
  })
  return { items, dropped }
}

/** Deterministic report that needs no network. Every sentence cites a note line. */
export function templatedReport(state: VivaState): ReportView {
  const stats = sessionStats(state)
  const items: CitedItem[] = []
  state.order.forEach(id => {
    const p = state.progress[id]
    const point = pointById(state, id)
    if (p.status === 'credited' && p.creditRung === 'unprompted') {
      items.push({ kind: 'strength', pointId: id, noteLine: point.noteLine, text: `You gave this unprompted: ${point.text}.` })
    }
  })
  const weak = state.order.filter(id => state.progress[id].status !== 'credited' || state.progress[id].creditRung !== 'unprompted')
  weak.slice(0, 3).forEach(id => {
    const point = pointById(state, id)
    const p = state.progress[id]
    const how = p.namedWord ? `You named "${p.namedWord}" without the required detail.` : 'You did not reach this one unprompted.'
    items.push({ kind: 'weakness', pointId: id, noteLine: point.noteLine, text: `${how} ${point.text}.` })
  })
  const summary = `${stats.credited} of ${stats.total} points credited, ${stats.unprompted} unprompted, ${stats.probed} after a probe, ${stats.prompted} after a prompt. Bluffs ${stats.bluffs}, hedges ${stats.hedges}, disputed ${stats.disputed}.`
  return { summary, items, dropped: 0, stats, origin: 'templated' }
}

/** Does the answer text (for the transcript) match all anchors of a point? Used by report prompts. */
export function pointCovered(state: VivaState, pointId: string): boolean {
  return anchorsMatch(pointById(state, pointId), transcriptOf(state))
}
