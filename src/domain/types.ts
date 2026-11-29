// File: src/domain/types.ts
export type Source = 'on_device' | 'in_cloud'
export type Mode = 'prefer_on_device' | 'only_on_device' | 'only_in_cloud' | 'prefer_in_cloud'
export type Feature = 'forge' | 'marking' | 'appeal' | 'report'
export type Rung = 'unprompted' | 'probed' | 'prompted' | 'revealed'
export type Outcome = 'full' | 'paraphrase' | 'disputed' | 'none'
export type Polarity = 'affirms' | 'negates' | 'absent'

/** The examiner's direction check found the answer going the opposite way to the point on one term. */
export interface DirectionHold {
  wanted: 'give' | 'stop'
  said: 'give' | 'stop'
  term: string
}

/** One alternative-terms group. A trailing * means prefix match. All groups of a point must match. */
export interface AnchorGroup {
  terms: string[]
}

export interface RubricPoint {
  id: string
  /** The must-say fact as the student's notes state it. */
  text: string
  /** Verbatim line from the student's notes (the receipt). */
  noteLine: string
  /** Open question that tests the point without revealing it. */
  ask: string
  /** Narrowing prompt used when the student named the keyword without the detail. */
  cue: string
  groups: AnchorGroup[]
}

export interface Rubric {
  id: string
  topic: string
  /** True until the owner signs the content. Seed topics are always draft. */
  draft: boolean
  notes: string
  points: RubricPoint[]
  /** How many forged points failed their receipts and were dropped. */
  dropped: number
  forgedBy: Source | 'seed'
}

export interface Verdict {
  credited: boolean
  quote: string
  polarity: Polarity
}

export interface Graded {
  pointId: string
  /** null when no model voted (Nano missing and the cloud call failed). */
  verdict: Verdict | null
  source: Source | null
}

export type AppealState = 'none' | 'queued' | 'running' | 'upheld' | 'denied' | 'error' | 'locked'

export interface Appeal {
  state: AppealState
  quote: string | null
  reason: string | null
  source: Source | null
}

export type PointStatus = 'open' | 'credited' | 'disputed' | 'revealed' | 'skipped'

export interface PointProgress {
  pointId: string
  status: PointStatus
  credit: number
  creditRung: Rung | null
  /** Rung in force when the point was first disputed (decides appeal credit). */
  rungAtDispute: Rung | null
  outcome: Outcome | null
  quote: string | null
  source: Source | null
  hedged: boolean
  /** A keyword the student said without the required detail. */
  namedWord: string | null
  /** The model said credited but its quote is not in the answer: NO QUOTE, NO MARK. */
  refusedClaim: boolean
  /** Set when the answer goes the opposite way to the point (say give vs stop): never credited by agreement. */
  directionHold: DirectionHold | null
  appeal: Appeal
}

export type PromptKind = 'open' | 'more' | 'targeted' | 'reveal' | 'done'

export interface Prompt {
  kind: PromptKind
  pointId: string | null
  text: string
}

export interface Turn {
  index: number
  promptKind: PromptKind
  pointId: string | null
  answer: string
  /** Words the student corrected in the live transcript before marking. */
  editedWords: number
  at: number
}

export interface VivaState {
  rubric: Rubric
  order: string[]
  progress: Record<string, PointProgress>
  prompt: Prompt
  turns: Turn[]
  probes: number
  /** Session id: queued jobs carry it so a stale job never runs against a newer session. */
  startedAt: number
}

export interface AppealVerdict {
  verdict: 'upheld' | 'denied'
  quote: string
  polarity: Polarity
  reason: string
}

export interface RouteEvent {
  feature: Feature
  mode: Mode
  source: Source
  ms: number
  /** Approximate UTF-8 bytes sent to and from the cloud. 0 for on-device calls. */
  bytes: number
  at: number
}

export interface LedgerEntry {
  topicId: string
  pointId: string
  /** Leitner box 0 to 4. */
  box: number
  /** Day number (days since epoch) when the point is next due. */
  dueDay: number
  lastRung: Rung | null
}

export interface CheckResult {
  answerLabel: string
  pointId: string
  truth: boolean
  codeYes: boolean
  nanoYes: boolean
  nanoVerified: boolean
  outcome: Outcome
}
