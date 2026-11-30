# Judge path

Three minutes, desktop Chrome, no sign-in. Live app: https://hotseat-viva.web.app

You do not need Gemini Nano to see the app work. Without it, marking runs in the cloud and the Routing Board says so. With Nano, you also see the on-device path.

## Core files

- [src/ai/hybrid.ts](src/ai/hybrid.ts): the one function every model call goes through, with per-feature `InferenceMode` and the `inferenceSource` read.
- [src/domain/marking.ts](src/domain/marking.ts): the only function that can credit a mark.
- [src/firebase.ts](src/firebase.ts): Firebase AI Logic and App Check setup.

## The 3-minute path

1. Open https://hotseat-viva.web.app.
2. Click **Try a sample topic** (it opens the rubric card), or **Judge quick-start: straight to the first question** to skip it. Both load a cached draft rubric (Upper GI bleed), labelled DRAFT because no clinician has signed it.
3. Optional, with Nano only: click **Wake the examiner** on Home. This starts the one-time model download (it needs a click by design). Skip it if Nano is not on your machine.
4. Click **Start the viva** (not needed after the quick-start) and answer by typing (or use the mic if the local speech pack is installed). Try one clear answer, such as: "Resuscitate with ABC, give IV pantoprazole, and arrange endoscopy within 24 hours."
5. Open the **Routing Board**. Each row (Rubric Forge, Marking, Appeals, Examiner's Report) shows its mode and the path that actually answered, `on_device` or `in_cloud`. The chip is read from the SDK's `inferenceSource` and nothing else.
6. See the two-checker rule: answer one point badly, for example "I would stop warfarin then give aspirin for the pain". The point is not credited. If the keyword code and the model disagree, it shows as **Disputed**.
7. Click **Appeal** on a Disputed point. Only that point goes to the cloud. The Routing Board row for Appeals turns to `in_cloud` and the verdict must quote your answer. No quote, no mark.
8. Flip **Never send my answers** (on the Routing Board bar). Marking is pinned to the laptop and Appeals and the Examiner's Report show as locked.
9. Open **Calibration** in the nav (or https://hotseat-viva.web.app/#/calibration). Read the saved run, then optionally click **Run the 66 checks on this machine** (needs Nano; it is non-deterministic).

## See offline yourself

1. With the app open and a rubric loaded, open Chrome DevTools, Network tab, and set throttling to **Offline**.
2. The Routing Board shows Rubric Forge locked, Marking still working (on the laptop if Nano is awake), Appeals queued, Examiner's Report templated.
3. Answer a question and appeal a Disputed point. The appeal waits in the **Data Window**.
4. Set throttling back to **No throttling**. The queue drains by itself and the appeal returns `in_cloud`.

This is a DevTools offline switch, the same kind of test our evidence file records as simulated. A real Wi-Fi-off run (macOS Wi-Fi switched off, Nov 30) is recorded in [evidence/wifi-off-run-2026-11-30.json](evidence/wifi-off-run-2026-11-30.json): marking `on_device` in 708 ms, `Cloud used 0 KB`, the disputed point queued. See [docs/DISCLOSURES.md](docs/DISCLOSURES.md).

## Run it locally

Needs Node and a Firebase project. No real value belongs in git: `.env.local` is gitignored.

### 1. Create the Firebase pieces

1. In the Firebase console, create a project (or use one you own) and enable **Firebase AI Logic** with the Gemini Developer API.
2. Add a **web app**. Copy its config values into `.env.local` (names below).
3. Open **App Check**, register the web app with the **reCAPTCHA Enterprise** provider, and create a reCAPTCHA Enterprise **site key** (key ID) in Google Cloud for your hosted and `localhost` domains. Use the site key, never the secret.
4. For local development, run the app once. In dev, the SDK prints an App Check debug token in the browser console. In App Check, open **Manage debug tokens** and register it.

### 2. Create `.env.local` (names only)

```bash
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_RECAPTCHA_SITE_KEY=
```

Fill each from your own Firebase project. Do not commit this file.

### 3. Start

```bash
npm ci
npm run dev
```

Open the URL Vite prints, in desktop Chrome. Run `npm test` for the 724 tests (they mock the Firebase SDK, so they need no keys).

## Gemini Nano on your machine (optional)

Offline marking uses Chrome's built-in Prompt API. It needs desktop Chrome on capable hardware, with about 22 GB free on the profile volume and an unmetered connection for the first download. See [HONESTY.md](HONESTY.md). On other machines the same app marks in the cloud and says so.

## Where to read more

- [README.md](README.md): how each feature uses Firebase AI Logic
- [docs/ARCHITECTURE-OVERVIEW.md](docs/ARCHITECTURE-OVERVIEW.md): one-page routing diagram
- [LIMITATIONS.md](LIMITATIONS.md), [SECURITY.md](SECURITY.md), [DECISIONS.md](DECISIONS.md)
