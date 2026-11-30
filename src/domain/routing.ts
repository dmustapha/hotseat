// File: src/domain/routing.ts
import type { Feature, Mode, PointProgress, RouteEvent } from './types'

export interface FeaturePolicy {
  feature: Feature
  label: string
  mode: Mode
  /** Mode under the "never send my answers" switch, or locked when the feature would send answers. */
  privacyMode: Mode | 'locked'
  offline: string
  noNano: string
}

export const POLICY: FeaturePolicy[] = [
  { feature: 'forge', label: 'Rubric Forge', mode: 'only_in_cloud', privacyMode: 'only_in_cloud', offline: 'locks; seed topic and saved rubric still work', noNano: 'unchanged (cloud)' },
  { feature: 'marking', label: 'Marking', mode: 'prefer_on_device', privacyMode: 'only_on_device', offline: 'works on the laptop', noNano: 'one batched cloud call, chip says in the cloud' },
  { feature: 'appeal', label: 'Appeals', mode: 'only_in_cloud', privacyMode: 'locked', offline: 'queued in the Data Window', noNano: 'unchanged (cloud)' },
  { feature: 'report', label: "Examiner's Report", mode: 'prefer_in_cloud', privacyMode: 'locked', offline: 'templated offline twin', noNano: 'unchanged (cloud)' },
]

export function policyFor(feature: Feature): FeaturePolicy {
  const p = POLICY.find(x => x.feature === feature)
  if (!p) throw new Error(`No policy for ${feature}`)
  return p
}

export function effectiveMode(feature: Feature, privacy: boolean): Mode | 'locked' {
  const p = policyFor(feature)
  return privacy ? p.privacyMode : p.mode
}

export interface RouteSummary {
  last: Partial<Record<Feature, RouteEvent>>
  cloudCalls: number
  deviceCalls: number
  cloudBytes: number
}

export function summariseRoutes(events: RouteEvent[]): RouteSummary {
  const s: RouteSummary = { last: {}, cloudCalls: 0, deviceCalls: 0, cloudBytes: 0 }
  events.forEach(e => {
    s.last[e.feature] = e
    if (e.source === 'in_cloud') {
      s.cloudCalls += 1
      s.cloudBytes += e.bytes
    } else {
      s.deviceCalls += 1
    }
  })
  return s
}

/** The plain-language answer to "why did this go to the cloud". */
export function whyCloud(progress: PointProgress[], onLaptop = true): string {
  const sent = progress.filter(p => ['running', 'upheld', 'denied', 'error'].includes(p.appeal.state)).length
  const waiting = progress.filter(p => p.appeal.state === 'queued').length
  if (sent === 0 && waiting === 0) return onLaptop ? 'Every mark so far was decided on this laptop.' : 'Marking runs in the cloud on this machine, because Gemini Nano is not available here.'
  const plural = (n: number): string => `${n} point${n === 1 ? '' : 's'}`
  const parts = [sent > 0 ? `${plural(sent)} went to the cloud` : '', waiting > 0 ? `${plural(waiting)} waiting for data` : ''].filter(Boolean)
  return `${parts.join(', ')}: keyword code and the ${onLaptop ? 'local' : 'cloud'} model disagreed.`
}
