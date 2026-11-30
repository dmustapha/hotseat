# Hot Seat

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

Hot Seat marks a spoken answer only when two independent checks agree (a keyword check and an AI model: Gemini Nano on your laptop when it can run, the cloud when it cannot), and sends their disagreements to an online appeal; no quote, no mark.

It is an oral exam (viva) examiner for final-year health students. It builds the exam from your own revision notes, asks you questions out loud, and marks each must-say point with keyword code and Gemini Nano running in Chrome. Built for #BuildHybridAI 2026 (Google Firebase x Devpost), Web/Chrome track.

**Live:** https://hotseat-viva.web.app
**Demo video:** [demo video: link added at submission]
**Judges:** start with [JUDGES.md](JUDGES.md) (a 3-minute path).

![Hot Seat](public/og-image.png)

## Judge in 3 minutes

1. Open https://hotseat-viva.web.app in desktop Chrome (no sign-in). If the Gemini Nano on-device model is available you also see the on-device path; without it the app marks in the cloud and the route slip says so.
2. Click **Judge quick-start**. Type a bluff such as `Resuscitate, fluids, PPI, scope, transfuse.` The examiner will not hand out marks for naming things.
3. Type `I would stop warfarin then give aspirin for the pain.` The stop-drugs point goes **Disputed** and the cloud appeals it on its own; the verdict must quote your words.
4. Click **Finish now and see my report**, then open **Calibration** to rerun the 66 checks.
5. Each row on the **route slip** shows which path decided it (`on_device` or `in_cloud`), read from the SDK's `inferenceSource`.

Core files: [src/ai/hybrid.ts](src/ai/hybrid.ts) (every model call), [src/domain/marking.ts](src/domain/marking.ts) (the only function that credits a mark), [src/firebase.ts](src/firebase.ts) (Firebase AI Logic and App Check setup). More in [JUDGES.md](JUDGES.md).

## Screenshots

| Home | The viva | The report |
|---|---|---|
| ![Home](screenshots/home-desktop.jpg) | ![Viva](screenshots/viva-desktop.jpg) | ![Report](screenshots/report-desktop.jpg) |

## How it uses Firebase AI Logic hybrid inference

Every model call in the app goes through one function, `callFeature()` in [src/ai/hybrid.ts](src/ai/hybrid.ts). Each feature picks its own `InferenceMode`. The Routing Board shows which path answered, read from `response.inferenceSource` and nothing else.

| Feature | Mode | What runs where | What happens offline | File |
|---|---|---|---|---|
| Rubric Forge | `ONLY_IN_CLOUD` | Cloud model turns pasted notes into must-say points. Code then checks every point's note line exists in the notes and drops the rest. | Locked. The sample topic and a saved rubric still work. | [src/ai/forge.ts](src/ai/forge.ts) |
| Marking | `PREFER_ON_DEVICE` (`ONLY_ON_DEVICE` with the privacy switch on) | Gemini Nano on the laptop, one call per candidate point. Without Nano: one batched cloud call per answer, and the chip says `in_cloud`. | Keeps working on the laptop while the page stays open. | [src/ai/marker.ts](src/ai/marker.ts) |
| Appeals | `ONLY_IN_CLOUD` | Cloud adjudicator decides a Disputed point and must quote the answer. Code re-checks the quote before any mark changes. | Queued in the Data Window, sent when the connection returns. | [src/ai/adjudicator.ts](src/ai/adjudicator.ts) |
| Examiner's Report | `PREFER_IN_CLOUD` | Cloud writes report items that must cite a real point. Code drops uncited items and computes the summary line. | A templated report built by code (the offline twin). | [src/ai/reporter.ts](src/ai/reporter.ts), [src/domain/report.ts](src/domain/report.ts) |

The policy table itself lives in [src/domain/routing.ts](src/domain/routing.ts) (`POLICY`).

### The SDK calls, exactly

```ts
// src/firebase.ts
import { getAI, GoogleAIBackend } from 'firebase/ai'
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
export const appCheck = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(import.meta.env.VITE_RECAPTCHA_SITE_KEY), isTokenAutoRefreshEnabled: true })
export const ai = getAI(app, { backend: new GoogleAIBackend() })

// src/ai/hybrid.ts
import { InferenceMode, InferenceSource, Schema, getGenerativeModel } from 'firebase/ai'
```

- **One model per feature.** `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })`. `inCloudParams` sets the cloud model (`gemini-3.5-flash-lite`), a `systemInstruction` and a JSON `responseSchema`. `onDeviceParams.createOptions` declares English text in and out and puts the system prompt in `initialPrompts`. `onDeviceParams.promptOptions.responseConstraint` passes the same `Schema` to Nano, so both paths return the same JSON shape.
- **The chip is the SDK's answer.** `callFeature()` reads `result.response.inferenceSource` and compares it with `InferenceSource.ON_DEVICE`. It publishes a route event with the source, latency and approximate cloud bytes. No UI code writes a chip value.
- **`initializeDeviceModel` needs a user gesture.** The one-time Nano download starts only from the **Wake the examiner** button (`wakeDeviceModel()`), which passes a progress callback. Before a marking call, `ensureDevice()` initialises the model for that call only when Nano is already downloaded, so an answer never triggers a download.
- **Ceilings.** A cloud-only call times out at 25 s (`CLOUD_TIMEOUT_MS`). Any call that may run on the laptop times out at 45 s (`DEVICE_TIMEOUT_MS`), because a cold Nano start took about 10 s on the demo Mac. A timeout becomes an error the user can read, never a frozen screen.
- **App Check with reCAPTCHA Enterprise** protects every cloud call. Enforcement is on: a direct REST call to the AI Logic endpoint without a token returns HTTP 401 (recorded in the wire phase). Local development uses a registered debug token, set only under `import.meta.env.DEV` in `src/firebase.ts`.
- **Privacy switch self-gate (SDK issue 10635).** `ONLY_ON_DEVICE` can fall back to the cloud when Chrome's `LanguageModel` is missing. So with **Never send my answers** on, `markPoints()` first checks `LanguageModel.availability()` itself ([src/ai/device.ts](src/ai/device.ts)) and throws before anything is sent if Nano is not ready. As a second guard, `callFeature()` discards any `ONLY_ON_DEVICE` result whose `inferenceSource` is not on-device. Appeals and the cloud report are locked while the switch is on.

A one-page diagram of the routing, the two-checker rule and the offline queue is in [docs/ARCHITECTURE-OVERVIEW.md](docs/ARCHITECTURE-OVERVIEW.md).

## The marking rule

- Keyword code checks the point's anchor groups (plain terms built by code, never a model regex).
- Gemini Nano returns `credited`, a `quote` and a `polarity`.
- A mark needs both to agree, the quote must exist in the student's own words, and the polarity must be `affirms`. `decide()` in [src/domain/marking.ts](src/domain/marking.ts) is the only function that produces a credited outcome.
- A direction check ([src/domain/direction.ts](src/domain/direction.ts)) holds back a "give aspirin" answer from earning a "stop aspirin" point when a negator or an opposite verb sits within a few words. It is a heuristic, not a guarantee: see [LIMITATIONS.md](LIMITATIONS.md).
- Any disagreement becomes **Disputed** and can be appealed once to the cloud. A cloud verdict passes the same anchor, quote and polarity checks before it changes a mark.
- A failed model call is "no vote", never a credit.

## What is measured and what is not

The [Calibration page](https://hotseat-viva.web.app/#/calibration) runs 66 checks (6 points x 11 answers on one hand-authored rubric) and compares keyword code alone, Gemini Nano alone and both agreeing. You can run it on your own machine.

- The saved measurement is 20 runs of those 66 checks, from the builder's laptop.
- Model outputs are non-deterministic, so runs differ.
- The rubric and the answers were written by the same author. **This is not an accuracy claim.**
- Numbers: see the Calibration page and [src/calibration/saved-run.json](src/calibration/saved-run.json).
- `npm run verify:c0` recomputes claim C-1 from the saved rows. The claims ledger is [CLAIMS.md](CLAIMS.md).

## Live-tested evidence

Each file below records one live run on the hosted app in desktop Chrome 158 with Gemini Nano, unless it says otherwise. One run each; none of them is an accuracy figure.

| What | Result | File |
|---|---|---|
| Hosted smoke | Prefer on-device, Only on-device and Only cloud rows answer on the expected path; App Check token exchange returns HTTP 200 | [evidence/t1b-hosted-smoke.json](evidence/t1b-hosted-smoke.json) |
| Offline queue and drain | **Simulated offline in the page** (fetch replaced, offline event). Marking stayed on-device, 0 network attempts, a Disputed point queued, the queue drained by itself when back online. A real Wi-Fi-off run (macOS Wi-Fi switched off, Nov 30) is recorded in [evidence/wifi-off-run-2026-11-30.json](evidence/wifi-off-run-2026-11-30.json): marking `on_device` in 708 ms, `Cloud used 0 KB`, the disputed point queued. | [evidence/debug-offline-queue-2026-11-29.json](evidence/debug-offline-queue-2026-11-29.json) |
| Privacy switch | With the switch on, 0 network requests during a whole answer and a canary word never sent (JS-level request log) | same file, `privacy_switch_proof` |
| Direction defect, found live and fixed | "give aspirin for the pain" was credited for a stop/reverse point on-device. Fixed with a direction check and action-verb anchors, then re-tested live: not credited. | [evidence/t2-forge-and-typed-viva-2026-11-29.json](evidence/t2-forge-and-typed-viva-2026-11-29.json), [evidence/debug-live-2026-11-29-post-fix.json](evidence/debug-live-2026-11-29-post-fix.json) |
| Cloud adjudicator, 66 pairs | 0 fake answers credited and 11 true answers missed on one run (24.2% of disputes upheld) | [evidence/t2-adjudicator-2026-11-29.json](evidence/t2-adjudicator-2026-11-29.json) |
| Prompt injection in notes | Injected instruction did not become a must-say point | [evidence/stress-live-injection-2026-11-30.json](evidence/stress-live-injection-2026-11-30.json) |
| Speech hints | Local recogniser with the rubric's terms as hints (synthetic voice, 3 sentences) | [evidence/speech-hints-2026-11-29.json](evidence/speech-hints-2026-11-29.json) |
| Delete-smoke | Removing any Firebase AI Logic call, or the `inferenceSource` read, breaks a check | [evidence/delete-smoke-2026-11-29.txt](evidence/delete-smoke-2026-11-29.txt) |
| Claims recompute | Machine output of `scripts/verify-claims.mjs` | [evidence/claims.json](evidence/claims.json) |

The stress phase added 139 tests in 14 `stress-*.test.ts` files and fixed 18 findings: hidden negators in Unicode text, answers that talk to the marker, fence-safe prompts, duplicate forged points, a failed marking call keeping the turn, reload during an appeal, damaged saved state, and double clicks. The suite now has 724 tests.

## Honesty

| Capability | Status | Evidence |
|---|---|---|
| Every model call goes through Firebase AI Logic | VERIFIED | `node scripts/verify-claims.mjs` (feature-routing checks), [CLAIMS.md](CLAIMS.md) C-4 |
| App Check enforced on the AI endpoint | VERIFIED | a call without a token returns HTTP 401; see [evidence/t1b-hosted-smoke.json](evidence/t1b-hosted-smoke.json) |
| On-device marking with Gemini Nano | VERIFIED on a Nano-capable Chrome | smoke rows and calibration, [CLAIMS.md](CLAIMS.md) C-1, C-2 |
| Calibration: 0 unearned marks where both checkers agree | VERIFIED on one rubric, 20 saved runs | `node scripts/verify-claims.mjs --strict` |
| Real Wi-Fi-off behaviour | VERIFIED once, operator-run on one Mac | [evidence/wifi-off-run-2026-11-30.json](evidence/wifi-off-run-2026-11-30.json): marking on the laptop with Wi-Fi off, appeal queued |
| Speech accuracy with real accents | NOT MEASURED | synthetic voice only |
| Clinician sign-off on the seed topic | NOT_BUILT | the seed is a labelled DRAFT |
| Pilot with real students | NOT_BUILT | no usage claim is made |

- The seed topic (Upper GI bleed) is a **draft, not signed by a clinician**. The app labels it so.
- Hot Seat is **exam practice, not medical advice**. It tests you against your own notes and never says what is clinically true. No patient data.
- Speech uses browser features, not Firebase AI Logic: Chrome's on-device speech recognition (`processLocally`, en-NG pack) and a local voice. If recognition cannot run locally, the mic stays off and you type.
- The model that marks on the laptop is Chrome's built-in Prompt API (Gemini Nano), called through Firebase AI Logic.
- Speech accuracy for real accents is **unmeasured**.
- No pilot with real students has run, so no usage claim is made.
- `gemini-3.8-flash` was tried for appeals and hung for more than 25 s through Firebase AI Logic, so it was reverted. **Appeals run on the same cloud model as the other cloud calls** (`gemini-3.5-flash-lite`).
- The offline mode needs desktop Chrome on Nano-capable hardware. On other machines the same app marks in the cloud and says so.

More in [HONESTY.md](HONESTY.md), [LIMITATIONS.md](LIMITATIONS.md) and [docs/DISCLOSURES.md](docs/DISCLOSURES.md).

## Existing code / built during the event window

All code was written Nov 28 to 30, 2026, with AI assistance (Claude Code), as the hackathon rules allow. There was no pre-existing app. This repo has a single git history; its first commit is dated 2026-11-29. Details in [docs/DISCLOSURES.md](docs/DISCLOSURES.md).

## Quickstart

Needs Node and a Firebase project with Firebase AI Logic and App Check. Step-by-step setup, including the debug token, is in [JUDGES.md](JUDGES.md#run-it-locally).

```bash
git clone https://github.com/dmustapha/hotseat.git
cd hotseat
npm ci
npm test                      # 724 tests, no keys needed
cp .env.example .env.local    # then fill the 7 VITE_* values from your own Firebase project
npm run dev
```

Open the URL Vite prints, in desktop Chrome.

| Variable | Required | What it is |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | yes | Firebase web app config |
| `VITE_FIREBASE_AUTH_DOMAIN` | yes | Firebase web app config |
| `VITE_FIREBASE_PROJECT_ID` | yes | Firebase web app config |
| `VITE_FIREBASE_STORAGE_BUCKET` | yes | Firebase web app config |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | yes | Firebase web app config |
| `VITE_FIREBASE_APP_ID` | yes | Firebase web app config |
| `VITE_RECAPTCHA_SITE_KEY` | yes | reCAPTCHA Enterprise **site** key for App Check (never the secret key) |

## Development

```bash
npm run dev           # Vite dev server
npm run build         # tsc -b && vite build
npm test              # vitest run
npm run typecheck     # tsc -b
npm run lint          # oxlint
npm run verify:c0     # recompute the claims in CLAIMS.md
bash scripts/clean-room.sh   # clone HEAD into a temp dir with no .env, then npm ci, typecheck, test, verify, build
```

## Tests

`npm test` runs vitest: **724 tests in 92 files, all passing** (run on 2026-11-30).

- **Domain** (`src/domain/*.test.ts`): receipts, the two-voter `decide()`, the direction check, the hint and hedge rules, the ladder credit, appeals, the report and the ledger.
- **AI adapters** (`src/ai/*.test.ts`): each feature calls `callFeature()` with the right mode, the chip comes from `inferenceSource`, the privacy switch refuses before any call, timeouts, prompt-window size and injection. The Firebase SDK is mocked here.
- **Store** (`src/store/*.test.ts`): offline queue and drain, double submits, cloud failures, damaged storage, reload mid-appeal.
- **UI** (`src/ui/*.test.ts`): server render, labels, contrast and layout rules.
- **Stress** (`stress-*.test.ts`): the 139 tests from the stress phase, including seeded fuzz.

Live behaviour with real Nano and the real cloud is not in `npm test`; it is in `evidence/` above.

## Project structure

```text
src/
  firebase.ts        Firebase app, App Check (reCAPTCHA Enterprise), getAI
  ai/                the only code that talks to Firebase AI Logic
    hybrid.ts        callFeature(): modes, inferenceSource, ceilings, Wake
    device.ts        own LanguageModel availability check
    forge.ts marker.ts adjudicator.ts reporter.ts   one file per feature
    prompts.ts schemas.ts                           prompts and JSON schemas
  domain/            pure code that owns every mark (marking, direction, receipts, ladder, appeal, report, routing)
  store/             session state, offline queue and drain, localStorage
  speech/            browser speech recognition and local voice
  calibration/       66-check dataset, runner and saved-run.json
  seed/              the draft Upper GI bleed topic
  ui/                React screens: Home, Rubric, Viva, Mark Sheet, Routing Board, Calibration, Diagnostics
evidence/            live run records (JSON and text)
scripts/             verify-claims.mjs, clean-room.sh, seed and spike helpers
public/              icons and the OG image
docs/                architecture overview and disclosures
firebase.json        Hosting site hotseat-viva, security and cache headers
```

## Documentation

- [JUDGES.md](JUDGES.md): 3-minute judge path and local setup
- [docs/ARCHITECTURE-OVERVIEW.md](docs/ARCHITECTURE-OVERVIEW.md): routing diagram and data flow
- [docs/DISCLOSURES.md](docs/DISCLOSURES.md): AI assistance, browser features, what is not claimed
- [DECISIONS.md](DECISIONS.md): architecture decision records
- [SECURITY.md](SECURITY.md): threat table and what is not defended
- [LIMITATIONS.md](LIMITATIONS.md), [HONESTY.md](HONESTY.md), [CLAIMS.md](CLAIMS.md)
- [DOMAIN-GUIDE.md](DOMAIN-GUIDE.md): viva vocabulary mapped to code
- [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md): tokens and components

## License

[Apache-2.0](LICENSE)
