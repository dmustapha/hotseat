# Security

See the threat matrix and the Not defended against section below. Exam practice only: no patient data, no diagnosis or treatment claims.

| Threat | Enforcement | File |
|--------|-------------|------|
| A model invents a point or a note line | receipts verified in code, unverified points dropped | src/domain/forge.ts |
| A model invents a quote to earn a mark | quote must appear in the answer, polarity must affirm | src/domain/marking.ts |
| Prompt injection in notes or answers | data-quoted prompts; code owns the credit | src/ai/marker.ts |
| Answers leave the laptop against the student's wish | privacy switch pins marking on device and locks appeals and report | src/store/session-store.ts |
| Silent cloud fallback of the on-device mode | own availability check before any call | src/ai/device.ts |
| Secret committed | .env.local is gitignored; verify-claims scans for key patterns | scripts/verify-claims.mjs |

## Not defended against
- A student typing someone else's answer; Hot Seat measures what was said, not who said it.
- A hostile browser extension reading the page or microphone.
- Nano and cloud model non-determinism; marks can differ between runs and the Calibration page says so.
- Clinical correctness of the student's own notes.
