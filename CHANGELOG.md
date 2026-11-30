# Changelog

## Design V2
- Rebuilt the shell, Home, viva and report around one idea: an exam script on the examiner's desk, every mark countersigned by the machine that decided it. New stepper nav, sticky path ribbon, live pen-underlined demo sheet, Countersign stamp, spoiler-safe mark sheet, returned-script report. Fonts (Fraunces, Caveat; SIL Open Font License) are self-hosted. 724 tests still pass.

## 2026-11-30
- Adversarial audit and stress round: spoken-number and negation guards, privacy switch re-read at send time, restore and parser hardening, plain error messages per failure class, one-click "Finish now", paste refused in the answer box.
- Calibration saved on the final code (20 runs); tests at 724.
- Design pass: paper theme, route slip, accessibility fixes (axe-core clean on six routes), logo and icon set.

## 2026-11-29
- First hosted version on Firebase Hosting with App Check (reCAPTCHA Enterprise).
- Hybrid inference per feature: Rubric Forge (cloud), Marking (Nano first), Appeals (cloud), Examiner's Report (cloud first with an offline twin).
- Spoken viva with local speech recognition and voice, offline appeal queue, Calibration page.

## 2026-11-28
- Project started for #BuildHybridAI 2026: domain core (receipts, two-checker marking, ladder), Firebase AI Logic adapter.
