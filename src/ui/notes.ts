// File: src/ui/notes.ts
// Splits the student's notes into plain and receipt segments so the Rubric Card can highlight each source line.
export interface NoteSegment {
  text: string
  hit: boolean
}

export function highlightNotes(notes: string, receipts: string[]): NoteSegment[] {
  const spans = receipts
    .map(r => ({ start: notes.indexOf(r), len: r.length }))
    .filter(s => s.len > 0 && s.start >= 0)
    .sort((a, b) => a.start - b.start)
  const out: NoteSegment[] = []
  let at = 0
  spans.forEach(s => {
    if (s.start < at) return
    if (s.start > at) out.push({ text: notes.slice(at, s.start), hit: false })
    out.push({ text: notes.slice(s.start, s.start + s.len), hit: true })
    at = s.start + s.len
  })
  if (at < notes.length) out.push({ text: notes.slice(at), hit: false })
  return out
}
