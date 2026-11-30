// File: src/ai/reporter.ts
import { callFeature } from './hybrid'
import { parseModelObject } from './parse'
import { reportPrompt } from './prompts'
import { reportSchema } from './schemas'
import { citeItems, sessionStats, templatedReport } from '../domain/report'
import { pointById } from '../domain/viva'
import type { ReportDraft, ReportView } from '../domain/report'
import type { VivaState } from '../domain/types'

const SYSTEM = [
  'You write a short examiner\'s report for a student, using ONLY the session facts you are given.',
  'Every item must cite a pointId from the facts. Do not state any clinical fact of your own.',
  'summary is two sentences. Return at most 3 weaknesses and 3 strengths.',
].join('\n')

function facts(state: VivaState): string[] {
  return state.order
    .map(id => {
      const p = state.progress[id]
      const point = pointById(state, id)
      return `${id} | ${point.text} | status=${p.status} rung=${p.creditRung ?? 'none'} named=${p.namedWord ?? 'no'} hedged=${p.hedged}`
    })
}

export async function cloudReport(state: VivaState, isPrivate?: () => boolean): Promise<ReportView> {
  const prompt = reportPrompt(facts(state))
  const r = await callFeature({ feature: 'report', mode: 'prefer_in_cloud', schema: reportSchema, system: SYSTEM, prompt, isPrivate })
  const draft = parseModelObject(r.text, 'reporter') as Partial<ReportDraft>
  const { items, dropped } = citeItems({ summary: String(draft.summary ?? ''), items: Array.isArray(draft.items) ? draft.items : [] }, state)
  // The summary line is computed by code from the stats (a model sentence could not be cited); the model supplies only cited items.
  return { summary: templatedReport(state).summary, items, dropped, stats: sessionStats(state), origin: r.source === 'in_cloud' ? 'cloud' : 'on_device' }
}
