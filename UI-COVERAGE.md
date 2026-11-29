# UI coverage, Phase 2 part B

Checklist of every user-facing observable in this slice: observable, the surface that exposes it, how a visitor reaches it, the real data or action behind it, and the states it renders. The machine copy is `hotseat/.feature-coverage.json` (schema feature-coverage/1, verdict derived by `reachable` per row).

Out of this slice: F-014 (hosted URL, T2.11 and T2.13 deploy tasks) and every Stretch feature (no observable, cut first). Calibration (F-020) and Diagnostics were built in Phase 2A and are only checked here.

Reachability rule used: the surface text exists in the named file and the route that renders it is linked from the Nav (Home, Rubric, Viva, Calibration) or, for Diagnostics, from the footer. React rendering is covered by a server-render test (`src/ui/render.test.ts`) and a structure test (`src/ui/structure.test.ts`); live browser behaviour is on the DAMI-ASSIST list in the build report.

| ID | Observable | Surface | Reachable from | Real data or action | States |
|----|------------|---------|----------------|---------------------|--------|
| F-001 | Rubric Forge from pasted notes, Forge chip in_cloud | `src/ui/Home.tsx#PasteNotes` | Nav "Home" and the brand link | actions.forge(notes) -> forgeRubric -> callFeature (only_in_cloud) | idle, too short, offline locked, building (aria-busy), error alert with Dismiss |
| F-002 | Receipts: kept and dropped counts, note line highlighted in the notes | `src/ui/RubricCard.tsx#NotesWithReceipts` | Nav "Rubric"; Home sample button; Forge success | rubric.points[].noteLine, rubric.dropped, highlightNotes() (tested) | empty (no rubric), all points removed, dropped note |
| F-003 | Two-voter marking result on the Mark Sheet (credited with rung) | `src/ui/MarkSheet.tsx#Status` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | viva.progress[id].status/credit/creditRung from applyGrades | open, credited, disputed, revealed, skipped |
| F-004 | NO QUOTE, NO MARK stamp | `src/ui/MarkSheet.tsx#Quote` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | progress.refusedClaim | shown only when a claim was refused |
| F-005 | Viva ladder: open, more, targeted prompt, reveal, done | `src/ui/Viva.tsx#Examiner` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | viva.prompt (kind/text), actions.acknowledgeReveal, score() | examiner line, reveal Next question, finished card |
| F-006 | Named is not answered: grey keyword and the exact missing element | `src/ui/KeywordStrip.tsx#Verdict` | Nav "Home" and the brand link | anchorsMatch/namedWord on live input; Mark Sheet shows namedWord on open points | nothing credited, named, credited |
| F-007 | Hedge flag and Commit line | `src/ui/Viva.tsx#AnswerBox` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | isHedged(draft); Mark Sheet "hedged" tag | shown while the draft is hedged |
| F-008 | Appeal button, queued offline, one appeal per point | `src/ui/MarkSheet.tsx#Appeal` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | actions.appealPoint -> enqueue -> adjudicate | none, queued, running, upheld, denied (final), error with retry, locked by privacy |
| F-009 | Data Window: jobs waiting, KB meter, run now | `src/ui/Drawer.tsx#DataWindow` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | app.queue, summariseRoutes().cloudBytes, actions.drainQueue(true) | empty, queued, running, failed with reason, offline, privacy locked |
| F-010 | Routing Board chips equal inferenceSource of the last call | `src/ui/RoutingBar.tsx#Board` | every route (RoutingBar) | summariseRoutes(app.routes).last (from onRoute events in hybrid.ts) | not used yet, on_device, in_cloud, row notes (offline, no Nano, privacy) |
| F-011 | Privacy switch Never send my answers | `src/ui/RoutingBar.tsx#StatusCluster` | every route (RoutingBar) | actions.setPrivacy | on/off; marking lock note when Nano is not ready; appeals and report lock |
| F-012 | Nano-less path: honest copy and in_cloud chips | `src/ui/Home.tsx#Hero` | Nav "Home" and the brand link | app.device.availability after refreshDevice; labels.rowNote | checking, unavailable line, Nano chip, row note |
| F-013 | Judge quick-start: seed topic to the first question, no cloud call | `src/ui/Home.tsx#Hero` | Nav "Home" and the brand link | actions.loadSeed + startSession (no model call) | always available; disabled only while busy |
| F-015 | Typed input twin for every scene | `src/ui/Viva.tsx#AnswerBox` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | actions.submitAnswer (same path as speech) | empty, marking (aria-busy), error alert, Ctrl or Cmd plus Enter |
| F-016 | Spoken loop: Speak button, local speech only, examiner voice | `src/ui/Viva.tsx#MicControl` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | listen() with processLocally; speak(); speech status | mic disabled with reason, listening (aria-pressed), mic note |
| F-017 | Edited-word count for corrected transcripts | `src/ui/Viva.tsx#AnswerBox` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | editedWordCount(recognised, text) | shown after a spoken answer |
| F-018 | Mastery ledger and Tomorrow's queue | `src/ui/Drawer.tsx#Queue` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | dueQueue(app.ledger), actions.startSession(true); Home resume card | nothing due, due, scheduled with days |
| F-019 | Cited Examiner's Report with templated offline twin | `src/ui/Drawer.tsx#Report` | Nav "Viva"; Rubric "Start the viva"; Home "Judge quick-start" | app.report (cloud, on_device or templated origin chip) | before the viva ends, templated, cloud, dropped note |
| F-020 | Calibration page: saved run and run-it-yourself | `src/ui/CalibrationPage.tsx#CalibrationPage` | Nav "Calibration"; footer "Judge it yourself" | src/calibration/saved-run.json, runCalibration | no saved run yet, running, results |
| F-021 | Empty, error and not-found states on every route | `src/ui/EmptyState.tsx#EmptyState` | every route (RoutingBar) | Rubric/Viva guards, App Screen fallback, error alerts | empty state, 404, error with Dismiss |
| UI-01 | Exam date and days-to-viva line | `src/ui/Home.tsx#ExamDate` | Nav "Home" and the brand link | actions.setExamDate, daysUntil | not set, today, N days |
| UI-02 | Wake the examiner with progress | `src/ui/Home.tsx#Laptop` | Nav "Home" and the brand link | actions.wake (user gesture) | checking, unavailable (disabled), downloadable, progress bar, awake |
| UI-03 | App Check status on the Routing Board | `src/ui/RoutingBar.tsx#StatusCluster` | every route (RoutingBar) | useAppCheck -> appCheckStatus() | checking, ok, needs attention (with the message in the tooltip) |
| UI-04 | Limitations and persistent honesty footer | `src/App.tsx#Footer` | every route (RoutingBar) | static text, no claims beyond LIMITATIONS.md | always shown |
| UI-05 | Diagnostics (hybrid smoke and mic test) | `src/ui/SmokePage.tsx#SmokePage` | footer "Diagnostics" | callFeature per mode, appCheckStatus, listen | per call result or error text |
| UI-06 | Skip link and focus to main on route change | `src/App.tsx#App` | every route (RoutingBar) | focus management | keyboard only |

Verdict: PASS (26 of 26 rows reachable).
