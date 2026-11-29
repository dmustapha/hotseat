# Claims ledger

| Id | Claim | Recompute | Status |
|----|-------|-----------|--------|
| C-1 | On one rubric, 66 checks, one run: keyword code alone issued 2 unearned marks, the local model alone missed 5 of 27 correct points, where both agreed no unearned mark was issued, they disagreed on 7 checks | `node scripts/verify-claims.mjs` recomputes C-1 from src/calibration/saved-run.json rows (NOT_CLAIMED until a real run is saved); first measured in research/hotseat-grader-measurements.md, one run, non-deterministic | NOT a general accuracy claim |
| C-2 | T1 hybrid smoke on 2026-11-29: ONLY_ON_DEVICE answered on_device in 1.9 s, PREFER_ON_DEVICE on_device in 10.3 s cold, ONLY_IN_CLOUD in_cloud in 2.0 s | dated note, re-run `#/smoke` | UNVERIFIABLE by script, dated |
| C-3 | First Nano create is about 10 s cold | `#/smoke` Prefer on-device row after a Chrome restart | measured once |
| C-4 | Every LLM call goes through Firebase AI Logic | `node scripts/verify-claims.mjs` (feature-routing checks) | recomputed on each run |
| C-5 | Only src/ai imports the Firebase client | `node scripts/verify-claims.mjs` (dependency-flow checks) | recomputed on each run |
| C-6 | Every point on a forged rubric shows a note line that exists in the notes | `npx vitest run src/domain/forge.test.ts` | recomputed on each run |
