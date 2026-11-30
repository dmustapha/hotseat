# Architecture overview: Hot Seat

**Date:** 2026-11-30 | **Status:** Current

Hot Seat is a static single-page React app on Firebase Hosting. There is no server of our own, no database and no accounts. All state lives in the browser (`localStorage`). Every model call goes through one function, `callFeature()` in `src/ai/hybrid.ts`, using Firebase AI Logic hybrid inference.

## Routing diagram

```text
 student (desktop Chrome)
   |
   |  notes            spoken/typed answer          Appeal click        end of viva
   v                         v                           v                   v
+----------+          +-------------+            +-------------+      +--------------+
|  FORGE   |          |   MARKING   |            |   APPEALS   |      |    REPORT    |
| ONLY_IN_ |          | PREFER_ON_  |            | ONLY_IN_    |      | PREFER_IN_   |
| CLOUD    |          | DEVICE      |            | CLOUD       |      | CLOUD        |
+----+-----+          +------+------+            +------+------+      +------+-------+
     |                       | privacy switch on:        |  privacy on:       |  privacy on:
     |                       | ONLY_ON_DEVICE            |  LOCKED            |  LOCKED
     |                       | (own availability check)  |                    |
     v                       v                           v                    v
          src/ai/hybrid.ts  callFeature()  ->  firebase/ai getGenerativeModel
                 |  25 s ceiling cloud-only, 45 s otherwise
                 |  reads result.response.inferenceSource
        +--------+----------------+
        v                         v
  InferenceSource.ON_DEVICE   InferenceSource.IN_CLOUD
  (Gemini Nano, in Chrome)    (gemini-3.5-flash-lite, App Check enforced)
        |                         |
        +-----------+-------------+
                    v
        RouteEvent {feature, mode, source, ms, bytes}
                    v
              Routing Board chips  (no UI code writes a chip value)
                    v
        src/domain/*  pure code decides every mark
```

Offline and no-Nano behaviour per feature is in `POLICY` in `src/domain/routing.ts`. The feature table is in the [README](../README.md).

## The two-checker rule

For each rubric point, two independent checks run on the laptop:

1. **Keyword code.** Anchor groups of plain terms, built by code in `src/domain/anchors.ts`. The model never supplies a regex.
2. **Gemini Nano.** Returns `credited`, a `quote` and a `polarity`.

`decide()` in `src/domain/marking.ts` is the only function that produces a credited outcome. A mark needs both checks to agree, a quote that appears in the student's own words, and polarity `affirms`.

| Outcome | Meaning |
|---|---|
| FULL | Anchors match, model affirms with a verified quote. Local credit. |
| PARAPHRASE | Model affirms with a verified quote, anchors do not match. No local credit. Only the cloud can award capped credit (0.5). |
| DISPUTED | Anchors match and the model does not, or its quote is invented. Appealable once. An invented quote stamps NO QUOTE, NO MARK. |
| NONE | Neither agrees. No credit. |

A failed model call is "no vote", never a credit (DECISIONS ADR-006). Without Nano, marking is one batched cloud call per answer; code still requires anchors, quote and polarity.

## Direction check

`src/domain/direction.ts` stops an answer that says "give aspirin" from earning a "stop aspirin" point, when a negator or an opposite verb sits within a few words (a heuristic, not a guarantee). It was added after a live false credit on the hosted app, recorded in `evidence/t2-forge-and-typed-viva-2026-11-29.json` and re-tested in `evidence/debug-live-2026-11-29-post-fix.json`.

## Receipts

The Forge turns pasted notes into must-say points in the cloud. `src/domain/forge.ts` and `src/domain/receipts.ts` then keep a point only if its note line appears verbatim in the notes and each kept anchor group has a term in that line. Unverified points are dropped, never repaired. Fewer than three surviving points is an error. The Examiner's Report works the same way: every item must cite a real point, and uncited items are dropped.

## Appeals and the offline queue

1. A Disputed point can be appealed once. The cloud adjudicator must quote the answer.
2. A cloud verdict passes the same anchor, quote and polarity checks before it changes a mark (`src/domain/appeal.ts`).
3. Offline, the appeal is added to a queue (`src/store/queue.ts`, saved in `localStorage`), shown in the Data Window.
4. When the browser's `online` event fires, `src/store/session-store.ts` drains the queue. If the first call fails (DNS and App Check can lag behind the event), it retries after 2, 5 and 10 seconds. A job stops retrying itself after 3 tries and waits for the Retry button.
5. With the privacy switch on, the queue is not drained.

## Where `inferenceSource` is read

One place: `callFeature()` in `src/ai/hybrid.ts`. It compares `result.response.inferenceSource` with `InferenceSource.ON_DEVICE` and publishes a `RouteEvent`. `scripts/verify-claims.mjs` checks that the read exists and that every feature goes through `callFeature()`. `evidence/delete-smoke-2026-11-29.txt` records that removing any of these breaks a check.

## Privacy switch and SDK issue 10635

`ONLY_ON_DEVICE` can fall back to the cloud when Chrome's `LanguageModel` is missing. So with **Never send my answers** on:

- `markPoints()` runs its own `LanguageModel.availability()` check (`src/ai/device.ts`) and throws before anything is sent if Nano is not ready.
- `callFeature()` discards any `ONLY_ON_DEVICE` result whose `inferenceSource` is not on-device.
- Appeals and the cloud report are locked.

## Module layout

| Layer | Location | Rule |
|---|---|---|
| Firebase client | `src/firebase.ts` | Imported only by `src/ai`. |
| AI adapters | `src/ai/` | The only code that talks to Firebase AI Logic. |
| Domain | `src/domain/` | Pure code. Owns every mark. Imports nothing outward. |
| Store | `src/store/` | Session state, queue, `localStorage`. |
| Speech | `src/speech/` | Browser recognition and voice, not Firebase. |
| UI | `src/ui/` | React screens. Hash routes, no router library. |

The dependency rules are recomputed by `npm run verify:c0` (see [CLAIMS.md](../CLAIMS.md)).

## Key decisions

| Decision | Chosen | Rejected | Why |
|---|---|---|---|
| Where models are called | One `callFeature()` wrapper | Each feature calling the SDK | Chips cannot disagree with what answered (ADR-002) |
| Anchors | Plain terms built by code | Model-supplied regex | A model could return a match-everything pattern (ADR-004) |
| Forged points | Verify receipts, drop failures | Ask the model to double check, fuzzy repair | Repair hides failure (ADR-005) |
| Privacy switch | Lock appeals and report | Send only the quote, or redact | Still sends the student's words (ADR-007) |
| Speech | Browser APIs with `processLocally` | Server recognition, audio into Nano | Audio stays on the laptop; hybrid mode does not take on-device audio (ADR-003) |
| Hosting | Static, hash routes, `localStorage` | Router library, Firestore, auth | No server state needed (ADR-008) |

All ADRs are in [DECISIONS.md](../DECISIONS.md).
