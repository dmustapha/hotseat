// File: src/ai/schemas.ts
import { Schema } from 'firebase/ai'

const polarity = Schema.enumString({ enum: ['affirms', 'negates', 'absent'] })

export const forgeSchema = Schema.object({
  properties: {
    topic: Schema.string(),
    points: Schema.array({
      items: Schema.object({
        properties: {
          text: Schema.string(),
          noteLine: Schema.string(),
          ask: Schema.string(),
          cue: Schema.string(),
          groups: Schema.array({
            items: Schema.object({ properties: { terms: Schema.array({ items: Schema.string() }) } }),
          }),
        },
      }),
    }),
  },
})

export const verdictSchema = Schema.object({
  properties: { credited: Schema.boolean(), quote: Schema.string(), polarity },
})

export const batchVerdictSchema = Schema.object({
  properties: {
    verdicts: Schema.array({
      items: Schema.object({
        properties: { pointId: Schema.string(), credited: Schema.boolean(), quote: Schema.string(), polarity },
      }),
    }),
  },
})

export const appealSchema = Schema.object({
  properties: {
    verdict: Schema.enumString({ enum: ['upheld', 'denied'] }),
    quote: Schema.string(),
    polarity,
    reason: Schema.string(),
  },
})

export const reportSchema = Schema.object({
  properties: {
    summary: Schema.string(),
    items: Schema.array({
      items: Schema.object({
        properties: {
          kind: Schema.enumString({ enum: ['strength', 'weakness'] }),
          text: Schema.string(),
          pointId: Schema.string(),
        },
      }),
    }),
  },
})
