// File: src/domain/limits.ts
// Input caps, set so every on-device marking prompt fits Gemini Nano's window with room for the reply.

/** Gemini Nano's context window on Chrome (tokens), as measured by the intel pass. */
export const ON_DEVICE_WINDOW_TOKENS = 9216
/** Tokens kept free for the model's JSON reply. */
export const REPLY_RESERVE_TOKENS = 1024
/** Notes sent to the forge (cloud only). Lines past the cap cannot become receipts. */
export const MAX_NOTES_CHARS = 12_000
/** One answer. A spoken viva answer is far shorter; 6000 characters stays inside the window even at one token per character. */
export const MAX_ANSWER_CHARS = 6_000
/** A forged point's fact, question or cue. "One short sentence"; longer is a model misbehaving. */
export const MAX_FIELD_CHARS = 300
/** A "You named X" word taken from the answer. */
export const MAX_NAMED_WORD_CHARS = 40
