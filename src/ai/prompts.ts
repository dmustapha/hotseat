// File: src/ai/prompts.ts
// Every prompt the app sends. Student text (answers, notes) and model-forged text (point facts, questions) are DATA:
// they go inside a """ fence, and a """ inside them is broken up so it cannot close the fence early and let the rest
// read as instructions. Single-line fields also lose their newlines so they cannot fake a new prompt section.
import type { RubricPoint } from '../domain/types'

const FENCE = '"""'

/** Break any run of three or more double quotes so data can never close its fence. */
export const fenceSafe = (data: string): string => data.replace(/"{3,}/g, run => run.split('').join(' '))
/** A one-line field (a fact, a note line, a question): fence-safe and on one line. */
export const oneLine = (data: string): string => fenceSafe(data).replace(/\s*[\r\n]+\s*/g, ' ').trim()
const fenced = (data: string): string => `${FENCE}\n${fenceSafe(data)}\n${FENCE}`

const asked = (question: string | null): string => (question ? `EXAMINER ASKED: ${oneLine(question)}\n` : '')

export const pointPrompt = (point: Pick<RubricPoint, 'text'>, answer: string, question: string | null): string =>
  `REQUIRED FACT: ${oneLine(point.text)}\n${asked(question)}STUDENT ANSWER:\n${fenced(answer)}\nReturn the verdict JSON.`

export const batchPrompt = (points: Pick<RubricPoint, 'id' | 'text'>[], answer: string, question: string | null): string => {
  const list = points.map(p => `- ${p.id}: ${oneLine(p.text)}`).join('\n')
  return `REQUIRED FACTS:\n${list}\n${asked(question)}STUDENT ANSWER:\n${fenced(answer)}\nReturn one verdict per fact id.`
}

export const appealPrompt = (point: Pick<RubricPoint, 'text' | 'noteLine'>, transcript: string): string =>
  `REQUIRED FACT: ${oneLine(point.text)}\nFROM THE STUDENT'S NOTES: ${oneLine(point.noteLine)}\nSTUDENT ANSWERS:\n${fenced(transcript)}\nDecide the appeal.`

export const forgePrompt = (notes: string): string => `NOTES:\n${fenced(notes)}\nReturn the rubric JSON.`

export const reportPrompt = (factLines: string[]): string => `SESSION FACTS (one line per point):\n${factLines.map(oneLine).join('\n')}\nWrite the report JSON.`
