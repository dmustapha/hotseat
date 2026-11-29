// File: src/domain/ladder.ts
import type { Prompt, Rubric, RubricPoint } from './types'

export const MORE_TEXT = 'Anything else?'
export const MAX_PROBES = 6

export function openingPrompt(rubric: Rubric): Prompt {
  return { kind: 'open', pointId: null, text: `${rubric.topic}. Walk me through it, in your own words.` }
}

export function morePrompt(): Prompt {
  return { kind: 'more', pointId: null, text: MORE_TEXT }
}

/** Targeted prompt. When the student named the keyword the examiner says so and asks for the missing detail. */
export function targetedPrompt(point: RubricPoint, named: string | null): Prompt {
  const text = named ? `You named ${named}. ${point.cue}` : point.ask
  return { kind: 'targeted', pointId: point.id, text }
}

export function revealPrompt(point: RubricPoint): Prompt {
  return { kind: 'reveal', pointId: point.id, text: `Your own notes say: "${point.noteLine}"` }
}

export function donePrompt(): Prompt {
  return { kind: 'done', pointId: null, text: 'That is the viva. Read your mark sheet.' }
}
