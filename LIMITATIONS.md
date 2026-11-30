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
- A validated accuracy figure. Reason: the only measurement is one hand-authored rubric, 66 checks, 20 saved runs on one laptop, non-deterministic.

## Known weaknesses stated up front
- Strict local marking misses some correct points until they are appealed; the saved 20-run calibration on the Calibration page shows how many (2 to 4 of 27 true points missed by the two checkers together on one rubric).
- The checkers disagree on a small share of checks (4 to 6 of 66 in the saved runs); only those go to the cloud. This is one hand-authored rubric on one laptop, non-deterministic, and not an accuracy claim.
- Cloud-written keyword anchors can be loose. A direction check stops an answer that says "give" from earning a "stop" point, but other loose anchors are possible; every mark still needs a quote from the student's own words.
- Speech recognition mishears rare drug names without help. The app hands the recognizer the rubric's own terms as gentle hints, and the transcript stays editable before marking. Accuracy with real accents is unmeasured.
- On the Nano-less path marking is a cloud batch call, which is more generous than per-point Nano.
- Found by the adversarial audit (2026-11-30) and not fixed, so they are stated here:
  - Typing your notes word for word earns credit: the tool cannot tell recall from a typed copy. Pasting into the answer box is refused, and speech cannot be pasted.
  - Rubric Forge does not check the cloud's must-say text against the note line it quotes; it only checks that the line exists and that the keyword anchors appear in it. A loosely anchored point can be credited on one keyword.
  - An appeal sends the whole answer transcript, and an upheld appeal can credit from keyword anchors found across different turns.
  - "Never send my answers" stops calls that start after it is on. Building a rubric from your notes is a cloud step and sends the notes whatever the switch says.
  - Saved sessions, notes and answers sit unencrypted in this browser's localStorage.
  - The direction check is an English heuristic with a twelve-word reach inside one clause. It errs towards an appeal: an honest answer such as "I do not know the number, transfuse below 7" can be sent to the cloud for an appeal instead of being credited by code alone, and nothing is credited without a quote either way.
  - The number guard reads digits and spoken number words, not units, so "twenty four weeks" earns the same as "24 weeks" even where the unit is wrong.
  - Cloud quota: the free Gemini tier allows a limited number of calls, which this audit estimates at roughly 60 to 120 vivas a day on a machine without Nano (an estimate, not a measured limit). When the cloud refuses, marking falls back to the keyword check alone and never credits on its own.
