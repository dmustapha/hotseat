# Disclosures

Last updated 2026-11-30. Each statement below traces to a file in this repo.

## AI assistance in building this project

All code in this repository was written between Nov 28 and Nov 30, 2026, with AI assistance (Claude Code, Anthropic), as the #BuildHybridAI 2026 rules permit. There was no pre-existing app. The git history is a single history in this repository, and its first commit is dated 2026-11-29 (`git log --reverse`). The author wrote the product direction and the decisions in [DECISIONS.md](../DECISIONS.md); the AI wrote and tested the code against them.

## What runs inside the product

| Piece | Where it runs | Firebase AI Logic? |
|---|---|---|
| Rubric Forge, Appeals, Examiner's Report, Marking without Nano | Cloud model `gemini-3.5-flash-lite` | Yes, through `callFeature()` in `src/ai/hybrid.ts` |
| Marking with Nano | Chrome's built-in Prompt API (Gemini Nano) on the laptop | Yes, same wrapper, `inferenceSource` reads `on_device` |
| Keyword code, direction check, receipts, ladder, hedge detection | Your browser, plain code | No model |
| Speech recognition | Chrome's `SpeechRecognition`, only with `processLocally: true` (en-NG pack) | No, a browser feature |
| Examiner voice | The browser's own voices | No, a browser feature |

Speech recognition and voices are not Firebase AI Logic calls. If recognition cannot run locally, the mic stays off and you type. Audio is never sent to a server by this app (ADR-003 in [DECISIONS.md](../DECISIONS.md)). Speech accuracy for real accents is unmeasured. The only speech check on record uses a synthetic voice through speakers, 3 sentences, one run: `evidence/speech-hints-2026-11-29.json`.

## Third-party services

| Service | Used for | Where |
|---|---|---|
| Firebase Hosting | Serves the static app at https://hotseat-viva.web.app | `firebase.json` |
| Firebase AI Logic (Gemini Developer API backend) | Cloud model calls and the hybrid on-device path | `src/firebase.ts`, `src/ai/hybrid.ts` |
| Firebase App Check with reCAPTCHA Enterprise | Blocks calls that do not come from the app. Enforcement is on. | `src/firebase.ts` |
| Google reCAPTCHA Enterprise script | Loaded by the App Check SDK in the browser | n/a |

The app has no analytics, no accounts, no database and no calls of its own to other servers. Its only network surfaces are the Firebase SDK and Hosting.

## Clinical content

- The seed topic (Upper GI bleed) is a **draft**. No clinician has signed it. The app labels it DRAFT.
- Hot Seat is **exam practice, not medical advice**. It tests you against your own notes. It never says what is clinically true, and it cannot tell whether your notes are correct.
- No patient data is collected or needed.
- Cloud-written keyword anchors can be loose. A quote from the student's own words is still required for every mark ([LIMITATIONS.md](../LIMITATIONS.md)).

## Data handling

| Data | Where it goes |
|---|---|
| Your notes | Sent once to the cloud model, only when you use Rubric Forge. Capped at 12,000 characters. Not sent when you use the sample topic. |
| Your answers (typed or transcribed) | Marked on your laptop when Nano is ready. Without Nano, one batched cloud call per answer sends the answer and the candidate points, and the chip says `in_cloud`. |
| Disputed points | On Appeal only, the point, its note line and the answer transcript go to the cloud model. |
| Examiner's Report | Per-point session summary lines built by code go to the cloud model (`src/ai/reporter.ts`). A templated report is built locally when offline. |
| Session, queue, mastery ledger, settings | Browser `localStorage`. Never uploaded by this app. |
| Audio | Stays on the laptop (`processLocally`). |

**Never send my answers** switch: marking is pinned to the laptop after the app's own `LanguageModel.availability()` check. If Nano is not ready, nothing is sent and the app says so. Appeals and the cloud report are locked. The switch does not cover the Forge, which still sends notes once. A one-run proof (0 requests during an answer, canary word never sent, measured with a JavaScript-level request log that cannot see browser internals) is in `evidence/debug-offline-queue-2026-11-29.json`, key `privacy_switch_proof`.

## What is not claimed

- **Offline.** The recorded offline run is simulated inside the page (fetch replaced, `offline` event), `evidence/debug-offline-queue-2026-11-29.json`. A real Wi-Fi-off run (macOS Wi-Fi switched off, Nov 30) is recorded in [evidence/wifi-off-run-2026-11-30.json](../evidence/wifi-off-run-2026-11-30.json): marking `on_device` in 708 ms, `Cloud used 0 KB`, the disputed point queued. It needs desktop Chrome on Nano-capable hardware.
- **Accuracy.** The Calibration page uses one hand-authored rubric, 66 checks, 20 saved runs, non-deterministic, with the rubric and answers written by the same author. It is not an accuracy claim. See [HONESTY.md](../HONESTY.md) and [CLAIMS.md](../CLAIMS.md).
- **Pilot.** No pilot with real students has run. No usage claim is made.
- **Appeals model.** `gemini-3.8-flash` was tried for appeals and hung for more than 25 seconds through Firebase AI Logic, so it was reverted. Appeals run on the same cloud model as the other cloud calls.
- **Security.** Exam practice only. The threat table and what is not defended are in [SECURITY.md](../SECURITY.md).

## Fonts
Fraunces (Fraunces Variable) and Caveat are bundled and self-hosted through Fontsource under the SIL Open Font License 1.1. No font is fetched at runtime.
