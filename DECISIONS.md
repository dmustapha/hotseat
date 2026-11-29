# Architecture Decision Records

## ADR-001: Hot Seat over the Daybook backup
- Context: warroom V2 round 0 ranked Daybook 7.69 above Hot Seat 7.38; Dami picked Hot Seat at the pool checkpoint and asked for the best possible version.
- Decision: build Hot Seat v2.1; hold Daybook only as a conditional backup viable before hour 6.
- Rejected: Daybook, because its headline loop runs untouched with the cloud deleted (V2-3, a Critical correction) and its Pidgin-to-SKU loop is unprobed; switching mid-build was also rejected because T1 failing blocks every idea.
- Consequence: the Floor must make both Firebase AI Logic paths visible in the headline loop; Novel 3/5 against Pocket Examiner stays an accepted weakness.
- Where: `warroom/selection.md`, `warroom/WINNER-BRIEF.md`.

## ADR-002: One callFeature() wrapper for every LLM call
- Context: the Routing Board must show the path that actually answered, and a silent cloud fallback must be detectable.
- Decision: all inference goes through `callFeature()` in `src/ai/hybrid.ts`, which reads `inferenceSource` and publishes a RouteEvent.
- Rejected: each feature calling `getGenerativeModel` itself, because chip values could then disagree with what answered and the delete-smoke tests would need one fixture per feature.
- Consequence: one place to test and one place to break; the UI cannot write a chip value.
- Where: ARCHITECTURE.md section 5.

## ADR-003: Browser speech APIs only with processLocally, typed twin always
- Context: PH1 says all inference through Firebase AI Logic; hybrid docs say on-device audio into Nano is unsupported; Devpost text allows disclosed third-party tools.
- Decision: speech-to-text and the examiner voice are browser APIs, disclosed in the README; recognition runs only when `processLocally` can be set true, otherwise typing takes over.
- Rejected: server-side recognition by default or behind an opt-in switch in this wave, because it sends audio off the laptop and widens the rule risk; routing audio through Nano, because hybrid mode does not support it.
- Consequence: spoken viva depends on the en-NG local pack and an untested accent accuracy; every demo scene has a typed twin.
- Where: ARCHITECTURE.md section 10; provisional on Dami's STAGE-0 receipt (Open Decision 1).

## ADR-004: Anchors are plain term groups built by code, not model-supplied regex
- Context: keyword code is one of the two voters and must be deterministic and safe.
- Decision: the forge returns groups of plain terms (trailing star for a stem); `termMatcher` builds the matcher with escaping and whole-word rules.
- Rejected: accepting regex strings from the model (as in the pre-forge draft), because a model could return a catastrophic or match-everything pattern; and model-only judging, because the measured keyword voter caught what the model missed.
- Consequence: synonyms and number words must be listed by the forge; thin anchors raise disputes (risk R4).
- Where: `src/domain/anchors.ts`.

## ADR-005: Receipts are verified in code and unverified points are dropped, never repaired
- Context: the rubric is the truth source; a forged point with an invented note line would make the examiner claim something the student never wrote.
- Decision: a point survives only if its note line is verbatim in the notes and each kept anchor group has a term in that line.
- Rejected: asking the model to "double check", and repairing near-miss lines by fuzzy matching, because both hide the failure.
- Consequence: a weak forge yields fewer points and a visible dropped count, and fewer than 3 points is an error.
- Where: `src/domain/forge.ts`, `src/domain/receipts.ts`.

## ADR-006: A failed model call is "no vote", never a fabricated vote
- Context: Nano can fail, the cloud can 429, the JSON can be malformed.
- Decision: the marker returns `verdict: null`; `decide` treats it as no vote, so an anchor hit becomes Disputed and appealable.
- Rejected: defaulting to credit on error, and retrying silently, because both can issue an unearned mark.
- Consequence: a flaky model produces more Disputed marks, not wrong ones.
- Where: `src/ai/marker.ts`, `src/domain/marking.ts`.

## ADR-007: The privacy switch locks appeals and the report instead of degrading them
- Context: appeals and the report need answer text in the cloud; "never send my answers" must be literally true.
- Decision: with the switch on, marking is `only_on_device` after an own availability check, appeals become `locked` (the point stays Disputed), and the report is templated.
- Rejected: sending only the quote to the cloud, and redacting answers, because either still sends the student's words and complicates the claim.
- Consequence: a privacy user gets a weaker but honest product; Home states that notes are still sent once to the cloud for the Forge.
- Where: `src/store/session-store.ts`, `src/domain/routing.ts`.

## ADR-008: Hash routes, no router library, no Firestore or auth
- Context: static hosting on Spark, 28 hours, no accounts needed for a viva.
- Decision: five hash routes plus diagnostics; state in localStorage; stateless hosting.
- Rejected: a router library and Firestore sync, because they add dependencies and server state with no judged benefit this wave.
- Consequence: no cross-device history; the ledger lives in one browser.
- Where: ARCHITECTURE.md sections 2 and 13.

## ADR-009: Targeted turns give the marker the examiner's question and count earlier named groups
- Context: the answer "under seven" only makes sense after "At what haemoglobin?"; the first test run showed it was capped as a paraphrase without this.
- Decision: the marker prompt includes the question; keyword code counts groups named earlier in the transcript plus the new detail; the quote must still be in the new answer.
- Rejected: marking the bare answer, which would force the student to repeat the keyword, and giving the model the whole transcript, which would let it credit across turns.
- Consequence: probed credit (0.75) works as designed.
- Where: `src/domain/viva.ts`, `src/ai/marker.ts`.

## ADR-010: Second Hosting site hotseat-viva with reCAPTCHA Enterprise
- Context: the default site shows the project id and App Check is auto-enforced since Nov 2.
- Decision: `hotseat-viva.web.app` with the existing reCAPTCHA Enterprise key extended to the hosted domains; decided and smoke-tested in hour 1 (T1b).
- Rejected: a debug token on the hosted site, because it ships a bypass; leaving App Check off, because it is enforced and "not recommended" to unenforce.
- Consequence: depends on Dami's login or the main agent driving his Chrome; the default site is the fallback.
- Where: ARCHITECTURE.md section 15.

## ADR-011: Cloud model gemini-3.5-flash-lite for all cloud features
- Context: T1 showed gemini-2.5-flash-lite is 404 for new projects; the default hybrid cloud model is gemini-3.5-flash-lite and is free on Spark.
- Decision: pin `CLOUD_MODEL = 'gemini-3.5-flash-lite'` in one constant.
- Rejected: gemini-4-hydrogen (no long decode support in Firebase AI Logic yet) and per-feature model choice (more variables to test in 28 hours).
- Consequence: one model name to change if a quota or quality problem appears.
- Where: `src/ai/hybrid.ts`.

## ADR-012: Calibration numbers are shown only from a real run, always labelled
- Context: the measured three-voter result is one rubric, one run, by the builder.
- Decision: the page computes its tables from `summariseChecks` or the exported saved run, shows the fixed label, and `scripts/verify-claims.mjs` recomputes claim C-1 from the saved rows.
- Rejected: hard-coding the research numbers into the UI or the video, because they are non-deterministic and would disagree with a judge's rerun.
- Consequence: until a real saved run exists the page says so and C-1 is NOT_CLAIMED.
- Where: ARCHITECTURE.md sections 12 and 21.

## ADR-013: Report and ledger are cited, deterministic where possible
- Context: an LLM report can add uncited claims.
- Decision: every report sentence must cite a point id; code drops uncited items and attaches the note line; a templated twin works offline.
- Rejected: free-form report text, because it would state things the student never wrote.
- Consequence: a weak cloud report degrades to fewer items.
- Where: `src/domain/report.ts`.

## ADR-014: One batched cloud marking call when Nano is not ready
- Context: a judge without Nano would otherwise trigger up to 20 cloud calls per answer on a Spark quota.
- Decision: marking uses one structured batched call in `only_in_cloud` mode with the chip showing `in_cloud`; code still requires anchors, quote and polarity.
- Rejected: per-point cloud calls (rate limit) and refusing to run (breaks PH8, graceful degradation).
- Consequence: cloud marking is more generous than per-point Nano, so the code checks carry more weight on that path; LIMITATIONS says so.
- Where: `src/ai/marker.ts`.

## ADR-E1: Appeals model choice (critique elevation E-1, DEFERRED)
- Status: DEFERRED pending Dami's ruling.
- Context: critique elevation E-1 proposes a newer Gemini model for the appeals call; URL-PREVERIFY found it technically approvable.
- Acceptance condition: <!-- [URL-PREVERIFY RB-5] --> if approved, use `gemini-3.8-flash` (Stable since 2026-09-02, Firebase lists billing not required, Standard tier free of charge) for appeals. Read the real free-tier RPD in AI Studio during T2.6b and fall back to `gemini-3.5-flash-lite` on any 429.
- Where: `src/ai/marker.ts` model constant (unchanged until ruled).
