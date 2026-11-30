# Submission status
_Last updated: 2026-11-30 22:30 WAT, at submission packaging_

## Status
- [x] Hosted at https://hotseat-viva.web.app on Firebase Hosting with App Check (reCAPTCHA Enterprise); hosted smoke passes: cloud call in_cloud, on-device call on_device
- [x] Domain core with tests (receipts, two-checker marking, direction check, ladder, appeals); 724 tests pass (92 files)
- [x] Rubric Forge, per-point marker and cloud adjudicator through Firebase AI Logic hybrid inference (inferenceSource shown on every result)
- [x] Routing Board, Mark Sheet, Data Window (offline queue drains by itself when data returns), Examiner's Report, Tomorrow's queue
- [x] Spoken loop: on-device speech recognition (en-NG pack) and a local examiner voice, typed twin always available
- [x] Calibration page with a saved 20-run measurement from the builder's laptop, recompute-verified by scripts/verify-claims.mjs
- [x] Real Wi-Fi-off run (macOS Wi-Fi off, operator-run 2026-11-30 19:20): marking on_device 708 ms, Cloud used 0 KB, appeal queued; evidence/wifi-off-run-2026-11-30.json
- [x] Design V2 (exam-script direction, chair logo, craft law clean, deployed 2026-11-30)
- [x] Public repo with README: https://github.com/dmustapha/hotseat (Apache-2.0)
- [x] Devpost text drafted (calibration figures filled from the saved run; the video link is the only open field)
- [ ] Demo video: footage captured, final cut and YouTube link pending

## Known limitations / blockers
- The real Wi-Fi-off run is one operator-run session on one Mac. Reason: switching Wi-Fi off cuts the agent tooling, so it cannot be automated; the drain-on-reconnect step is proven only in the simulated run.
- Speech accuracy is measured only with a synthetic voice through speakers on one laptop (3 sentences, one run). Reason: no Nigerian-accent recordings yet. No accuracy figure is claimed.
- The seed topic (Upper GI bleed) is a draft. Reason: not signed by a clinician.
- No pilot with real students has run, so no usage claim is made. Reason: depends on a message to students that is not yet sent.
- Appeals run on the same cloud model as the other cloud calls (gemini-3.5-flash-lite). Reason: gemini-3.8-flash was tried and hung for more than 25 seconds through Firebase AI Logic, so it was reverted.
- Identity domain and project X handle are undecided. Reason: only the owner can rule; social weight is 0.00.
