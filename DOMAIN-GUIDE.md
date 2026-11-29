# Hot Seat domain guide

Hot Seat is an oral examiner that tests a student against the student's own revision notes. It never says what is clinically true. This guide maps the exam-practice vocabulary to the code, for builders and reviewers.

## Key concepts

- **Viva**: a spoken oral examination in which an examiner asks open questions and probes the answers. In code, the session is `VivaState` (`src/domain/viva.ts`).
- **OSCE**: the structured clinical exam format that sits beside the viva. Hot Seat practises the spoken viva part only, and makes no claim about the OSCE.
- **Rubric (Rubric Card)**: the list of must-say points forged from the student's notes. Code identifier `Rubric`.
- **Must-say point**: one fact the student is expected to say. Code identifier `RubricPoint`; the Mark Sheet is `VivaState.progress`.
- **Anchor group**: a set of alternative plain terms; every group of a point must be matched in the student's words. A trailing `*` is a prefix, numbers are whole words, and the model never supplies a regex (`src/domain/anchors.ts`).
- **Receipt**: the proof that a point came from the student's notes. Side one: the note line exists verbatim in the notes (`lineInNotes`). Side two: each kept anchor group has a term in that line (`groupsWithReceipt`). No receipt, no point.
- **Two-voter marking**: two independent checks on one point, keyword code and the on-device model. Credit needs both (`decide()` in `src/domain/marking.ts`).
- **FULL**: anchors match and the model affirms with a quote that really is in the answer. Full local credit.
- **PARAPHRASE**: the model affirms with a verified quote but the keyword code does not match. It is a disagreement, so it earns no local credit; only the cloud can award capped credit (0.5).
- **DISPUTED**: the anchors match and the model does not, or its quote is invented. The point is appealable, and an invented quote sets `refusedClaim` so the Mark Sheet stamps NO QUOTE, NO MARK.
- **NONE**: neither voter agrees. No credit.
- **Appeal**: a Disputed point decided by the cloud adjudicator, which must quote the answer. Each point can be appealed once (`src/domain/appeal.ts`). A cloud verdict passes the same anchor, quote and polarity checks before it changes a mark.
- **Ladder and rung**: how much help the student needed. Credit by rung: unprompted 1.0, probed 0.75, prompted 0.5, revealed 0 (`src/domain/ladder.ts`).
- **Hedge**: "I think", "probably" and similar. Detected by code, never by a model, and capped at 0.5 credit (`src/domain/hedge.ts`).
- **Named word (bluff)**: a keyword said without the required detail, for example "transfuse" with no haemoglobin number. The point stays grey and the next prompt asks for exactly the missing detail (`namedWord`).
- **processLocally**: the browser speech recognition option that keeps audio on the laptop. If it cannot be set to true the microphone stays off and the student types.
- **inferenceSource**: the Firebase AI Logic response field that names the path that answered, `on_device` or `in_cloud`. Route chips read it and nothing else.

## Rules the code must enforce

- A mark needs both voters plus a verified quote and an affirming polarity.
- A model-yes, code-no paraphrase has no local credit; only the cloud can award capped credit.
- A cloud verdict passes the same checks as a local one.
- The Reveal rung shows only the student's own note line.
- Hot Seat never states what is clinically true. Seed topics stay labelled DRAFT until a clinician signs them.
- No answer text goes to any cloud call when the privacy switch is on.

## Glossary: domain word to code identifier

| Domain word | Code identifier |
|---|---|
| Rubric Card | `Rubric` |
| Must-say point | `RubricPoint` |
| Mark Sheet | `VivaState.progress` |
| Disputed | `Outcome 'disputed'` |
| Appeal | `Appeal`, `AppealVerdict` |
| Anchor group | `AnchorGroup` |

## Sources

The product requirements are in the PRD, the architecture in ARCHITECTURE section 4 (domain core), and the measurements behind the calibration claim in the research note on grader measurements. Those documents live in the forge workspace outside this repository; the claims that matter here are recomputed by `scripts/verify-claims.mjs` and listed in `CLAIMS.md`.
