// File: src/ai/parse.ts

/**
 * Model text as a JSON object. Anything else (not JSON, null, a bare number, an array) is a plain Error that names the
 * caller, never the SyntaxError or TypeError text of the parser, because the screens show failure messages to the student.
 */
export function parseModelObject(text: unknown, who: string): Record<string, unknown> {
  let raw: unknown
  try {
    raw = JSON.parse(String(text))
  } catch {
    throw new Error(`The ${who} returned something that is not JSON.`)
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`The ${who} returned a reply in an unexpected shape.`)
  return raw as Record<string, unknown>
}
