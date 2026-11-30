// File: src/domain/script.ts
// Splits the student's own answer into plain, credited-quote and named-not-answered runs, for the marked-script view.
// Pure and total: the segments always join back to the transcript exactly, nothing is invented, nothing overlaps.
export type ScriptKind = 'plain' | 'quote' | 'named'
export interface ScriptSegment {
  text: string
  kind: ScriptKind
}

interface Range {
  start: number
  end: number
  kind: 'quote' | 'named'
}

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A pattern that ignores case and treats any run of whitespace as one space. */
function phrasePattern(phrase: string, wholeWord: boolean): RegExp | null {
  const words = phrase.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return null
  const body = words.map(escapeRegex).join('\\s+')
  const edge = '[\\p{L}\\p{N}]'
  return new RegExp(wholeWord ? `(?<!${edge})${body}(?!${edge})` : body, 'iu')
}

function findFirst(transcript: string, phrase: unknown, kind: Range['kind']): Range | null {
  if (typeof phrase !== 'string') return null
  const re = phrasePattern(phrase, kind === 'named')
  const hit = re?.exec(transcript)
  return hit ? { start: hit.index, end: hit.index + hit[0].length, kind } : null
}

/** Earlier start wins; a later range is clipped to what is left, or dropped when nothing is. Quotes beat named words on a tie. */
function resolveOverlaps(ranges: Range[]): Range[] {
  const sorted = [...ranges].sort((a, b) => a.start - b.start || (a.kind === b.kind ? b.end - a.end : a.kind === 'quote' ? -1 : 1))
  const out: Range[] = []
  let cursor = 0
  for (const r of sorted) {
    const start = Math.max(r.start, cursor)
    if (start >= r.end) continue
    out.push({ ...r, start })
    cursor = r.end
  }
  return out
}

export function segmentScript(transcript: string | null | undefined, quotes: readonly (string | null | undefined)[] | null | undefined, namedWords: readonly (string | null | undefined)[] | null | undefined): ScriptSegment[] {
  if (typeof transcript !== 'string' || transcript.length === 0) return []
  const found = [
    ...(quotes ?? []).map(q => findFirst(transcript, q, 'quote')),
    ...(namedWords ?? []).map(w => findFirst(transcript, w, 'named')),
  ].filter((r): r is Range => r !== null)
  const segments: ScriptSegment[] = []
  let at = 0
  for (const r of resolveOverlaps(found)) {
    if (r.start > at) segments.push({ text: transcript.slice(at, r.start), kind: 'plain' })
    segments.push({ text: transcript.slice(r.start, r.end), kind: r.kind })
    at = r.end
  }
  if (at < transcript.length) segments.push({ text: transcript.slice(at), kind: 'plain' })
  return segments
}
