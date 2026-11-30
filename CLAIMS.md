# Claims ledger

| Id | Claim | Recompute | Status |
|----|-------|-----------|--------|
| C-1 | On one hand-authored rubric (6 points, 11 answers), 66 checks per run, 20 runs on one laptop (Chrome 158, 30 Nov 2026, Gemini Nano on the laptop): where both checkers agreed, 0 unearned marks in every run; keyword code alone gave 0 unearned marks and missed 2 of 27 correct points; Gemini Nano alone gave 3 to 4 unearned marks and missed 0 to 1; the two checkers together missed 2 to 4 of 27 correct points; they disagreed on 4 to 6 of 66 checks per run, and only those went to the cloud | `node scripts/verify-claims.mjs --strict` recomputes every run's summary from the raw rows in src/calibration/saved-run.json (20 PASS lines) | NOT a general accuracy claim: one rubric, one laptop, non-deterministic |
| C-2 | T1 hybrid smoke on 2026-11-29: ONLY_ON_DEVICE answered on_device in 0.7 s, PREFER_ON_DEVICE on_device in 9.8 s cold (about 0.3 s warm), ONLY_IN_CLOUD in_cloud in 1.4 s | [evidence/t1b-hosted-smoke.json](evidence/t1b-hosted-smoke.json), re-run `#/smoke` | UNVERIFIABLE by script, dated |
| C-3 | First Nano create is about 10 s cold | `#/smoke` Prefer on-device row after a Chrome restart | measured once |
| C-4 | Every LLM call goes through Firebase AI Logic | `node scripts/verify-claims.mjs` (feature-routing checks) | recomputed on each run |
| C-5 | Only src/ai imports the Firebase client | `node scripts/verify-claims.mjs` (dependency-flow checks) | recomputed on each run |
| C-6 | Every point on a forged rubric shows a note line that exists in the notes | `npx vitest run src/domain/forge.test.ts` | recomputed on each run |
