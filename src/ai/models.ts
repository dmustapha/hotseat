// File: src/ai/models.ts
// The cloud model ids, in one place. Every cloud feature uses CLOUD_MODEL; appeals read APPEALS_MODEL so they can be
// switched on their own. Moving appeals to 'gemini-3.8-flash' needs critique elevation E-1 approved and a fall back to
// CLOUD_MODEL on any 429; until then both are the same model.
export const CLOUD_MODEL = 'gemini-3.5-flash-lite'
export const APPEALS_MODEL = CLOUD_MODEL
