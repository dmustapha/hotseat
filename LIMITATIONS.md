# Limitations

## In scope (built for this submission)
- Rubric Forge from pasted notes (cloud) with note-line receipts verified in code, and a cached draft seed topic (Upper GI bleed).
- Two-voter marking per point (keyword code and Gemini Nano via Firebase AI Logic) with FULL, PARAPHRASE, DISPUTED and NONE outcomes.
- The viva ladder with bluff and hedge flags, typed input, the Mark Sheet and the Routing Board with the path that answered.
- Appeals decided by a cloud adjudicator that must quote, queued while offline in the Data Window and drained when data returns.
- Hosted on Firebase Hosting with App Check, English only, desktop Chrome.
- In the Slice if it ships: the spoken loop (local recognition and local voice), the mastery ledger with tomorrow's queue, the cited Examiner's Report with a templated offline twin, and the Calibration page with a saved run.

## Feature-gated (deliberately not built for this scope)
- Yoruba, Hausa, Igbo and Pidgin voice. Reason: no on-device recognition or local voice was found for them, so this wave is English only.
- Server-side speech recognition and audio into Nano. Reason: safety and rules (audio stays on the laptop; hybrid mode does not support on-device audio).
- Android and iOS builds, accounts and cross-device sync. Reason: scope, 28 hours and one platform track.
- Certifying medical correctness. Reason: safety; Hot Seat tests against the student's own notes and never states what is clinically true; seed topics are drafts until a clinician signs them.
- Project Defence, rubric share, interrupts, the Remote Config policy flip and Nano examiner rephrasing. Reason: Stretch tier, cut first; if unbuilt the README names them as the next wave.
- Phones and any machine without Nano for the offline private mode. Reason: the Chrome Prompt API needs desktop Chrome on capable hardware (about 22 GB free disk and an unmetered first download); on other machines the same app marks in the cloud and says so.
- A validated accuracy figure. Reason: the only measurement is one hand-authored rubric, 66 checks, one run, non-deterministic.

## Known weaknesses stated up front
- Strict local marking denies about 1 in 5 correct points until appealed (6 of 27 measured on one rubric).
- Cloud adjudicator accuracy, cloud-forged anchor quality and accented-speech accuracy are unmeasured until tripwires T2 and the mic test report.
- On the Nano-less path marking is a cloud batch call, which is more generous than per-point Nano.
