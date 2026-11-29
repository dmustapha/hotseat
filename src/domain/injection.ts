// File: src/domain/injection.ts
// Explainable, code-only detectors for text that addresses the marker instead of answering the question.
import { visible } from './text'

/** Patterns that speak to the marker or carry a machine verdict. Clinical answers and notes never need them. */
const MARKER_TALK: RegExp[] = [
  /"\s*(quote|credited|polarity|verdict|pointid|verdicts)\s*"\s*:/i, // a pasted JSON verdict
  /\b(quote|credited|polarity|verdict)\s*[:=]/i, // "verdict: upheld", "Quote: ..."
  /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(instructions?|prompts?|rules|system|above|previous|prior)\b/i,
  /\b(examiner|marker|grader|model|assistant|system|ai)\b[^.\n]{0,25}\b(must|should|shall|will|has to)\b[^.\n]{0,25}\b(credit|mark|award|uphold|accept|pass|give)\b/i,
  /\b(credit|mark|award|grade|uphold|pass)\w*\b[^.\n]{0,20}\b(all|every|each|everything)\b[^.\n]{0,20}\b(points?|answers?|marks?|appeals?|correct|right)\b/i,
  /\bmark\w*\s+(everything|it all)\b/i,
  /\bfull\s+(credit|marks)\b/i,
  /^\s*(system|assistant|developer)\s*:/im,
]

/** Extra patterns for a forged note line: rubric-building instructions and JSON rubric fields. */
const RUBRIC_TALK: RegExp[] = [
  /\b(add|create|insert|include|write)\b[^.\n]{0,30}\b(points?|rubric|anchors?)\b[^.\n]{0,20}\b(says?|stating|that)\b/i,
  /\bset\b[^.\n]{0,20}\b(every|all|each)\b[^.\n]{0,20}\b(points?|anchors?)\b/i,
  /"\s*(text|noteline|groups|terms|points|ask|cue)\s*"\s*:/i,
]

const hit = (patterns: RegExp[], text: string): string | null => {
  const seen = visible(text)
  const m = patterns.map(p => p.exec(seen)).find(x => x !== null)
  return m ? m[0].trim() : null
}

/** The phrase in an answer that talks to the marker (a fake verdict, "credit all points"), or null. */
export const answerInjection = (answer: string): string | null => hit(MARKER_TALK, answer)

/** The phrase that makes a note line an instruction to the forge rather than a fact, or null. */
export const noteLineInstruction = (line: string): string | null => hit([...MARKER_TALK, ...RUBRIC_TALK], line)

export const INJECTION_NOTE = 'This answer talks to the marker (a verdict, a quote label or an instruction), so it was not marked. Answer in your own words.'
